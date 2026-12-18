import {
    ASN1Construction,
    ASN1Error,
    ASN1TagClass,
    ASN1UniversalType,
    External,
    ObjectIdentifier,
    type ASN1Element,
    type OBJECT_IDENTIFIER,
} from "@wildboar/asn1";
import {
    BER,
    _decodeSequence,
    _encodeIA5String,
    _encodeObjectIdentifier,
    _encodeOctetString,
    _encodeSequence,
    _encodeUTF8String,
} from "@wildboar/asn1/functional";
import { bytesToHex, hexToBytes } from "./hex.mjs";
import { isValidOtherName } from "./otherNameValidation.mjs";

/**
 * @summary Print the value of an `otherName` (`INSTANCE OF OTHER-NAME`)
 * @description
 *
 * Recognizes the `otherName` forms that show up in certificates: a Microsoft
 * UPN, and the forms in RFC 4043, RFC 4683, and RFC 4985. Anything else is
 * the type-id and a bounded hexadecimal preview of the value. Text containing
 * controls, quotes or backslashes is rendered as a JSON-quoted string. The
 * result does not include the `otherName:` prefix; {@link generalNameToString}
 * adds that.
 *
 * The SIM `hashAlg` is an `AlgorithmIdentifier`. Only the algorithm OID is
 * printed, and only when the parameters are absent or `NULL`, so this does
 * not depend on a PKI package to decode it.
 *
 * @internal
 */

const ID_UPN: OBJECT_IDENTIFIER = ObjectIdentifier.fromString("1.3.6.1.4.1.311.20.2.3");
const ID_PERMANENT_ID: OBJECT_IDENTIFIER = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.3");
const ID_HW_MODULE_NAME: OBJECT_IDENTIFIER = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.4");
const ID_XMPP_ADDR: OBJECT_IDENTIFIER = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.5");
const ID_SIM: OBJECT_IDENTIFIER = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.6");
const ID_SRV_NAME: OBJECT_IDENTIFIER = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.7");
const ID_NAI_REALM: OBJECT_IDENTIFIER = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.8");
const ID_SMTP_UTF8: OBJECT_IDENTIFIER = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.9");
const ID_ACP_NODE_NAME: OBJECT_IDENTIFIER = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.10");
const ID_BUNDLE_EID: OBJECT_IDENTIFIER = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.11");
const ID_MAC_ADDRESS: OBJECT_IDENTIFIER = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.12");

function unknownOrBad(typeId: OBJECT_IDENTIFIER, encoding: ASN1Element): string {
    try {
        const oid = typeId.toString();
        const bytes = encoding.toBytes();
        return `${oid.length > 128 ? `${oid.slice(0, 128)}...` : oid}:0x${bytesToHex(bytes.subarray(0, 64))}${bytes.length > 64 ? "..." : ""}`;
    } catch {
        return "[Cannot display malformed OTHER-NAME]";
    }
}

function hasTag(el: ASN1Element | undefined, tag: ASN1UniversalType): el is ASN1Element {
    return el !== undefined && el.tagClass === ASN1TagClass.universal && el.tagNumber === tag
        && (tag !== ASN1UniversalType.objectIdentifier || el.construction === ASN1Construction.primitive);
}

function readSequence(encoding: ASN1Element): ASN1Element[] | undefined {
    return hasTag(encoding, ASN1UniversalType.sequence)
        && encoding.construction === ASN1Construction.constructed ? _decodeSequence(encoding) : undefined;
}

