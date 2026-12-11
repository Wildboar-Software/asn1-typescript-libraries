import type { GeneralName } from "./GeneralName.ta.mjs";
import { relativeDistinguishedNameToKey, type StringifyAttributeTypeAndValue } from "@wildboar/dn";

const ASCII_UNIT_SEPARATOR: "\x1F" = "\x1F";
const URL_DELIMITERS_OR_CONTROLS: RegExp = /[\u0000-\u0020\u007F-\u009F#%/:?@[\\\]]/;
const ASCII_ONLY: RegExp = /^[\x00-\x7F]+$/;
const UNICODE_DOTS: RegExp = /[\u3002\uFF0E\uFF61]/g;
const JOIN_CONTROLS: RegExp = /[\u200C\u200D]/g;
const DEFAULT_IGNORABLE: RegExp = /\p{Default_Ignorable_Code_Point}/u;
const DNS_LABEL: RegExp = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/;

type TrieNode<V> = {
    children: Map<string, TrieNode<V>>;
    hasValue: boolean;
    value: V | undefined;
};

function node<V>(): TrieNode<V> {
    return { children: new Map(), hasValue: false, value: undefined };
}

/** Pre-normalization limits. Each defaults to 255 and may be overridden. */
export type GeneralNameTrieLimits = {
    /** Maximum DNS input length in UTF-16 code units. */
    maxDNSCodeUnits?: number;
    /** Maximum number of RDNs in a directory name. */
    maxRDNs?: number;
    /** Maximum total number of attribute type-and-value pairs in a DN. */
    maxATAVs?: number;
    /** Maximum number of encoded OBJECT IDENTIFIER content octets. */
    maxOIDBytes?: number;
};

function isValidASCIIName(name: string): boolean {
    return name.length <= 253
        && name.split(".").every((label) => label === "*" || DNS_LABEL.test(label));
}

// The URL API supplies IDN conversion in browsers and Node. Reject URL syntax
// first, and append a nonnumeric label so it cannot interpret DNS as IPv4.
function domainToASCII(domain: string): string | undefined {
    if (URL_DELIMITERS_OR_CONTROLS.test(domain)) {
        return undefined;
    }
    const dotted: string = domain.replace(UNICODE_DOTS, ".");
    if (dotted === "." || dotted === "") {
        return "";
    }
    const name: string = dotted.endsWith(".") ? dotted.slice(0, -1) : dotted;
    if (name.startsWith(".") || name.endsWith(".") || name.includes("..")) {
        return undefined;
    }
    // ASCII does not mean valid DNS: validate each label before case folding.
    // Avoid URL parsing here, which can reinterpret numeric labels as IPv4.
    if (ASCII_ONLY.test(name)) {
        return isValidASCIIName(name) ? name.toLowerCase() : undefined;
    }
    // UTS #46 may silently delete these characters. Join controls have
    // context-sensitive IDNA rules and are checked by the URL conversion.
    if (DEFAULT_IGNORABLE.test(name.replace(JOIN_CONTROLS, ""))) {
        return undefined;
    }
    try {
        const suffix: string = ".invalid";
        const hostname: string = new URL(`http://${name}${suffix}`).hostname;
        if (!hostname.endsWith(suffix)) {
            return undefined;
        }
        const ascii: string = hostname.slice(0, -suffix.length);
        if (!isValidASCIIName(ascii)
            || ascii.split(".").length !== name.split(".").length) {
            return undefined;
        }
        return ascii.toLowerCase();
    } catch {
        return undefined;
    }
}

/**
 * @summary A prefix trie of hierarchical `GeneralName`s
 * @description
 *
 * Indexes `dNSName`, `directoryName`, and `registeredID`. DNS labels are
 * reversed, so a stored name is a prefix of the names under it: a value at
 * `example.com` is found while descending `www.example.com`. Directory names
 * are not reversed; the root RDN comes first, the way an X.500 name is
 * written with the root on the left in the encoding. Object identifier arcs
 * are taken from the root arc outward.
 *
 * A trailing dot on a DNS name is stripped, and `.` and the empty string are
 * the DNS root. Unicode names are converted to ASCII. URL delimiters, percent
 * escapes, controls, invalid label syntax or lengths, ignored Unicode
 * characters (other than contextual join controls), and failed IDN
 * conversions are rejected; `setValue` returns `false`, `getValue` returns
 * `undefined`, and descent yields nothing. Unicode conversion uses the
 * runtime's URL/IDNA processing; this is not a complete DNS or
 * certificate-profile validator.
 * An empty descent also occurs when a valid name has no stored matches, so
 * validate untrusted names separately before applying security policies.
 *
 * A leading complete wildcard label is stripped: `*.example.com` and
 * `example.com` name the same trie node, and `*` names the DNS root. The node
 * is found for its base and all descendants. Other wildcard labels are
 * literal. These prefix semantics are not TLS wildcard identity matching.
 *
 * An optional constructor callback supplies directory attribute keys. When it
 * returns `undefined`, the DN heuristic is used for that attribute. Its
 * results must remain stable for the lifetime of the trie. RDN keys are
 * escaped before joining, so they can contain U+001F or backslashes.
 * Before normalization, DNS input is limited to 255 UTF-16 code units,
 * directory names to 255 RDNs and 255 total ATAVs, and encoded OIDs to
 * 255 content octets.
 * These limits are individually configurable. The DNS input limit is not the
 * same as the DNS 253-octet ASCII limit: Unicode input may contract during
 * IDN conversion. These limits do not bound individual RDN values or replace
 * application-level validation.
 *
 * @typeParam V The value stored at each name
 */
export class GeneralNameTrie<V> {
    private readonly stringifyAtav: StringifyAttributeTypeAndValue | undefined;
    private readonly limits: Required<GeneralNameTrieLimits>;

    /**
     * @param stringifyAtav Optional directory-attribute key formatter.
     * @param limits Optional pre-normalization input budgets.
     * @throws {RangeError} If a limit is not a non-negative safe integer.
     */
    constructor(stringifyAtav?: StringifyAttributeTypeAndValue, limits: GeneralNameTrieLimits = {}) {
        for (const limit of [limits.maxDNSCodeUnits, limits.maxRDNs, limits.maxATAVs, limits.maxOIDBytes]) {
            if (limit !== undefined && (!Number.isSafeInteger(limit) || limit < 0)) {
                throw new RangeError("GeneralNameTrie limits must be non-negative safe integers");
            }
        }
        this.stringifyAtav = stringifyAtav;
        this.limits = {
            maxDNSCodeUnits: limits.maxDNSCodeUnits ?? 255,
            maxRDNs: limits.maxRDNs ?? 255,
            maxATAVs: limits.maxATAVs ?? 255,
            maxOIDBytes: limits.maxOIDBytes ?? 255,
        };
    }

    /** @internal */
    protected dnsRoot: TrieNode<V> = node();
    /** @internal */
    protected x500Root: TrieNode<V> = node();
    /** @internal */
    protected oidRoot: TrieNode<V> = node();

    private getNeedleAndHaystack(gn: GeneralName): [ string[], TrieNode<V> ] | null {
        if ("dNSName" in gn) {
            if (gn.dNSName.length > this.limits.maxDNSCodeUnits) return null;
            const dnsName: string | undefined = domainToASCII(gn.dNSName);
            if (dnsName === undefined) {
                return null;
            }
            const baseName: string = dnsName === "*"
                ? ""
                : dnsName.startsWith("*.")
                    ? dnsName.slice(2)
                    : dnsName;
            const needle: string[] = baseName ? baseName.split(".").reverse() : [];
            return [ needle, this.dnsRoot ];
        } else if ("directoryName" in gn && ("rdnSequence" in gn.directoryName)) {
            if (gn.directoryName.rdnSequence.length > this.limits.maxRDNs) return null;
            let atavs = 0;
            for (const rdn of gn.directoryName.rdnSequence) {
                atavs += rdn.length;
                if (atavs > this.limits.maxATAVs) return null;
            }
            // JSON quotes and escapes each key, so an embedded unit separator
            // or backslash cannot be confused with an RDN boundary.
            const needle = gn.directoryName.rdnSequence.map(
                (rdn) => JSON.stringify(relativeDistinguishedNameToKey(rdn, this.stringifyAtav)),
            );
            return [ needle, this.x500Root ];
        } else if ("registeredID" in gn) {
            if (gn.registeredID.byteLength() > this.limits.maxOIDBytes) return null;
            const needle: string[] = gn.registeredID.nodesBigAndSmall.map((n) => n.toString());
            return [ needle, this.oidRoot ];
        } else {
            return null;
        }
    }

    /**
     * @summary Insert a general name and its associated value into the trie
     * @description
     *
     * This only inserts `GeneralName`s having these variants:
     *
     * - `dNSName`
     * - `directoryName`
     * - `registeredID` (an object identifier)
     *
     * @param gn The general name to index, which must have a variant that has a
     *  well-defined hierarchical structure.
     * @param value The value to set for the given general name.
     * @returns `true` if the general name was inserted, or `false` if it did
     *  not have a known, hierarchical variant or could not be keyed.
     */
    public setValue (gn: GeneralName, value: V): boolean {
        const needleAndHaystack: [ string[], TrieNode<V> ] | null
            = this.getNeedleAndHaystack(gn);
        if (!needleAndHaystack) {
            return false;
        }
        const [ needle, root ] = needleAndHaystack;
        let current = root;
        for (const component of needle) {
            let child = current.children.get(component);
            if (!child) {
                child = node();
                current.children.set(component, child);
            }
            current = child;
        }
        current.hasValue = true;
        current.value = value;
        return true;
    }

    /**
     * @summary The value stored at exactly this name
     * @param gn The general name
     * @returns The value, or `undefined` if this name was invalid or not stored
     */
    public getValue(gn: GeneralName): V | undefined {
        const maybe: [ string[], TrieNode<V> ] | null = this.getNeedleAndHaystack(gn);
        if (!maybe) {
            return undefined;
        }
        const [ needle, root ] = maybe;
        let current: TrieNode<V> | undefined = root;
        for (const component of needle) {
            current = current.children.get(component);
            if (!current) return undefined;
        }
        return current.value;
    }

    /**
     * @summary Walk from the root of the name out to `gn`, one level at a time
     * @description
     *
     * Yields one entry per level, including levels where nothing was stored
     * (`undefined`). The root is yielded only when a value was stored there,
     * including a falsy value such as `0`. A missing root is not yielded, so
     * the first yielded entry is the first label, arc, or RDN.
     *
     * @param gn The name to descend
     * @yields The value at each level, or `undefined` where nothing was stored.
     * Invalid names yield nothing.
     */
    public* descendOptionalValues(gn: GeneralName): IterableIterator<V | undefined> {
        const maybe: [ string[], TrieNode<V> ] | null = this.getNeedleAndHaystack(gn);
        if (!maybe) {
            return undefined;
        }
        const [ needle, root ] = maybe;
        if (root.hasValue) {
            yield root.value;
        }
        let current: TrieNode<V> | undefined = root;
        for (const component of needle) {
            current = current?.children.get(component);
            yield current?.value;
        }
    }

    /**
     * @summary Like {@link descendOptionalValues}, skipping levels with no value
     * @param gn The name to descend
     * @yields Each stored value from the root out to `gn`
     */
    public* descendValues(gn: GeneralName): IterableIterator<V> {
        for (const maybeValue of this.descendOptionalValues(gn)) {
            if (typeof maybeValue !== "undefined") {
                yield maybeValue;
            }
        }
    }

    /**
     * Returns flat-map snapshots for existing tests, not live storage.
     * @internal
     */
    public z__testingInternals(): Map<string, V>[] {
        return [
            flattenForTesting(this.dnsRoot),
            flattenForTesting(this.x500Root),
            flattenForTesting(this.oidRoot),
        ];
    }

}

function flattenForTesting<V>(root: TrieNode<V>): Map<string, V> {
    const values = new Map<string, V>();
    if (root.hasValue) values.set("", root.value as V);
    const path: string[] = [];
    const stack = [root.children.entries()];
    while (stack.length) {
        const next = stack[stack.length - 1]!.next();
        if (next.done) {
            stack.pop();
            if (stack.length) path.pop();
            continue;
        }
        const [component, child] = next.value;
        path.push(component);
        if (child.hasValue) values.set(path.join(ASCII_UNIT_SEPARATOR), child.value as V);
        stack.push(child.children.entries());
    }
    return values;
}

export default GeneralNameTrie;
