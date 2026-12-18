import {
    BERElement,
    External,
    ObjectIdentifier,
    type ASN1Element,
} from "@wildboar/asn1";
import {
    nameFromJSON,
    nameToJER,
    nameToJSON,
    type NameJER,
    type NameJSON,
} from "@wildboar/dn";
import {
    ORAddress,
    type ORAddressJSON,
} from "@wildboar/or-address";
import {
    EDIPartyName,
    type EDIPartyNameJSON,
} from "./EDIPartyName.ta.mjs";
import { _decode_GeneralName, type GeneralName } from "./GeneralName.ta.mjs";
import { bytesToHex, hexToBytes } from "./hex.mjs";
import { requireIA5String } from "./ia5.mjs";
import { requireOtherName } from "./otherNameValidation.mjs";
import { otherNameToJER } from "./otherNameToJER.mjs";
import { unboundedDirectoryStringFromJSON, unboundedDirectoryStringToJSON, type UnboundedDirectoryString, type UnboundedDirectoryStringJSON } from "./UnboundedDirectoryString.ta.mjs";
import { parseWithSyntaxError } from "./parseWithSyntaxError.mjs";
import { decodeMTAName, encodeMTAName, MTA_NAME_OID, type MTANameJER } from "./mtaName.mjs";
import { decodeJEROctets, encodeJEROctets, jerOctetEncoding, type GeneralNameJEROptions, type JEROctetEncoding } from "./jerOctets.mjs";
import { otherNameFromJER } from "./otherNameFromJER.mjs";

/**
 * @summary Reversible JSON for a `GeneralName`
 * @description
 *
 * One key, the CHOICE alternative. `generalNameFromJSON` reverses valid
 * values, with one exception noted on `x400Address`.
 */
export type GeneralNameJSON =
    | { otherName: { "type-id": string; value: string | MTANameJER } }
    | { rfc822Name: string }
    | { dNSName: string }
    | { x400Address: ORAddressJSON }
    | { directoryName: NameJSON }
    | { ediPartyName: EDIPartyNameJSON }
    | { uniformResourceIdentifier: string }
    | { iPAddress: string }
    | { registeredID: string }
    | { _unrecognized: string };

/**
 * @summary JSON Encoding Rules form of a `GeneralName`
 * @description
 *
 * Known `otherName` values use their ASN.1 schemas. Unsupported open types
 * are represented diagnostically as `{ "_diagnosticBER": "#hex" }`, not as
 * JER. Directory names delegate to `nameToJER`, whose open values may also be
 * diagnostic; X.400 values delegate to `ORAddress.toJSON()` and remain
 * diagnostic. Diagnostic alternatives are not reversible.
 */
export type GeneralNameJER =
    | { otherName: { "type-id": string; value: unknown } }
    | { rfc822Name: string }
    | { dNSName: string }
    | { x400Address: ORAddressJSON }
    | { directoryName: NameJER }
    | { ediPartyName: EDIPartyNameJSON }
    | { uniformResourceIdentifier: string }
    | { iPAddress: string }
    | { registeredID: string }
    | { _unrecognized: string };

/**
 * @summary Convert a `GeneralName` to reversible JSON
 * @description
 *
 * `otherName` keeps the type-id and `#` plus the hexadecimal BER encoding of
 * the value element, except mta-name, which uses structured JSON and may be
 * re-encoded differently. `iPAddress` is lowercase hex of the raw octets.
 * `x400Address` is `ORAddress.toJSON()`. `directoryName` is
 * {@link nameToJSON}. An unrecognized alternative is `{ "_unrecognized":
 * "#hex" }`; an identifier cannot start with `_`, so this cannot collide
 * with a real alternative.
 * IA5 alternatives are preserved verbatim, including invalid characters, for
 * diagnostics. Such values cannot be read back by {@link generalNameFromJSON}.
 * A raw element with a known GeneralName tag is decoded as that known
 * alternative when read back.
 *
 * @param gn The general name
 * @returns A single-key object
 * @throws {ASN1ConstructionError} If an `otherName` is not an INSTANCE OF value.
 * @function
 */