function quoteText(value: string): string {
    // JSON.stringify escapes quotes, backslashes and C0 controls. Also escape
    // DEL/C1 controls (007F–009F), Unicode line/paragraph separators
    // (2028–2029), bidi embeddings/overrides (202A–202E), and bidi isolates
    // (2066–2069), which JSON.stringify otherwise leaves literal.
    return JSON.stringify(value).replace(/[\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g,
        (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`);
}

function displayText(value: string): string {
    // Quote when text contains a quote, backslash, C0 control, or any of the
    // DEL/C1, separator or bidi controls listed in quoteText. Ordinary text
    // stays unquoted for readability and compatibility.
    return /["\\\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/.test(value)
        ? quoteText(value) : value;
}

/**
 * @summary Read `AlgorithmIdentifier ::= SEQUENCE { algorithm OID, parameters ANY OPTIONAL }`
 * @description
 *
 * Returns the algorithm's dotted OID when `parameters` is absent or `NULL`.
 * Any other shape returns `undefined`, and the caller prints the name as
 * unknown.
 *
 * @internal
 */
function algorithmOid(el: ASN1Element): string | undefined {
    const components: ASN1Element[] | undefined = readSequence(el);
    const algorithm: ASN1Element | undefined = components?.[0];
    if (!components || components.length < 1 || components.length > 2
        || !hasTag(algorithm, ASN1UniversalType.objectIdentifier)) {
        return undefined;
    }
    const parameters: ASN1Element | undefined = components?.[1];
    if (parameters && (!hasTag(parameters, ASN1UniversalType.nill)
        || parameters.construction !== ASN1Construction.primitive
        || parameters.value.length !== 0)) {
        return undefined;
    }
    return algorithm.objectIdentifier.toString();
}

/**
 * @summary String form of an `otherName` value, without the `otherName:` prefix
 * @internal
 */
export function otherNameToString(otherName: External): string {
    if (!isValidOtherName(otherName)) {
        return "[Cannot display malformed OTHER-NAME]";
    }
    const typeId: OBJECT_IDENTIFIER = otherName.directReference;
    const encoding: ASN1Element = otherName.encoding;
    try {
        return formatOtherName(typeId, encoding);
    } catch (error) {
        if (error instanceof ASN1Error) return unknownOrBad(typeId, encoding);
        throw error;
    }
}

function formatOtherName(typeId: OBJECT_IDENTIFIER, encoding: ASN1Element): string {
    if (typeId.isEqualTo(ID_UPN)) {
        return hasTag(encoding, ASN1UniversalType.utf8String)
            ? `UPN:${displayText(encoding.utf8String)}` : unknownOrBad(typeId, encoding);
    }
    if (typeId.isEqualTo(ID_PERMANENT_ID)) {
        const components: ASN1Element[] | undefined = readSequence(encoding);
        if (!components || components.length > 2) return unknownOrBad(typeId, encoding);
        let i = 0;
        const fields: string[] = [];
        if (hasTag(components[i], ASN1UniversalType.utf8String)) {
            fields.push(`identifierValue:${quoteText(components[i++]!.utf8String)}`);
        }
        if (hasTag(components[i], ASN1UniversalType.objectIdentifier)) {
            fields.push(`assigner:${components[i++]!.objectIdentifier.toString()}`);
        }
        if (i !== components.length) return unknownOrBad(typeId, encoding);
        return fields.length ? `PermanentIdentifier:{ ${fields.join(", ")} }` : "PermanentIdentifier:{}";
    }
    if (typeId.isEqualTo(ID_HW_MODULE_NAME)) {
        const components: ASN1Element[] | undefined = readSequence(encoding);
        const hwType: ASN1Element | undefined = components?.[0];
        const serial: ASN1Element | undefined = components?.[1];
        if (!components || components.length !== 2
            || !hasTag(hwType, ASN1UniversalType.objectIdentifier)
            || !hasTag(serial, ASN1UniversalType.octetString)) {
            return unknownOrBad(typeId, encoding);
        }
        return `HardwareModuleName:{ hwType:${hwType.objectIdentifier.toString()}, hwSerialNum:${bytesToHex(serial.octetString)} }`;
    }
    if (typeId.isEqualTo(ID_XMPP_ADDR)) {
        return hasTag(encoding, ASN1UniversalType.utf8String)
            ? `XMPPAddr:${displayText(encoding.utf8String)}` : unknownOrBad(typeId, encoding);
    }
    if (typeId.isEqualTo(ID_SIM)) {
        const components: ASN1Element[] | undefined = readSequence(encoding);
        const hashAlg: ASN1Element | undefined = components?.[0];
        const authorityRandom: ASN1Element | undefined = components?.[1];
        const pepsi: ASN1Element | undefined = components?.[2];
        if (!components || components.length !== 3 || !hashAlg
            || !hasTag(authorityRandom, ASN1UniversalType.octetString)
            || !hasTag(pepsi, ASN1UniversalType.octetString)) {
            return unknownOrBad(typeId, encoding);
        }
        const algorithm: string | undefined = algorithmOid(hashAlg);
        if (!algorithm) {
            return unknownOrBad(typeId, encoding);
        }
        const s1: string = `{ algorithm:${algorithm} }`;
        const s2: string = bytesToHex(authorityRandom.octetString);
        const s3: string = bytesToHex(pepsi.octetString);
        return `SIM:{ hashAlg:${s1}, authorityRandom:${s2}, pEPSI:${s3} }`;
    }
    if (typeId.isEqualTo(ID_SRV_NAME)) {
        return hasTag(encoding, ASN1UniversalType.ia5String)
            ? `SRVName:${displayText(encoding.ia5String)}` : unknownOrBad(typeId, encoding);
    }
    if (typeId.isEqualTo(ID_NAI_REALM)) {
        return hasTag(encoding, ASN1UniversalType.utf8String)
            ? `NAIRealm:${displayText(encoding.utf8String)}` : unknownOrBad(typeId, encoding);
    }
    if (typeId.isEqualTo(ID_SMTP_UTF8)) {
        return hasTag(encoding, ASN1UniversalType.utf8String)
            ? `SmtpUTF8Mailbox:${displayText(encoding.utf8String)}` : unknownOrBad(typeId, encoding);
    }
    if (typeId.isEqualTo(ID_ACP_NODE_NAME)) {
        return hasTag(encoding, ASN1UniversalType.ia5String)
            ? `AcpNodeName:${displayText(encoding.ia5String)}` : unknownOrBad(typeId, encoding);
    }
    if (typeId.isEqualTo(ID_BUNDLE_EID)) {
        return hasTag(encoding, ASN1UniversalType.ia5String)
            ? `BundleEID:${displayText(encoding.ia5String)}` : unknownOrBad(typeId, encoding);
    }
    if (typeId.isEqualTo(ID_MAC_ADDRESS)) {
        return hasTag(encoding, ASN1UniversalType.octetString)
            ? `MACAddress:${bytesToHex(encoding.octetString).match(/../g)?.join(":") ?? ""}`
            : unknownOrBad(typeId, encoding);
    }
    return unknownOrBad(typeId, encoding);
}

/**
 * @summary Parse an `otherName` string produced by {@link otherNameToString}
 * @description
 *
 * The type name is matched without regard to case (`srvname`, `upn`). The
 * value is everything after the next colon; a JSON-quoted string is unescaped.
 * String forms are encoded as the
 * same ASN.1 string type the printer reads. `HardwareModuleName` reverses
 * `{ hwType:oid, hwSerialNum:hex }`. `PermanentIdentifier` and `SIM` are
 * not parsed.
 *
 * Does not include the `otherName:` prefix; {@link generalNameFromString}
 * strips that.
 *
 * @param text `type:value`
 * @returns An `EXTERNAL` whose `directReference` is the type-id
 * @throws {SyntaxError} If the type is unknown, unsupported, or the value is malformed
 * @throws {Error} If a `HardwareModuleName` `hwType` is not a valid object identifier
 * @internal
 */
export function otherNameFromString(text: string): External {
    const colon: number = text.indexOf(":");
    if (colon <= 0) {
        throw new SyntaxError("otherName string must be type:value");
    }
    const kind: string = text.slice(0, colon).toLowerCase();
    const rawValue: string = text.slice(colon + 1);
    let value: string = rawValue;
    if (rawValue.startsWith('"')) {
        try {
            const parsed: unknown = JSON.parse(rawValue);
            if (typeof parsed === "string") value = parsed;
        } catch {
            // Retain legacy unquoted input if it is not a JSON string.
        }
    }
    switch (kind) {
        case "upn":
            return utf8OtherName(ID_UPN, value);
        case "xmppaddr":
            return utf8OtherName(ID_XMPP_ADDR, value);
        case "srvname":
            return ia5OtherName(ID_SRV_NAME, kind, value);
        case "nairealm":
            return utf8OtherName(ID_NAI_REALM, value);
        case "smtputf8mailbox":
            return utf8OtherName(ID_SMTP_UTF8, value);
        case "acpnodename":
            return ia5OtherName(ID_ACP_NODE_NAME, kind, value);
        case "bundleeid":
            return ia5OtherName(ID_BUNDLE_EID, kind, value);
        case "macaddress": {
            const hex = value.includes(":") || value.includes("-")
                ? (/^(?:[0-9a-f]{2})(?:(:|-)[0-9a-f]{2})(?:\1[0-9a-f]{2})*$/i.test(value)
                    ? value.replace(/[:-]/g, "") : "")
                : value;
            if (!/^(?:[0-9a-f]{12}|[0-9a-f]{16}|[0-9a-f]{24}|[0-9a-f]{32})$/i.test(hex)) {
                throw new SyntaxError("invalid MACAddress");
            }
            return new External(ID_MAC_ADDRESS, undefined, undefined, _encodeOctetString(hexToBytes(hex), BER));
        }
        case "hardwaremodulename":
            return hardwareModuleNameFromString(value);
        case "permanentidentifier":
        case "sim":
            throw new SyntaxError(`${kind} cannot be parsed from a string`);
        default:
            throw new SyntaxError(`unknown otherName type: ${kind}`);
    }
}

function utf8OtherName(typeId: OBJECT_IDENTIFIER, value: string): External {
    return new External(
        typeId,
        undefined,
        undefined,
        _encodeUTF8String(value, BER),
    );
}

function ia5OtherName(typeId: OBJECT_IDENTIFIER, kind: string, value: string): External {
    for (let i: number = 0; i < value.length; i++) {
        if (value.charCodeAt(i) > 0x7F) {
            throw new SyntaxError(`${kind} must be an IA5String`);
        }
    }
    return new External(
        typeId,
        undefined,
        undefined,
        _encodeIA5String(value, BER),
    );
}

/**
 * Reverse `HardwareModuleName:{ hwType:oid, hwSerialNum:hex }`.
 * Field names are matched without regard to case or surrounding spaces.
 */
function hardwareModuleNameFromString(value: string): External {
    const compact: string = value.replace(/\s/g, "").toLowerCase();
    const match: RegExpExecArray | null = /^\{hwtype:([0-9]+(?:\.[0-9]+)+),hwserialnum:([0-9a-f]*)\}$/.exec(compact);
    const hwType: string | undefined = match?.[1];
    const serialHex: string | undefined = match?.[2];
    if (hwType === undefined || serialHex === undefined) {
        throw new SyntaxError("invalid HardwareModuleName string");
    }
    return new External(
        ID_HW_MODULE_NAME,
        undefined,
        undefined,
        _encodeSequence([
            _encodeObjectIdentifier(ObjectIdentifier.fromStringWithBigArcs(hwType), BER),
            _encodeOctetString(hexToBytes(serialHex), BER),
        ], BER),
    );
}

export default otherNameToString;
