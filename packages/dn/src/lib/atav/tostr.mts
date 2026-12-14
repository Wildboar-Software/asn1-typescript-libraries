import { type ASN1Element, ASN1Construction, ASN1Error, ASN1TagClass, ASN1UniversalType, type OBJECT_IDENTIFIER } from "@wildboar/asn1";
import type { AttributeTypeAndValue } from "../AttributeTypeAndValue.ta.mjs";
import { distinguishedTypeToFriendlyString } from "./distinguishedTypeToString.mjs";
import teletexToString from "@wildboar/teletex";
import { escapeDistinguishedValue } from "../escapeDistinguishedValue.mjs";
import { id_at_postalAddress, id_at_registeredAddress } from "./distinguishedTypeToString.mjs";
import { prepString } from "../prepString.mjs";

/**
 * @summary Convert one attribute type and value to a string
 * @description
 *
 * Replaces the built-in conversion of a single {@link AttributeTypeAndValue}
 * used by {@link attributeTypeAndValueToString},
 * {@link attributeTypeAndValueToUnescapedString},
 * {@link attributeTypeAndValueToLdapString}, {@link attributeTypeAndValueToKey},
 * and the RDN, RDN sequence, and `Name` stringifiers that call them. Return
 * `undefined` to use the built-in conversion for that pair.
 *
 * `escape` is `true` when the value should be escaped as in IETF RFC 4514
 * (all callers except {@link attributeTypeAndValueToUnescapedString}).
 *
 * @param atav The attribute type and value
 * @param escape Whether to escape the value as in IETF RFC 4514
 * @returns The string form, or `undefined` to use the built-in conversion
 */
export type StringifyAttributeTypeAndValue = (
    atav: AttributeTypeAndValue,
    escape: boolean,
) => string | undefined;

/**
 * @internal
 */
function bytesToHex(bytes: Uint8Array): string {
    if (bytes instanceof Buffer) {
      return bytes.toString("hex");
    }
    return Buffer.from(
        bytes.buffer,
        bytes.byteOffset,
        bytes.byteLength,
    ).toString("hex");
}

/**
 * @summary String encode an LDAP value when the syntax is not known.
 * @description
 *
 * Hex-encodes the BER of `value`. {@link ASN1Element.toBytes} returns a
 * slice of the Node.js Buffer pool. This hex-encodes that one slice;
 * combining `.buffer` / `.byteOffset` / `.byteLength` from separate
 * `toBytes()` calls can read leftover pool bytes when the pool wraps.
 *
 * @param value The value to encode.
 * @returns The encoded value, `#` followed by lowercase hexadecimal.
 * @function
 */
export
function defaultValueEncoder (value: ASN1Element): string {
    return "#" + bytesToHex(value.toBytes());
}

const directoryStringTagNumbers = new Set([
    ASN1UniversalType.teletexString,
    ASN1UniversalType.printableString,
    ASN1UniversalType.utf8String,
    ASN1UniversalType.bmpString,
    ASN1UniversalType.universalString,
]);

/**
 * Read a flat, nonempty list of DirectoryString alternatives, or return null.
 * @internal
 */
export function readStringList(value: ASN1Element): ASN1Element[] | null {
    if (
        value.tagClass !== ASN1TagClass.universal
        || value.tagNumber !== ASN1UniversalType.sequence
        || value.construction !== ASN1Construction.constructed
    ) {
        return null;
    }
    let els: ASN1Element[];
    try {
        els = value.sequence;
    } catch (e) {
        // The outer SEQUENCE may be intact even when a child BER element is not.
        if (e instanceof ASN1Error) return null;
        throw e;
    }
    if (els.length === 0) {
        return null;
    }
    for (let i = 0; i < els.length; i++) {
        if (els[i].tagClass !== ASN1TagClass.universal || !directoryStringTagNumbers.has(els[i].tagNumber)) {
            return null;
        }
    }
    return els;
}

export
function looksLikeStringList(value: ASN1Element): boolean {
    return readStringList(value) !== null;
}

