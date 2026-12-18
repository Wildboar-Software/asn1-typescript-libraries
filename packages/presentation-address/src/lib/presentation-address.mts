import {
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    ASN1UniversalType as _UniversalType,
    BERElement,
    type OCTET_STRING,
    type OPTIONAL,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import { X213NetworkAddress, type RFC1278ParseError } from "@wildboar/nsap-address";
import { Buffer } from "node:buffer";

function octetsToBuffer(octets: OCTET_STRING): Buffer {
    // Keep the previous snapshot behavior when another thread can mutate the bytes.
    if (typeof SharedArrayBuffer !== "undefined" && octets.buffer instanceof SharedArrayBuffer) {
        return Buffer.from(octets);
    }
    return Buffer.from(octets.buffer, octets.byteOffset, octets.byteLength);
}

function compareSelectors(
    selector1: OCTET_STRING | undefined,
    selector2: OCTET_STRING | undefined,
): boolean {
    if (!selector1 && !selector2) {
        return true;
    }
    if (!selector1 || !selector2) {
        return false;
    }
    if (selector1.length !== selector2.length) {
        return false;
    }
    return Buffer.compare(selector1, selector2) === 0;
}

function printOctetString(octetString: OCTET_STRING): string {
    const hex = octetsToBuffer(octetString).toString("hex").toUpperCase();
    return `'${hex}'H`;
}

function validateRfc1278NetworkAddresses(nAddresses: OCTET_STRING[]): void {
    if (nAddresses.length === 0) {
        throw new Error("RFC 1278 requires at least one network address");
    }
    for (let i = 0; i < nAddresses.length; i++) {
        if (!nAddresses[i]?.length) {
            throw new Error(`RFC 1278 network address at index ${i} must not be empty`);
        }
    }
}

/**
 * The strings representation of the components of a `PresentationAddress`.
 */
export type PresentationAddressStrings = {
    /**
     * The presentation-layer selector as a string.
     */
    pSelector?: string | undefined;
    /**
     * The session-layer selector as a string.
     */
    sSelector?: string | undefined;
    /**
     * The transport-layer selector as a string.
     */
    tSelector?: string | undefined;
    /**
     * The network-layer addresses as strings.
     */
    nAddresses: string[];
}

function decodeJEROctets(
    value: unknown,
    encoding: "base64" | "hex",
    field: string,
): OCTET_STRING {
    if (typeof value !== "string") {
        throw new TypeError(`${field} must be a string`);
    }
    if (encoding === "hex") {
        if (value.length % 2 !== 0 || /[^0-9A-Fa-f]/.test(value)) {
            throw new SyntaxError(`${field} must be a hexadecimal octet string`);
        }
        return Buffer.from(value, "hex");
    }
    const decoded = Buffer.from(value, "base64");
    // Buffer accepts whitespace, invalid characters, and missing padding.
    // Re-encoding requires the canonical RFC 4648 spelling, including pad bits.
    if (decoded.toString("base64") !== value) {
        throw new SyntaxError(`${field} must be a canonical base64 string`);
    }
    return decoded;
}

function is_other_char(c: number): boolean {
    return (c >= 0x30 && c <= 0x39)
        || (c >= 0x41 && c <= 0x5a)
        || (c >= 0x61 && c <= 0x7a)
        || c === 0x2b // +
        || c === 0x2d // -
        || c === 0x2e; // .
}

function selectorToRfc1278String(
    selector: OCTET_STRING,
): string {
    const len = selector.length;
    /*
    Rationale:
  
    We check that len is greater than two before deciding to print as IA5,
    because:
    1. If the len is 2 or less, it is unlikely that the bytes actually encode
       a real ASCII. On the other hand, there is less than a 1% chance that all
       three or more characters are <other> by random chance.
    2. Two bytes are used in US GOSIP to encode selectors as an unsigned
       integer, so this prevents these selectors from being occassionally
       misrepresented in strings as ASCII.
  
    We check that the string is less than or equal to 16 bytes, because it is
    unlikely that an ASCII string longer than 16 bytes won't contain some
    non-<other> character, which would invalidate our requirements for printing.
    Sixteen bytes is the size limit for selectors in the ITU-T Rec. X.225 OSI
    Session protocol.
    */
    if (len > 2 && len <= 16) {
        let isOther = true;
        for (let i = 0; i < len; i++) {
            if (!is_other_char(selector[i]!)) {
                isOther = false;
                break;
            }
        }
        if (isOther) {
            return `"${octetsToBuffer(selector).toString("ascii")}"`;
        }
    }
    return printOctetString(selector);
}

function selectorComponents(
    pSelector: OPTIONAL<OCTET_STRING>,
    sSelector: OPTIONAL<OCTET_STRING>,
    tSelector: OPTIONAL<OCTET_STRING>,
    encode: (selector: OCTET_STRING) => string,
): string[] {
    const selectors = pSelector !== undefined
        ? [pSelector, sSelector, tSelector]
        : sSelector !== undefined
            ? [sSelector, tSelector]
            : tSelector !== undefined
                ? [tSelector]
                : [];
    // RFC 1278 has no spelling for an absent lower-layer selector when a
    // higher-layer selector is present; its empty token denotes an empty value.
    return selectors.map((selector) => (
        selector && selector.length > 0 ? encode(selector) : ""
    ));
}

function selectorFromRfc1278String(s: string): OCTET_STRING | "malformed" {
    // A string with a length of one cannot be a valid selector string.
    if (s.length == 1) {
        return "malformed";
    }
    if (s.length === 0) {
        return new Uint8Array();
    }
    const firstChar = s[0];
    switch (firstChar) {
        case '"': {
            // string of <other>
            if (!s.endsWith('"')) {
                return "malformed";
            }
            const sub = s.slice(1, -1);
            if (sub.length === 0) {
                return "malformed";
            }
            for (let i = 0; i < sub.length; i++) {
                if (!is_other_char(sub.charCodeAt(i))) {
                    return "malformed";
                }
            }
            return Buffer.from(sub, "ascii");
        }
        case "'":
            // hexstring
            if (!s.endsWith("'H")) {
                return "malformed";
            }
            const sub = s.slice(1, -2);
            if (sub.length === 0 || sub.length % 2 !== 0 || /[^0-9A-Fa-f]/.test(sub)) {
                return "malformed";
            }
            return Buffer.from(sub, "hex");
        case "#":
            // US GOSIP
            if (!/^\d+$/.test(s.slice(1))) {
                return "malformed";
            }
            const num = Number.parseInt(s.slice(1), 10);
            if (Number.isNaN(num) || num < 0 || num > 65535) {
                return "malformed";
            }
            return Buffer.from([num >> 8, num & 0xFF]);
        default:
            return "malformed";
    }
}

/**
* @summary PresentationAddress
* @description
* 
* Full OSI protocol stack address for an application. Various improvements have
* made this data structure suitable for representing modern non-OSI network
* addresses, including IPv4, IPv6, and URLs; generally, when these formats are
* used, the selectors are absent.
*
* ### ASN.1 Definition:
*
* ```asn1
* PresentationAddress ::= SEQUENCE {
*   pSelector   [0]  OCTET STRING OPTIONAL,
*   sSelector   [1]  OCTET STRING OPTIONAL,
*   tSelector   [2]  OCTET STRING OPTIONAL,
*   nAddresses  [3]  SET SIZE (1..MAX) OF OCTET STRING,
*   ... }
* ```
*
*/
export class PresentationAddress {
    public readonly pSelector: OPTIONAL<OCTET_STRING>;
    public readonly sSelector: OPTIONAL<OCTET_STRING>;
    public readonly tSelector: OPTIONAL<OCTET_STRING>;
    public readonly nAddresses: OCTET_STRING[];
    public readonly _unrecognizedExtensionsList: _Element[] = [];

    /**
     * @summary Constructs a new `PresentationAddress` from its parts
     * @param pSelector The presentation-layer selector.
     * @param sSelector The session-layer selector.
     * @param tSelector The transport-layer selector.
     * @param nAddresses The network-layer addresses.
     * @param _unrecognizedExtensionsList The unrecognized ASN.1 tag-length-value components.
     * @public
     * @constructor
     */
    constructor(
        pSelector: OPTIONAL<OCTET_STRING>,
        sSelector: OPTIONAL<OCTET_STRING>,
        tSelector: OPTIONAL<OCTET_STRING>,
        nAddresses: OCTET_STRING[],
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.pSelector = pSelector;
        this.sSelector = sSelector;
        this.tSelector = tSelector;
        this.nAddresses = nAddresses;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Converts the PresentationAddress to the ASN.1 string representation.
     * @description
     * 
     * This converts the PresentationAddress to an ASN.1 string, such as:
     * 
     * ```asn1
     * { pSelector '0102'H, sSelector '0304'H, tSelector '0506'H, nAddresses { '0708'H } }
     * ```
     * 
     * @public
     * @method
     */
    public toASN1String(): string {
        const components: string[] = [];
        if (this.pSelector) {
            components.push(`pSelector ${printOctetString(this.pSelector)}`);
        }
        if (this.sSelector) {
            components.push(`sSelector ${printOctetString(this.sSelector)}`);
        }
        if (this.tSelector) {
            components.push(`tSelector ${printOctetString(this.tSelector)}`);
        }
        components.push(`nAddresses { ${this.nAddresses.map(nAddress => printOctetString(nAddress)).join(", ")} }`);
        return `{ ${components.join(", ")} }`;
    }

    /**
     * @summary Converts the PresentationAddress to the JSON Encoding Representation (JER).
     * @description
     * 
     * This converts the PresentationAddress to a JSON object, such as:
     * 
     * ```json
     * { pSelector: "0102", sSelector: "0304", tSelector: "0506", nAddresses: [ "0708" ] }
     * ```
     * 
     * The `encoding` parameter determines how the `OCTET STRING`s are encoded.
     * 
     * @param encoding The encoding to use for the selectors and network addresses.
     * @returns The JSON object.
     * @private
     * @method
     */
    private toJER(encoding: "base64" | "hex"): PresentationAddressStrings {
        return {
            pSelector: this.pSelector && octetsToBuffer(this.pSelector).toString(encoding),
            sSelector: this.sSelector && octetsToBuffer(this.sSelector).toString(encoding),
            tSelector: this.tSelector && octetsToBuffer(this.tSelector).toString(encoding),
            nAddresses: this.nAddresses.map(address => octetsToBuffer(address).toString(encoding)),
        };
    }

    /**
     * @summary Converts the PresentationAddress to the JSON Encoding Rules (JER)
     *  encoding using hexadecimal for the `OCTET STRING`s.
     * @description
     * 
     * This converts the PresentationAddress to a JSON Encoding Rules (JER)
     * encoding, such as:
     * 
     * ```json
     * { pSelector: "0102", sSelector: "0304", tSelector: "0506", nAddresses: [ "0708" ] }
     * ```
     * 
     * @returns The JSON object.
     * @public
     * @method
     */
    public toHexadecimalJER(): PresentationAddressStrings {
        return this.toJER("hex");
    }

    /**
     * @summary Converts the PresentationAddress to the JSON Encoding Rules (JER)
     *  encoding using base64 for the `OCTET STRING`s.
     * @description
     * 
     * This converts the PresentationAddress to a JSON Encoding Rules (JER)
     * encoding, such as:
     * 
     * ```json
     * { tSelector: "MTIzNA==", nAddresses: [ "/wABaHR0cHM6Ly9leGFtcGxlLmNvbQ==" ] }
     * ```
     * 
     * @returns The JSON object.
     * @public
     * @method
     */
    public toBase64JER(): PresentationAddressStrings {
        return this.toJER("base64");
    }

    /**
     * @summary Converts the PresentationAddress to the JSON Encoding Rules (JER)
     *  encoding using hexadecimal for the `OCTET STRING`s.
     * @description
     * 
     * This converts the PresentationAddress to a JSON Encoding Rules (JER)
     * encoding, such as:
     * 
     * ```json
     * { pSelector: "0102", sSelector: "0304", tSelector: "0506", nAddresses: [ "0708" ] }
     * ```
     * 
     * @returns The JSON object.
     * @public
     * @method
     */
    public toJSON(): PresentationAddressStrings {
        return this.toHexadecimalJER();
    }

    /**
     * @summary Converts the PresentationAddress to the IETF RFC 1278 string representation.
     * @description
     * 
     * This converts the PresentationAddress to an 
     * [IETF RFC 1278](https://datatracker.ietf.org/doc/html/rfc1278) string.
     * 
     * Examples of the string representations are:
     * 
     * ```text
     * "256"/NS+a433bb93c1_NS+aa3106
     * 
     * #63/#41/#12/X121+234219200300
     * 
     * '3a'H/TELEX+00728722+X.25(80)+02+00002340555+CUDF+"892796"
     * 
     * TELEX+00728722+RFC-1006+03+10.0.0.6
     * ```
     * 
     * If `onlyStandard` is `true`, then only the IETF RFC 1278-standardized
     * syntaxes for representing the network addresses are used; you may wish to
     * set this to `true` if you are exporting a presentation address for
     * consumption between applications, and therefore, if interoperability is
     * important. Leaving this `false` will give you a modern syntaxes for
     * IP addresses and URLs.
     * 
     * For even more interoperable string representations, use
     * {@link toMostInteroperableString}.
     *
     * RFC 1278 requires lower-layer selector slots when a higher-layer
     * selector is present. An absent lower-layer selector is written as an
     * empty slot and parses back as an empty selector, not as absent.
     * 
     * ```
     * @param onlyStandard Whether to only use IETF RFC 1278-standardized
     *  syntaxes for representing the network addresses.
     * @returns The RFC 1278 string.
     * @throws {Error} If there are no network addresses or an address is empty.
     * @public
     * @method
     */
    public toRfc1278String(onlyStandard: boolean = false): string {
        validateRfc1278NetworkAddresses(this.nAddresses);
        const components = selectorComponents(
            this.pSelector, this.sSelector, this.tSelector, selectorToRfc1278String,
        );
        const naddrs = this.nAddresses
            .map((naddr) => onlyStandard
                ? new X213NetworkAddress(naddr).toRfc1278String()
                : new X213NetworkAddress(naddr).toString())
            .join("_")
            ;
        components.push(naddrs);
        return components.join("/");
    }

    /**
     * @summary Converts the PresentationAddress to the most interoperable
     *  IETF RFC 1278 string representation.
     * @description
     * 
     * This converts the PresentationAddress to an IETF RFC 1278 string that is
     * most likely to be interoperable with other applications, such as:
     * 
     * ```text
     * '0102'H/'0304'H/'0506'H/NS+aa3106
     * ```
     * 
     * Only hexadecimal encoding is used for the selectors, and only the "NS+"
     * hexadecimal encoding is used for the network addresses.
     * As with {@link toRfc1278String}, absent lower-layer selectors are
     * represented as empty slots when a higher-layer selector is present.
     * 
     * If you need user-friendly display, use {@link toString}.
     * 
     * @returns The most interoperable IETF RFC 1278 string.
     * @throws {Error} If there are no network addresses or an address is empty.
     * @public
     * @method
     */
    public toMostInteroperableString(): string {
        validateRfc1278NetworkAddresses(this.nAddresses);
        const components = selectorComponents(
            this.pSelector,
            this.sSelector,
            this.tSelector,
            printOctetString,
        );
        const naddrs = this.nAddresses
            .map((naddr) => new X213NetworkAddress(naddr).toNSString())
            .join("_")
            ;
        components.push(naddrs);
        return components.join("/");
    }

    /**
     * @summary Converts the PresentationAddress to the IETF RFC 1278 string representation.
     * @description
     * 
     * This function is not ideal for interoperability: it is intended for
     * friendly display for humans. For interoperability, use
     * {@link toMostInteroperableString}.
     * 
     * @returns The IETF RFC 1278 string.
     * @throws {Error} If there are no network addresses or an address is empty.
     * @public
     * @method
     */
    public toString(): string {
        return this.toRfc1278String(false);
    }

    /**
     * @summary Converts a JSON Encoding Rules (JER) encoding to a PresentationAddress.
     * @description
     * 
     * This converts a JSON Encoding Rules (JER) encoding to a PresentationAddress.
     * Octets must be encoded as complete hexadecimal pairs or canonical padded
     * base64. The `nAddresses` array must contain at least one element.
     * 
     * @param json The JSON Encoding Rules (JER) encoding.
     * @param encoding The encoding to use for the selectors and network addresses.
     * @returns The PresentationAddress.
     * @throws {TypeError} If the JSON structure or a field type is invalid.
     * @throws {SyntaxError} If an octet string is not correctly encoded.
     * @public
     * @method
     */
    public static fromJER(json: PresentationAddressStrings, encoding: "base64" | "hex"): PresentationAddress {
        if (typeof json !== "object" || json === null || Array.isArray(json)) {
            throw new TypeError("PresentationAddress JSON must be an object");
        }
        if (encoding !== "hex" && encoding !== "base64") {
            throw new TypeError("Unsupported octet string encoding");
        }
        if (!Array.isArray(json.nAddresses) || json.nAddresses.length === 0) {
            throw new TypeError("nAddresses must be a non-empty array");
        }
        return new PresentationAddress(
            (json.pSelector !== undefined)
                ? decodeJEROctets(json.pSelector, encoding, "pSelector")
                : undefined,
            (json.sSelector !== undefined)
                ? decodeJEROctets(json.sSelector, encoding, "sSelector")
                : undefined,
            (json.tSelector !== undefined)
                ? decodeJEROctets(json.tSelector, encoding, "tSelector")
                : undefined,
            Array.from(json.nAddresses, (address, i) => decodeJEROctets(address, encoding, `nAddresses[${i}]`)),
        );
    }

    /**
     * @summary Converts a JSON Encoding Rules (JER) encoding to a PresentationAddress.
     * @description
     * 
     * This converts a JSON Encoding Rules (JER) encoding to a PresentationAddress,
     * assuming the use of base64 encoding for the selectors and network addresses.
     * 
     * @param json The JSON Encoding Rules (JER) encoding.
     * @returns The PresentationAddress.
     * @throws {TypeError} If the JSON structure or a field type is invalid.
     * @throws {SyntaxError} If an octet string is not canonical base64.
     * @public
     * @method
     */
    public static fromBase64JER(json: PresentationAddressStrings): PresentationAddress {
        return PresentationAddress.fromJER(json, "base64");
    }

    /**
     * @summary Converts a JSON Encoding Rules (JER) encoding to a PresentationAddress.
     * @description
     * 
     * This converts a JSON Encoding Rules (JER) encoding to a PresentationAddress,
     * assuming the use of hexadecimal encoding for the selectors and network addresses.
     * 
     * @param json The JSON Encoding Rules (JER) encoding.
     * @returns The PresentationAddress.
     * @throws {TypeError} If the JSON structure or a field type is invalid.
     * @throws {SyntaxError} If an octet string is not complete hexadecimal pairs.
     * @public
     * @method
     */
    public static fromHexadecimalJER(json: PresentationAddressStrings): PresentationAddress {
        return PresentationAddress.fromJER(json, "hex");
    }

    /**
     * @summary Splits an IETF RFC 1278 string into its components.
     * @description
     * 
     * This splits an IETF RFC 1278 string into its components without any
     * further decoding or interpretation.
     * 
     * @param s The IETF RFC 1278 string.
     * @returns The components.
     * @public
     * @method
     */
    public static splitRfc1278String(s: string): PresentationAddressStrings {
        const parts = s.split("/");
        const selectors: string[] = [];
        let naddrs_start: number = 0;
        while (
            (parts.length > 1)
            && (selectors.length < 3)
            && (
                // Selectors can be empty or...
                !parts[0]![0]
                // ...start with these characters.
                || ["'", '"', "#"].includes(parts[0]![0])
                // An unrecognized token before a slash is an invalid selector,
                // but it could be a network address or macro. This is a
                // heuristic: most network addresses have one of these characters.
                || (!parts[0]!.includes("+") && !parts[0]!.includes("="))
            )
        ) {
            const part = parts.shift()!;
            naddrs_start += (part.length + 1);
            selectors.push(part);
        }
        const tstr = selectors.pop();
        const sstr = selectors.pop();
        const pstr = selectors.pop();
        const naddrs_part = s.slice(naddrs_start);
        const naddrs = naddrs_part.split("_");
        return {
            pSelector: pstr,
            sSelector: sstr,
            tSelector: tstr,
            nAddresses: naddrs,
        };
    }

    /**
     * @summary Converts an IETF RFC 1278 string to a PresentationAddress.
     * @description
     * 
     * This converts an IETF RFC 1278 string to a PresentationAddress.
     * 
     * @param s The IETF RFC 1278 string.
     * @returns The PresentationAddress.
     * @public
     * @method
     */
    public static fromRfc1278String(s: string): PresentationAddress | `naddr_${RFC1278ParseError}` | "malformed" {
        const strings = PresentationAddress.splitRfc1278String(s);
        const pSelector = (typeof strings.pSelector === "string")
            ? selectorFromRfc1278String(strings.pSelector)
            : undefined
            ;
        if (typeof pSelector === "string") {
            return pSelector;
        }
        const sSelector = (typeof strings.sSelector === "string")
            ? selectorFromRfc1278String(strings.sSelector)
            : undefined
            ;
        if (typeof sSelector === "string") {
            return sSelector;
        }
        const tSelector = (typeof strings.tSelector === "string")
            ? selectorFromRfc1278String(strings.tSelector)
            : undefined
            ;
        if (typeof tSelector === "string") {
            return tSelector;
        }
        const naddrs_or_errors = strings
            .nAddresses
            .map((naddr) => X213NetworkAddress.fromString(naddr))
            ;
        const naddr_err = naddrs_or_errors
            .find((naddr) => (typeof naddr === "string"));
        if (naddr_err) {
            return `naddr_${naddr_err}`;
        }
        const naddrs = naddrs_or_errors as X213NetworkAddress[];
        return new PresentationAddress(
            pSelector,
            sSelector,
            tSelector,
            naddrs.map(naddr => naddr.getOctets()),
        );
    }

    /**
     * @summary Converts an IETF RFC 1278 string to a PresentationAddress.
     * @description
     * 
     * This converts an IETF RFC 1278 string to a PresentationAddress.
     * 
     * @param s The IETF RFC 1278 string.
     * @returns The PresentationAddress.
     * @public
     * @method
     */
    public static fromString(s: string): PresentationAddress | `naddr_${RFC1278ParseError}` | "malformed" {
        return PresentationAddress.fromRfc1278String(s);
    }

    /**
     * @summary Returns `true` if `self` has the same selectors and a subset of
     *  N-addresses of `other`
     * @description
     * 
     * This returns `true` if `self` has the same selectors and a subset of
     * N-addresses of `other`. In this context `subset` means an improper
     * subset: two identical presentation addresses will also return `true`.
     * 
     * Ordering and duplicate N-addresses do not matter. An empty
     * N-address list is invalid and never matches.
     *
     * In the naming of this function, the term "naively" is used to mean that
     * N-addresses are compared naively: byte-for-byte. This isn't totally
     * accurate, since the same underlying network address could be represented
     * in multiple ways in some cases.
     * 
     * @param other The other PresentationAddress.
     * @returns `true` if `self` has the same selectors and a subset of
     *  N-addresses of `other`; `false` otherwise.
     * @public
     * @method
     */
    public isNaivelySubsetOf(other: PresentationAddress): boolean {
        if (!compareSelectors(this.pSelector, other.pSelector)) {
            return false;
        }
        if (!compareSelectors(this.sSelector, other.sSelector)) {
            return false;
        }
        if (!compareSelectors(this.tSelector, other.tSelector)) {
            return false;
        }
        if (this.nAddresses.length === 0) {
            return false;
        }
        if (other.nAddresses.length === 0) {
            return false;
        }
        if (this.nAddresses.length === 1) {
            return other.nAddresses.some((naddr) => !Buffer.compare(
                naddr,
                this.nAddresses[0]!,
            ));
        }
        const othern = new Set(
            other
                .nAddresses
                .map(naddr => octetsToBuffer(naddr).toString("latin1"))
        );
        for (const naddr of this.nAddresses) {
            if (!othern.has(octetsToBuffer(naddr).toString("latin1"))) {
                return false;
            }
        }
        return true;
    }

    /**
     * @summary Returns `true` if `self` has the same selectors and the same
     *  N-addresses of `other`
     * @description
     * 
     * This returns `true` if `self` has the same selectors and the same
     * N-addresses of `other`.
     * 
     * Ordering and duplicate N-addresses do not matter. An empty
     * N-address list is invalid and never matches.
     * 
     * In the naming of this function, the term "naively" is used to mean that
     * N-addresses are compared naively: byte-for-byte. This isn't totally
     * accurate, since the same underlying network address could be represented
     * in multiple ways in some cases.
     * 
     * @param other The other PresentationAddress.
     * @returns `true` if `self` has the same selectors and the same N-addresses of `other`; `false` otherwise.
     * @public
     * @method
     */
    public isNaivelyExactly(other: PresentationAddress): boolean {
        if (!compareSelectors(this.pSelector, other.pSelector)) {
            return false;
        }
        if (!compareSelectors(this.sSelector, other.sSelector)) {
            return false;
        }
        if (!compareSelectors(this.tSelector, other.tSelector)) {
            return false;
        }
        if (this.nAddresses.length === 0 || other.nAddresses.length === 0) {
            return false;
        }
        if (this.nAddresses.length === 1 && other.nAddresses.length === 1) {
            return !Buffer.compare(
                other.nAddresses[0]!,
                this.nAddresses[0]!,
            );
        }
        const selfn = new Set(
            this.nAddresses.map(naddr => octetsToBuffer(naddr).toString("latin1"))
        );
        const othern = new Set(
            other.nAddresses.map(naddr => octetsToBuffer(naddr).toString("latin1"))
        );
        if (selfn.size !== othern.size) {
            return false;
        }
        for (const naddr of selfn.values()) {
            if (!othern.delete(naddr)) {
                return false;
            }
        }
        return true;
    }

    /**
     * @summary Encodes the PresentationAddress into bytes using the distinguished encoding rules (DER).
     * @returns Bytes of the encoded PresentationAddress.
     * @public
     * @method
     */
    public toX690Bytes(): Uint8Array {
        return _encode_PresentationAddress(this).toBytes();
    }

    /**
     * @summary Decodes a PresentationAddress from bytes using the basic encoding rules (BER).
     * @param bytes Bytes of the encoded PresentationAddress.
     * @param zeroCopy Borrow the input instead of taking a snapshot. Only opt
     * in if the bytes will stay immutable for the lifetime of the result,
     * including its unrecognized extensions.
     * @returns The decoded PresentationAddress.
     * @public
     * @method
     */
    public static fromX690Bytes(bytes: Uint8Array, zeroCopy: boolean = false): PresentationAddress {
        const el = new BERElement();
        if (el.fromBytes(bytes, zeroCopy) !== bytes.length) {
            throw new Error("Malformed PresentationAddress");
        }
        return _decode_PresentationAddress(el);
    }
}

/**
* @summary The Leading Root Component Types of PresentationAddress
* @description
*
* This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
*
* @constant
*/
export const _root_component_type_list_1_spec_for_PresentationAddress: $.ComponentSpec[] =
    [
        new $.ComponentSpec(
            "pSelector",
            true,
            $.hasTag(_TagClass.context, 0)
        ),
        new $.ComponentSpec(
            "sSelector",
            true,
            $.hasTag(_TagClass.context, 1)
        ),
        new $.ComponentSpec(
            "tSelector",
            true,
            $.hasTag(_TagClass.context, 2)
        ),
        new $.ComponentSpec(
            "nAddresses",
            false,
            $.hasTag(_TagClass.context, 3)
        ),
    ];

/**
* @summary The Trailing Root Component Types of PresentationAddress
* @description
*
* This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
*
* @constant
*/
export const _root_component_type_list_2_spec_for_PresentationAddress: $.ComponentSpec[] =
    [];

/**
* @summary The Extension Addition Component Types of PresentationAddress
* @description
*
* This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
*
* @constant
*/
export const _extension_additions_list_spec_for_PresentationAddress: $.ComponentSpec[] =
    [];


/**
* @summary Decodes an ASN.1 element into a(n) PresentationAddress
* @function
* @param {_Element} el The element being decoded.
* @returns {PresentationAddress} The decoded data structure.
*/
export function _decode_PresentationAddress(el: _Element): PresentationAddress {
    let pSelector: OPTIONAL<OCTET_STRING>;
    let sSelector: OPTIONAL<OCTET_STRING>;
    let tSelector: OPTIONAL<OCTET_STRING>;
    let nAddresses!: OCTET_STRING[];
    let _unrecognizedExtensionsList: _Element[] = [];
    const callbacks: $.DecodingMap = {
        pSelector: (_el: _Element): void => {
            pSelector = $._decode_explicit<OCTET_STRING>(
                () => $._decodeOctetString
            )(_el);
        },
        sSelector: (_el: _Element): void => {
            sSelector = $._decode_explicit<OCTET_STRING>(
                () => $._decodeOctetString
            )(_el);
        },
        tSelector: (_el: _Element): void => {
            tSelector = $._decode_explicit<OCTET_STRING>(
                () => $._decodeOctetString
            )(_el);
        },
        nAddresses: (_el: _Element): void => {
            nAddresses = $._decode_explicit<OCTET_STRING[]>(() =>
                $._decodeSetOf<OCTET_STRING>(() => $._decodeOctetString)
            )(_el);
        },
    };
    $._parse_sequence(
        el,
        callbacks,
        _root_component_type_list_1_spec_for_PresentationAddress,
        _extension_additions_list_spec_for_PresentationAddress,
        _root_component_type_list_2_spec_for_PresentationAddress,
        (ext: _Element): void => {
            _unrecognizedExtensionsList.push(ext);
        }
    );
    return new PresentationAddress(
        pSelector,
        sSelector,
        tSelector,
        nAddresses,
        _unrecognizedExtensionsList
    );
}

/**
* @summary Encodes a(n) PresentationAddress into an ASN.1 Element.
* @description
*
* Unknown extensions must already be canonical DER elements when DER is requested.
* @function
* @param value The element being encoded.
* @param elGetter A function that can be used to get new ASN.1 elements; defaults to BER.
* @returns {_Element} The PresentationAddress, encoded as an ASN.1 Element.
*/
export function _encode_PresentationAddress(
    value: PresentationAddress,
    elGetter: $.ASN1Encoder<any> = $.BER,
): _Element {
    const outer = elGetter(value, elGetter);
    const components: _Element[] = [];
    if (value.pSelector) {
        const c = $._encode_explicit(
            _TagClass.context,
            0,
            () => $._encodeOctetString,
            elGetter
        )(value.pSelector, elGetter);
        components.push(c);
    }
    if (value.sSelector) {
        const c = $._encode_explicit(
            _TagClass.context,
            1,
            () => $._encodeOctetString,
            elGetter
        )(value.sSelector, elGetter);
        components.push(c);
    }
    if (value.tSelector) {
        const c = $._encode_explicit(
            _TagClass.context,
            2,
            () => $._encodeOctetString,
            elGetter
        )(value.tSelector, elGetter);
        components.push(c);
    }
    components.push($._encode_explicit(
        _TagClass.context,
        3,
        () =>
            $._encodeSetOf<OCTET_STRING>(
                () => $._encodeOctetString,
                $.DER
            ),
        elGetter
    )(value.nAddresses, elGetter));
    for (const extension of value._unrecognizedExtensionsList ?? []) {
        components.push(extension);
    }
    outer.tagClass = _TagClass.universal;
    outer.tagNumber = _UniversalType.sequence;
    outer.sequence = components;
    return outer;
}