export function generalNameToJSON(gn: GeneralName): GeneralNameJSON {
    if ("otherName" in gn) {
        const otherName = requireOtherName(gn.otherName);
        if (otherName.directReference.toString() === MTA_NAME_OID) {
            const decoded = decodeMTAName(otherName.encoding);
            if (decoded) {
                return { otherName: { "type-id": MTA_NAME_OID, value: decoded } };
            }
        }
        return {
            otherName: {
                "type-id": otherName.directReference.toString(),
                value: `#${bytesToHex(otherName.encoding.toBytes())}`,
            },
        };
    }
    if ("rfc822Name" in gn) {
        return { rfc822Name: gn.rfc822Name };
    }
    if ("dNSName" in gn) {
        return { dNSName: gn.dNSName };
    }
    if ("x400Address" in gn) {
        return { x400Address: gn.x400Address.toJSON() };
    }
    if ("directoryName" in gn) {
        return { directoryName: nameToJSON(gn.directoryName) };
    }
    if ("ediPartyName" in gn) {
        return { ediPartyName: gn.ediPartyName.toJSON() };
    }
    if ("uniformResourceIdentifier" in gn) {
        return { uniformResourceIdentifier: gn.uniformResourceIdentifier };
    }
    if ("iPAddress" in gn) {
        return { iPAddress: bytesToHex(gn.iPAddress) };
    }
    if ("registeredID" in gn) {
        return { registeredID: gn.registeredID.toString() };
    }
    return { _unrecognized: `#${bytesToHex((gn as ASN1Element).toBytes())}` };
}

/**
 * @summary Convert a `GeneralName` to JER
 * @description
 *
 * Recognized `otherName` types are encoded using their schemas. Unknown or
 * unrecognized open-value shapes use an explicit `_diagnosticBER` representation
 * rather than claiming to be JER. A SIM with unknown algorithm parameters is
 * likewise diagnostic. `directoryName` uses {@link nameToJER}; X.400 uses
 * `ORAddress.toJSON()` and is diagnostic, not guaranteed JER. Unknown EDI
 * extensions are omitted.
 *
 * @param gn The general name
 * @param options Octet encoding, hexadecimal by default. Base64 represents
 * a BASE64 encoding instruction; it is not default JER for these schemas.
 * @returns A single-key object
 * @throws {ASN1ConstructionError} If an `otherName` is not an INSTANCE OF value.
 * @function
 */
export function generalNameToJER(gn: GeneralName, options?: GeneralNameJEROptions): GeneralNameJER {
    const encoding = jerOctetEncoding(options);
    if ("otherName" in gn) {
        const otherName = requireOtherName(gn.otherName);
        return {
            otherName: {
                "type-id": otherName.directReference.toString(),
                value: otherNameToJER(otherName.directReference, otherName.encoding, encoding),
            },
        };
    }
    if ("directoryName" in gn) {
        return { directoryName: nameToJER(gn.directoryName) };
    }
    if ("ediPartyName" in gn) {
        const edi: EDIPartyNameJSON = {
            partyName: directoryStringToJER(gn.ediPartyName.partyName, encoding),
        };
        if (gn.ediPartyName.nameAssigner !== undefined) {
            edi.nameAssigner = directoryStringToJER(gn.ediPartyName.nameAssigner, encoding);
        }
        return { ediPartyName: edi };
    }
    if ("iPAddress" in gn) {
        return { iPAddress: encodeJEROctets(gn.iPAddress, encoding) };
    }
    return generalNameToJSON(gn);
}

function directoryStringToJER(value: UnboundedDirectoryString, encoding: JEROctetEncoding): EDIPartyNameJSON["partyName"] {
    return "teletexString" in value
        ? { teletexString: encodeJEROctets(value.teletexString, encoding) }
        : unboundedDirectoryStringToJSON(value);
}

/**
 * Parse supported GeneralName JER forms. The octet encoding must match the
 * producer's option; it cannot be detected reliably from the string. Base64
 * must use the standard alphabet and canonical padding.
 * Diagnostic directoryName, x400Address and unrecognized values are unsupported.
 *
 * @param json JER value
 * @param options Octet encoding used by the producer
 * @throws {SyntaxError} If the value is invalid or unsupported.
 */