const telephoneTypes: ReadonlySet<string> = new Set([
    "telephoneNumber",
    "homePhone",
    "mobile",
    "pager",
]);

const emailTypes: ReadonlySet<string> = new Set([
    "intEmail",
    "emailAddress",
]);

const looksLikeTelephoneNumber: RegExp = /^\+[0-9 -]*[0-9]$/;
const dnsLabel: RegExp = /^(?!-)[\p{L}\p{M}\p{N}_-]{1,63}(?<!-)$/u;
const topLevelDomainLabel: RegExp = /^\p{L}[\p{L}\p{M}\p{N}-]{0,62}(?<!-)$/u;
const looksLikeEmailAddress: RegExp = /^([^@\s]+)@([^@\s]+)$/;
const looksLikeJabberID: RegExp = /^[^@/\s]+@([^@/\s]+)\/\S/;
// URL delimiters, percent escapes, and controls can be consumed or discarded
// rather than interpreted as part of the domain.
const urlDomainDelimiters: RegExp = /[\u0000-\u0020\u007F#%/:?@[\\\]]/;

const CASE_IGNORE_PREPARATION = { caseFold: true } as const;
const PRINTABLE_CASE_IGNORE_PREPARATION = { caseFold: true, isPrintable: true } as const;
const PRINTABLE_EXACT_PREPARATION = { isPrintable: true } as const;

function hasPrintableRepertoire (tagNumber: number): boolean {
    return tagNumber === ASN1UniversalType.printableString
        || tagNumber === ASN1UniversalType.numericString
        || tagNumber === ASN1UniversalType.visibleString
        || tagNumber === ASN1UniversalType.objectDescriptor;
}

function caseIgnore (str: string, preferPrintable: boolean = false): string {
    return prepString(str, preferPrintable ? PRINTABLE_CASE_IGNORE_PREPARATION : CASE_IGNORE_PREPARATION) ?? str;
}

function looksLikeDomainName (str: string): boolean {
    const name = str.endsWith(".") ? str.slice(0, -1) : str;
    if (name.length > 253) {
        return false;
    }
    const labels = name.split(".");
    return (
        labels.length >= 2
        && labels.every((label) => dnsLabel.test(label))
        && topLevelDomainLabel.test(labels[labels.length - 1])
    );
}

/**
 * Convert a domain to ASCII without treating any of its contents as URL syntax.
 *
 * This is not a drop-in replacement for Node's `domainToASCII`: URL delimiters
 * are rejected and numeric domains are not interpreted as IPv4 addresses.
 * It uses the runtime's IDNA conversion, not full DNS or X.520 validation.
 *
 * @param domain The domain to convert
 * @returns The ASCII domain, or `undefined` if it cannot be converted safely
 */
function tryDomainToASCII (domain: string): string | undefined {
    if (!domain || urlDomainDelimiters.test(domain)) {
        return undefined;
    }
    try {
        // A nonnumeric final label prevents the URL parser from rewriting IPv4.
        const suffix = ".invalid";
        const hostname = new URL(`http://${domain}${suffix}`).hostname;
        if (!hostname.endsWith(suffix)) {
            return undefined;
        }
        return hostname.slice(0, -suffix.length) || undefined;
    } catch {
        return undefined;
    }
}

/**
 * Normalize a domain to lowercase A-labels without a trailing root dot.
 * Preserve the original if conversion cannot safely consume the whole value.
 * Case folding is not applied before IDNA mapping: it would map `ß` to `ss`.
 */
function normalizeDomainName (str: string): string {
    if (urlDomainDelimiters.test(str)) {
        return str;
    }
    const prepped = str.normalize("NFKC").replace(/[\u3002\uFF0E\uFF61]/g, ".");
    const name = prepped.endsWith(".") ? prepped.slice(0, -1) : prepped;
    return tryDomainToASCII(name) ?? str;
}

function normalizeEmailAddress (str: string, preferPrintable: boolean): string {
    const at = str.lastIndexOf("@");
    if (at <= 0) {
        return caseIgnore(str, preferPrintable);
    }
    return `${caseIgnore(str.slice(0, at), preferPrintable)}@${normalizeDomainName(str.slice(at + 1))}`;
}

/**
 * Roughly IETF RFC 7622: the localpart is case-folded, the domainpart is
 * normalized like a DNS name, and the resourcepart is case-sensitive.
 */
function normalizeJabberID (str: string, preferPrintable: boolean): string {
    const slash = str.indexOf("/");
    const bare = (slash === -1) ? str : str.slice(0, slash);
    const resource = (slash === -1) ? "" : str.slice(slash).normalize("NFC");
    const at = bare.indexOf("@");
    const local = (at === -1) ? "" : `${caseIgnore(bare.slice(0, at), preferPrintable)}@`;
    return local + normalizeDomainName(bare.slice(at + 1)) + resource;
}

function normalizeTelephoneNumber (str: string, preferPrintable: boolean): string {
    return caseIgnore(str, preferPrintable).replace(/[ -]/g, "");
}

export
function comparableString (
    type_: OBJECT_IDENTIFIER,
    tagNumber: number,
    str: string,
): string {
    const typeName: string | null = distinguishedTypeToFriendlyString(type_);
    const trimmed: string = str.trim();
    const preferPrintable = hasPrintableRepertoire(tagNumber);
    if (typeName === "urnC") {
        return prepString(str, preferPrintable ? PRINTABLE_EXACT_PREPARATION : undefined) ?? str;
    }
    if (telephoneTypes.has(typeName as string)) {
        return normalizeTelephoneNumber(str, true);
    }
    if (tagNumber === ASN1UniversalType.numericString) {
        return str.replaceAll(" ", "");
    }
    if (typeName === "dnsName") {
        return normalizeDomainName(str);
    }
    if (typeName === "mail") {
        const prepared = caseIgnore(str, preferPrintable);
        const at = prepared.lastIndexOf("@");
        // Also ignore a DNS root dot, but do not strip dots from URL-like data.
        return (at > 0 && at < prepared.length - 2 && prepared.endsWith(".")
            && !urlDomainDelimiters.test(prepared.slice(at + 1)))
            ? prepared.slice(0, -1)
            : prepared;
    }
    if (emailTypes.has(typeName as string)) {
        return normalizeEmailAddress(str, preferPrintable);
    }
    if (typeName === "jid") {
        return normalizeJabberID(str, preferPrintable);
    }
    if (typeName === null) {
        if (
            tagNumber === ASN1UniversalType.printableString
            && trimmed.length < 32
            && looksLikeTelephoneNumber.test(trimmed)
        ) {
            return normalizeTelephoneNumber(trimmed, preferPrintable);
        }
        const jidMatch = (
            (tagNumber === ASN1UniversalType.utf8String)
            && looksLikeJabberID.exec(trimmed)
        );
        if (jidMatch && looksLikeDomainName(jidMatch[1])) {
            return normalizeJabberID(trimmed, preferPrintable);
        }
        const emailMatch = looksLikeEmailAddress.exec(trimmed);
        if (emailMatch && looksLikeDomainName(emailMatch[2])) {
            return normalizeEmailAddress(trimmed, preferPrintable);
        }
        if (looksLikeDomainName(trimmed)) {
            return normalizeDomainName(trimmed);
        }
    }
    return caseIgnore(str, preferPrintable);
}

/**
 * @summary Stringify a sequence of address or string-list lines
 * @description
 *
 * When `comparable` is `true`, each line is prepared with case folding to
 * produce a heuristic comparison value. It describes the requested output,
 * not whether the input is already prepared. If preparation fails, the
 * original line is used. When `false`, lines are not prepared.
 *
 * In either mode, literal `$` and `\` in each line are escaped as `\24` and
 * `\5C` before joining the lines with `$`. DN escaping is applied separately
 * by the caller when needed.
 *
 * @param els The ASN.1 DirectoryString lines
 * @param comparable Whether to prepare the lines for comparison
 * @returns The stringified sequence
 */
function stringListToString(els: ASN1Element[], comparable: boolean): string {
    const ret = new Array<string>(els.length);
    for (let i = 0; i < els.length; i++) {
        const el = els[i];
        // Postal lines and heuristically recognized string lists contain
        // DirectoryString alternatives, never nested lists.
        // Decode them directly rather than recursively reusing the postal type.
        let line: string;
        switch (el.tagNumber) {
            case ASN1UniversalType.teletexString: line = teletexToString(el.teletexString); break;
            case ASN1UniversalType.printableString: line = el.printableString; break;
            case ASN1UniversalType.utf8String: line = el.utf8String; break;
            case ASN1UniversalType.bmpString: line = el.bmpString; break;
            case ASN1UniversalType.universalString: line = el.universalString; break;
            default: throw new Error("Invalid DirectoryString tag");
        }
        const normalized = comparable ? caseIgnore(line) : line;
        // RFC 4517 postal-address escaping precedes RFC 4514 DN escaping.
        ret[i] = normalized.replace(/[\\$]/g, (char) => char === "\\" ? "\\5C" : "\\24");
    }
    return ret.join("$");
}

function timeToString (time: Date, comparable: boolean): string {
    const iso = time.toISOString();
    return comparable ? iso.replace(/\.\d+Z$/, "Z") : iso;
}

/**
 * @summary Stringify a distinguished value
 * @description
 *
 * Stringifies the value of an attribute type and value, or returns `null` if
 * the value cannot be displayed as a string.
 * `OBJECT IDENTIFIER` values retain arbitrarily large arcs.
 * String-list values use the LDAP postal-address syntax: lines are separated
 * by `$`, with literal `$` and `\` within a line escaped as `\24` and `\5C`.
 *
 * If `comparable` is `true`, the value is normalized so that two values that
 * would match under the equality matching rule of the attribute type
 * (probably) produce identical strings. Since the matching rule of an
 * arbitrary attribute type is not known, this is heuristic:
 *
 * - Strings are prepared per ITU-T Recommendation X.520, Section 7, with case
 *   folding, except for `urnC`, which is case-sensitive.
 * - Telephone number attribute types, and `PrintableString`s of unrecognized
 *   types that look like international telephone numbers, have spaces and
 *   hyphens removed.
 * - `NumericString`s have spaces removed.
 * - DNS names (`dnsName`, or unrecognized types whose value looks like a DNS
 *   name) are converted to lowercase punycode (A-labels). Domains that cannot
 *   be safely converted as a whole are retained verbatim.
 * - Internationalized email addresses and Jabber IDs have their local parts
 *   case-folded and their domains normalized like DNS names. `mail` uses
 *   case-ignore preparation of the whole value and ignores a trailing domain
 *   dot.
 * - `UTCTime` and `GeneralizedTime` are truncated to seconds.
 * - Postal addresses have each line prepared with case folding.
 *
 * The output is not meant to be displayed.
 *
 * @param type_ The attribute type
 * @param value The attribute value
 * @param comparable Whether to normalize the output for byte-wise comparison
 * @returns The stringified value, or `null` if it cannot be stringified
 * @function
 */
export
function distinguishedValueToString(
    type_: OBJECT_IDENTIFIER,
    value: ASN1Element,
    comparable: boolean = false,
): string | null {
    if (value.tagClass !== ASN1TagClass.universal) {
        return null;
    }

    const s = (str: string): string => comparable
        ? comparableString(type_, value.tagNumber, str)
        : str;

    switch (value.tagNumber) {
        case (ASN1UniversalType.boolean): return (value.boolean ? "TRUE" : "FALSE");
        case (ASN1UniversalType.integer): return value.integer.toString();
        case (ASN1UniversalType.bitString):
            return `'${Array
                .from(value.bitString)
                .map((num) => num.toString())
                .join("")
            }'B`;
        case (ASN1UniversalType.octetString):
            return `'${bytesToHex(value.octetString)}'H`;
        case (ASN1UniversalType.nill): return "NULL";
        case (ASN1UniversalType.objectIdentifier): return value.objectIdentifier.toString();
        case (ASN1UniversalType.objectDescriptor): return s(value.objectDescriptor);
        case (ASN1UniversalType.realNumber): return value.real.toString();
        case (ASN1UniversalType.enumerated): return value.enumerated.toString();
        case (ASN1UniversalType.utf8String): return s(value.utf8String);
        case (ASN1UniversalType.relativeOID): return value
            .relativeObjectIdentifier
            .map((arc) => arc.toString())
            .join(".");
        case (ASN1UniversalType.time): return value.time;
        case (ASN1UniversalType.sequence): {
            if (type_.isEqualTo(id_at_postalAddress) || type_.isEqualTo(id_at_registeredAddress)) {
                // X.520 PostalAddress specifically requires a flat string list.
                const lines = readStringList(value);
                return lines ? stringListToString(lines, comparable) : null;
            }
            // Other SEQUENCEs are only displayed this way if they resemble
            // a string list; their actual attribute syntax may be different.
            const lines = readStringList(value);
            return lines ? stringListToString(lines, comparable) : null;
        }
        case (ASN1UniversalType.numericString): return s(value.numericString);
        case (ASN1UniversalType.printableString): return s(value.printableString);
        case (ASN1UniversalType.teletexString): return s(teletexToString(value.teletexString));
        case (ASN1UniversalType.ia5String): return s(value.ia5String);
        case (ASN1UniversalType.utcTime): return timeToString(value.utcTime, comparable);
        case (ASN1UniversalType.generalizedTime): return timeToString(value.generalizedTime, comparable);
        case (ASN1UniversalType.graphicString): return s(value.graphicString);
        case (ASN1UniversalType.visibleString): return s(value.visibleString);
        case (ASN1UniversalType.generalString): return s(value.generalString);
        case (ASN1UniversalType.universalString): return s(value.universalString);
        case (ASN1UniversalType.bmpString): return s(value.bmpString);
        case (ASN1UniversalType.date): return value.date.toISOString();
        case (ASN1UniversalType.timeOfDay): {
            const tod = value.timeOfDay;
            return `${tod.getUTCHours()}:${tod.getUTCMinutes()}:${tod.getUTCSeconds()}`;
        }
        case (ASN1UniversalType.dateTime): return value.dateTime.toISOString();
        case (ASN1UniversalType.duration): return value.duration.toString();
        case (ASN1UniversalType.oidIRI): return comparable
            ? value.oidIRI.toLowerCase()
            : value.oidIRI;
        case (ASN1UniversalType.roidIRI): return comparable
            ? value.relativeOIDIRI.toLowerCase()
            : value.relativeOIDIRI;
        default: {
            return null;
        }
    }
}

function unrecognizedToString(type_: OBJECT_IDENTIFIER, value: ASN1Element): string {
    return `${type_.toString()}=${defaultValueEncoder(value)}`;
}

function formatAttributeTypeAndValue(
    atav: AttributeTypeAndValue,
    escape: boolean,
    ldapStrict: boolean,
    stringifyAtav?: StringifyAttributeTypeAndValue,
): string {
    const custom: string | undefined = stringifyAtav?.(atav, escape);
    if (custom !== undefined) {
        return custom;
    }
    const key: string | null = distinguishedTypeToFriendlyString(atav.type_, ldapStrict);
    if (key === null) {
        return unrecognizedToString(atav.type_, atav.value);
    }
    let value: string | null = distinguishedValueToString(atav.type_, atav.value);
    if (value === null) {
        return unrecognizedToString(atav.type_, atav.value);
    }
    if (escape) {
        value = escapeDistinguishedValue(value);
    }
    return `${key}=${value}`;
}

/**
 * @summary Convert an attribute type and value to an escaped string
 * @description
 *
 * Uses a short attribute name when one is known, including names that are not
 * registered LDAP descriptors, and escapes the value per IETF RFC 4514 so the
 * result can be embedded in an RDN or DN string and round-tripped with
 * {@link AttributeTypeAndValue.fromStringX520}. Otherwise the type is a
 * numeric object identifier and the value is its hexadecimal BER encoding.
 *
 * @param atav The attribute type and value
 * @param stringifyAtav Optional function that replaces conversion of this
 *  attribute type and value. Return `undefined` to use the built-in
 *  conversion.
 * @returns A string of the form `type=escapedvalue` or `numericoid=#hex`
 * @function
 */
export function attributeTypeAndValueToString(
    atav: AttributeTypeAndValue,
    stringifyAtav?: StringifyAttributeTypeAndValue,
): string {
    return formatAttributeTypeAndValue(atav, true, false, stringifyAtav);
}

/**
 * @summary Convert an attribute type and value to an unescaped display string
 * @description
 *
 * Like {@link attributeTypeAndValueToString}, except the value is not escaped
 * per IETF RFC 4514. Suitable for standalone display, but not safe to embed
 * directly in an RDN or DN string. Syntax-specific escaping, such as postal
 * address line escaping, is still applied.
 *
 * @param atav The attribute type and value
 * @param stringifyAtav Optional function that replaces conversion of this
 *  attribute type and value. Return `undefined` to use the built-in
 *  conversion.
 * @returns A string of the form `type=value` or `numericoid=#hex`
 * @function
 */
export function attributeTypeAndValueToUnescapedString(
    atav: AttributeTypeAndValue,
    stringifyAtav?: StringifyAttributeTypeAndValue,
): string {
    return formatAttributeTypeAndValue(atav, false, false, stringifyAtav);
}

/**
 * @summary Convert an attribute type and value to a strict RFC 4514 LDAP string
 * @description
 *
 * Like {@link attributeTypeAndValueToString}, except an attribute type that is
 * not a registered LDAP descriptor is treated as unrecognized: the type is a
 * numeric object identifier and the value is its hexadecimal BER encoding.
 * String values are always escaped per IETF RFC 4514.
 *
 * @param atav The attribute type and value
 * @param stringifyAtav Optional function that replaces conversion of this
 *  attribute type and value. Return `undefined` to use the built-in
 *  conversion.
 * @returns A string of the form `descr=escapedvalue` or `numericoid=#hex`
 * @function
 */
export function attributeTypeAndValueToLdapString(
    atav: AttributeTypeAndValue,
    stringifyAtav?: StringifyAttributeTypeAndValue,
): string {
    return formatAttributeTypeAndValue(atav, true, true, stringifyAtav);
}

/**
 * @summary Convert an attribute type and value to a comparison key
 * @description
 *
 * Produces a string such that two attribute types and values that would
 * match under the equality matching rule of their attribute type (probably)
 * produce identical keys. The attribute type is always a numeric object
 * identifier. The value is normalized by {@link distinguishedValueToString}
 * with `comparable` set and escaped per IETF RFC 4514, or, if it has no string
 * form, is its hexadecimal BER encoding (which is never escaped).
 * For generic SEQUENCEs, heuristic comparison may match values with different
 * keys, including when their keys fall back to hexadecimal BER encodings.
 *
 * @param atav The attribute type and value
 * @param stringifyAtav Optional function that replaces conversion of this
 *  attribute type and value. Return `undefined` to use the built-in key.
 * @returns A string of the form `numericoid=escapednormalizedvalue`
 * @function
 */
export function attributeTypeAndValueToKey(
    atav: AttributeTypeAndValue,
    stringifyAtav?: StringifyAttributeTypeAndValue,
): string {
    const custom: string | undefined = stringifyAtav?.(atav, true);
    if (custom !== undefined) {
        return custom;
    }
    const value: string | null = distinguishedValueToString(atav.type_, atav.value, true);
    if (value === null) {
        return unrecognizedToString(atav.type_, atav.value);
    }
    return `${atav.type_.toString()}=${escapeDistinguishedValue(value)}`;
}

export default attributeTypeAndValueToString;
