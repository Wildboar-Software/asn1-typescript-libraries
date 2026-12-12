import {
    ASN1Construction,
    ASN1Error,
    ASN1TagClass,
    ASN1UniversalType,
    DERElement,
    type ASN1Element,
} from "@wildboar/asn1";
import { prepString } from "@wildboar/dn";
import { _decodeUTF8String } from "@wildboar/asn1/functional";
import { decodeIA5String } from "./ia5.mjs";

type OtherNameNormalizer = (value: ASN1Element) => string | undefined;

// A single registry keeps type-specific comparison and key generation aligned.
// Types without an entry continue to use opaque ASN.1 element comparison.
const normalizers: ReadonlyMap<string, OtherNameNormalizer> = new Map([
    ["1.3.6.1.5.5.7.8.5", xmppAddrKey],
    ["1.3.6.1.5.5.7.8.7", srvNameKey],
]);

/** @internal */
export function otherNameNormalizer(typeId: string): OtherNameNormalizer | undefined {
    return normalizers.get(typeId);
}

const DNS_LABEL = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/;
const SERVICE_LABEL = /^_[A-Za-z0-9](?:[A-Za-z0-9-]{0,60}[A-Za-z0-9])?$/;

function isDNSName(value: string): boolean {
    const name = value.endsWith(".") ? value.slice(0, -1) : value;
    return name.length > 0 && name.length <= 253
        && name.split(".").every((label) => DNS_LABEL.test(label));
}

/** Normalize RFC 4985 names and its service-only or domain-only constraints. */
function srvNameKey(value: ASN1Element): string | undefined {
    if (value.tagClass !== ASN1TagClass.universal || value.tagNumber !== ASN1UniversalType.ia5String
        || (DERElement.isElement(value) && value.construction === ASN1Construction.constructed)) {
        return undefined;
    }
    let text: string;
    try {
        text = decodeIA5String(value);
    } catch (error) {
        if (error instanceof ASN1Error) return undefined;
        throw error;
    }
    if (text.startsWith("_")) {
        const dot = text.indexOf(".");
        const service = dot < 0 ? text : text.slice(0, dot);
        if (!SERVICE_LABEL.test(service) || (dot >= 0 && !isDNSName(text.slice(dot + 1)))) {
            return undefined;
        }
    } else if (!isDNSName(text)) {
        return undefined;
    }
    // RFC 4985 §3 calls for an exact, ASCII case-insensitive match.
    return text.toLowerCase();
}

/**
 * Prepare localpart and resourcepart with X.520 string preparation, and use
 * guarded runtime IDNA conversion for the domainpart. This is an
 * approximation, not a complete implementation of XMPP address preparation.
 */
function xmppAddrKey(value: ASN1Element): string | undefined {
    if (value.tagClass !== ASN1TagClass.universal || value.tagNumber !== ASN1UniversalType.utf8String
        || (DERElement.isElement(value) && value.construction === ASN1Construction.constructed)) {
        return undefined;
    }
    const text = _decodeUTF8String(value);
    const slash = text.indexOf("/");
    const bare = slash < 0 ? text : text.slice(0, slash);
    const at = bare.indexOf("@");
    if (at === 0 || (at >= 0 && bare.indexOf("@", at + 1) >= 0)) return undefined;
    const domain = at < 0 ? bare : bare.slice(at + 1);
    const normalizedDomain = xmppDomainKey(domain);
    if (normalizedDomain === undefined) return undefined;
    const local = at < 0 ? undefined : prepString(bare.slice(0, at), { caseFold: true });
    if (at >= 0 && local === undefined) return undefined;
    const resource = slash < 0 ? undefined : prepString(text.slice(slash + 1));
    if (slash >= 0 && resource === undefined) return undefined;

    // JSON framing preserves absent parts and delimiters inside a resource.
    return JSON.stringify([local ?? null, normalizedDomain, resource ?? null]);
}

const URL_DOMAIN_DELIMITERS = /[\u0000-\u0020\u007F-\u009F#%/:?@[\\\]]/;
const UNICODE_DOTS = /[\u3002\uFF0E\uFF61]/g;
const JOIN_CONTROLS = /[\u200C\u200D]/g;
const DEFAULT_IGNORABLE = /\p{Default_Ignorable_Code_Point}/u;

/** Normalize like DN domain keys without letting the URL parser consume syntax. */
function xmppDomainKey(domain: string): string | undefined {
    if (
        !domain
        || URL_DOMAIN_DELIMITERS.test(domain)
        || DEFAULT_IGNORABLE.test(domain.replace(JOIN_CONTROLS, ""))
    ) {
        return undefined;
    }
    const dotted = domain.normalize("NFKC").replace(UNICODE_DOTS, ".");
    const name = dotted.endsWith(".") ? dotted.slice(0, -1) : dotted;
    if (!name || URL_DOMAIN_DELIMITERS.test(name)) {
        return undefined;
    }
    try {
        // The nonnumeric suffix prevents URL from rewriting numeric domains as IPv4.
        const suffix = ".invalid";
        const hostname = new URL(`http://${name}${suffix}`).hostname;
        if (!hostname.endsWith(suffix)) {
            return undefined;
        }
        return hostname.slice(0, -suffix.length) || undefined;
    } catch {
        return undefined;
    }
}