export function generalNameFromJER(json: GeneralNameJER, options?: GeneralNameJEROptions): GeneralName {
    const encoding = jerOctetEncoding(options);
    if (!json || typeof json !== "object" || Array.isArray(json) || Object.keys(json).length !== 1) {
        throw new SyntaxError("GeneralName JER must contain one alternative");
    }
    if ("otherName" in json && Object.hasOwn(json, "otherName")) {
        return { otherName: parseWithSyntaxError("invalid otherName JER", () => otherNameFromJER(json.otherName, encoding)) };
    }
    if ("iPAddress" in json && Object.hasOwn(json, "iPAddress")) {
        return { iPAddress: decodeJEROctets(json.iPAddress, encoding) };
    }
    if ("ediPartyName" in json && Object.hasOwn(json, "ediPartyName")) {
        const edi = json.ediPartyName;
        if (!edi || typeof edi !== "object" || Array.isArray(edi) || !Object.hasOwn(edi, "partyName")
            || Object.keys(edi).some((key) => key !== "partyName" && key !== "nameAssigner")) {
            throw new SyntaxError("invalid ediPartyName JER");
        }
        return { ediPartyName: new EDIPartyName(
            Object.hasOwn(edi, "nameAssigner") ? directoryStringFromJER(edi.nameAssigner, encoding) : undefined,
            directoryStringFromJER(edi.partyName, encoding),
        ) };
    }
    if ("directoryName" in json || "x400Address" in json || "_unrecognized" in json) {
        throw new SyntaxError("unsupported diagnostic GeneralName JER alternative");
    }
    return generalNameFromJSON(json as GeneralNameJSON);
}

function directoryStringFromJER(value: unknown, encoding: JEROctetEncoding): UnboundedDirectoryString {
    if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).length !== 1) {
        throw new SyntaxError("invalid directory string JER");
    }
    if (Object.hasOwn(value, "teletexString")) {
        const bytes = decodeJEROctets((value as { teletexString: unknown }).teletexString, encoding);
        if (bytes.length === 0) throw new SyntaxError("empty directory string");
        return { teletexString: bytes };
    }
    return unboundedDirectoryStringFromJSON(value as UnboundedDirectoryStringJSON);
}

/**
 * @summary Convert {@link generalNameToJSON} output back into a `GeneralName`
 * @description
 *
 * `x400Address` uses `ORAddress.fromJSON`. This works only when
 * `extension-attributes` is absent or empty: `ORAddress.toJSON()` writes each
 * extension value with the element's lossy `toJSON()`, so those values cannot
 * be rebuilt.
 * An `_unrecognized` element with a known tag is decoded into its recognized
 * alternative; malformed known values are rejected. Expected non-SyntaxError
 * parsing failures are wrapped in a `SyntaxError` with the original as `cause`.
 *
 * @param json A single-key object from {@link generalNameToJSON}
 * @returns The general name
 * @throws {SyntaxError} If `json` is malformed, or an X.400 address has extension attributes
 * @function
 */
export function generalNameFromJSON(json: GeneralNameJSON): GeneralName {
    if ((typeof json !== "object") || (json === null) || Array.isArray(json)
        || Object.keys(json).length !== 1) {
        throw new SyntaxError("GeneralName JSON must be an object");
    }
    if ("otherName" in json && Object.hasOwn(json, "otherName")) {
        return { otherName: parseWithSyntaxError("invalid otherName JSON", () => otherNameFromJSON(json.otherName)) };
    }
    if ("rfc822Name" in json && Object.hasOwn(json, "rfc822Name")) {
        return { rfc822Name: requireIA5String(requireString(json.rfc822Name, "rfc822Name"), "rfc822Name") };
    }
    if ("dNSName" in json && Object.hasOwn(json, "dNSName")) {
        return { dNSName: requireIA5String(requireString(json.dNSName, "dNSName"), "dNSName") };
    }
    if ("x400Address" in json && Object.hasOwn(json, "x400Address")) {
        return { x400Address: parseWithSyntaxError("invalid x400Address JSON", () => ORAddress.fromJSON(json.x400Address)) };
    }
    if ("directoryName" in json && Object.hasOwn(json, "directoryName")) {
        if (!json.directoryName || typeof json.directoryName !== "object"
            || Array.isArray(json.directoryName) || Object.keys(json.directoryName).length !== 1
            || !Object.hasOwn(json.directoryName, "rdnSequence")) {
            throw new SyntaxError("directoryName JSON must contain one rdnSequence");
        }
        return { directoryName: parseWithSyntaxError("invalid directoryName JSON", () => nameFromJSON(json.directoryName)) };
    }
    if ("ediPartyName" in json && Object.hasOwn(json, "ediPartyName")) {
        return { ediPartyName: parseWithSyntaxError("invalid ediPartyName JSON", () => EDIPartyName.fromJSON(json.ediPartyName)) };
    }
    if ("uniformResourceIdentifier" in json && Object.hasOwn(json, "uniformResourceIdentifier")) {
        return {
            uniformResourceIdentifier: requireIA5String(
                requireString(json.uniformResourceIdentifier, "uniformResourceIdentifier"),
                "uniformResourceIdentifier",
            ),
        };
    }
    if ("iPAddress" in json && Object.hasOwn(json, "iPAddress")) {
        return { iPAddress: hexToBytes(requireString(json.iPAddress, "iPAddress")) };
    }
    if ("registeredID" in json && Object.hasOwn(json, "registeredID")) {
        return { registeredID: parseWithSyntaxError(
            "invalid registeredID JSON",
            () => ObjectIdentifier.fromStringWithBigArcs(requireString(json.registeredID, "registeredID")),
        ) };
    }
    if ("_unrecognized" in json && Object.hasOwn(json, "_unrecognized")) {
        return parseWithSyntaxError("invalid encoded GeneralName JSON", () => {
            const el = elementFromHex(requireString(json._unrecognized, "_unrecognized"));
            return _decode_GeneralName(el);
        });
    }
    throw new SyntaxError("GeneralName JSON must contain one alternative");
}

function requireString(value: unknown, alternative: string): string {
    if (typeof value !== "string") {
        throw new SyntaxError(`${alternative} JSON must be a string`);
    }
    return value;
}

function elementFromHex(hex: string): ASN1Element {
    if (!hex.startsWith("#")) {
        throw new SyntaxError("encoded element JSON must start with #");
    }
    const bytes = hexToBytes(hex.slice(1));
    const el: BERElement = new BERElement();
    if (el.fromBytes(bytes, true) !== bytes.length) {
        throw new SyntaxError("encoded element JSON must contain exactly one ASN.1 element");
    }
    return el;
}

function otherNameFromJSON(json: { "type-id": string; value: string | MTANameJER }): External {
    if (
        (typeof json !== "object")
        || (json === null)
        || typeof json["type-id"] !== "string"
        || json["type-id"].length === 0
        || Object.keys(json).length !== 2
        || !Object.hasOwn(json, "type-id")
        || !Object.hasOwn(json, "value")
    ) {
        throw new SyntaxError("otherName JSON must have a type-id and a #hex value");
    }
    if (json["type-id"] === MTA_NAME_OID && typeof json.value !== "string") {
        return new External(ObjectIdentifier.fromStringWithBigArcs(json["type-id"]), undefined, undefined, encodeMTAName(json.value));
    }
    if (typeof json.value !== "string" || !json.value.startsWith("#")) {
        throw new SyntaxError("encoded element JSON must start with #");
    }
    const bytes = hexToBytes(json.value.slice(1));
    const value = new BERElement();
    if (value.fromBytes(bytes, true) !== bytes.length) {
        throw new SyntaxError("otherName value must contain exactly one ASN.1 element");
    }
    return new External(
        ObjectIdentifier.fromStringWithBigArcs(json["type-id"]),
        undefined,
        undefined,
        value,
    );
}

export default generalNameToJSON;
