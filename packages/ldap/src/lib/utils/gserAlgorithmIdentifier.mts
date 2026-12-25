import {
    ASN1Construction,
    ASN1Element,
    ASN1TagClass,
    ASN1UniversalType,
    BERElement,
} from "@wildboar/asn1";
import type { DescInfo } from "../types/DescInfo.mjs";
import type LDAPSyntaxDecoder from "../types/LDAPSyntaxDecoder.mjs";
import type LDAPSyntaxEncoder from "../types/LDAPSyntaxEncoder.mjs";
import type { LDAPSyntaxDecoderOptions } from "../types/LDAPSyntaxDecoderOptions.mjs";
import type { LDAPSyntaxEncoderOptions } from "../types/LDAPSyntaxEncoderOptions.mjs";
import { requireElement } from "./requireElement.mjs";
import {
    encodeGserOctetString,
    formatGserSequence,
    isGserOpenBrace,
    isGserSquote,
    readGserBitString,
    readGserComponentList,
    readGserInteger,
    readGserObjectIdentifierText,
    readGserOctetString,
    skipGserSpaces,
    type GserCursor,
} from "./gser.mjs";
import { Buffer } from "node:buffer";

/**
 * Parameter encodings from
 * `itu-t_x_x509_2019_AlgorithmObjectIdentifiers.asn1`.
 * `rSASSA-PSS` is omitted because its PARMS nest another AlgorithmIdentifier.
 */
const NULL_PARAMETER = "null";
const INTEGER_PARAMETER = "integer";
const OID_PARAMETER = "oid";
const DSS_PARAMETER = "dss";
const DOMAIN_PARAMETER = "domain";
const AES_IV_PARAMETER = "aes-iv";
const KEA_PARAMETER = "kea";
const UNSUPPORTED_NESTED_PARAMETER = "nested";

const AES_IV_LENGTH = 16;
const KEA_PARMS_LENGTH = 10;
const ID_RSASSA_PSS = "1.2.840.113549.1.1.10";

const PARAMETER_KIND: Record<string, string> = {
    "1.2.840.113549.2.5": NULL_PARAMETER,
    "1.3.14.3.2.26": NULL_PARAMETER,
    "1.2.840.113549.1.1.1": NULL_PARAMETER,
    "1.2.840.113549.1.1.5": NULL_PARAMETER,
    "1.2.840.113549.1.1.11": NULL_PARAMETER,
    "1.2.840.113549.1.1.12": NULL_PARAMETER,
    "1.2.840.113549.1.1.13": NULL_PARAMETER,
    "1.2.840.113549.1.1.14": NULL_PARAMETER,
    "1.2.840.113549.2.8": NULL_PARAMETER,
    "1.2.840.113549.2.9": NULL_PARAMETER,
    "1.2.840.113549.2.10": NULL_PARAMETER,
    "1.2.840.113549.2.11": NULL_PARAMETER,
    "2.16.840.1.101.3.4.2.17": INTEGER_PARAMETER,
    "2.16.840.1.101.3.4.2.18": INTEGER_PARAMETER,
    "2.16.840.1.101.3.4.1.2": AES_IV_PARAMETER,
    "2.16.840.1.101.3.4.1.22": AES_IV_PARAMETER,
    "2.16.840.1.101.3.4.1.42": AES_IV_PARAMETER,
    "2.16.840.1.101.2.1.1.22": KEA_PARAMETER,
    "1.2.840.10040.4.1": DSS_PARAMETER,
    "1.2.840.10045.2.1": OID_PARAMETER,
    "1.3.132.1.12": OID_PARAMETER,
    "1.3.132.1.13": OID_PARAMETER,
    "1.2.840.10046.2.1": DOMAIN_PARAMETER,
    [ID_RSASSA_PSS]: UNSUPPORTED_NESTED_PARAMETER,
};

export interface GserAlgorithmDecoders {
    desc: DescInfo;
    options: LDAPSyntaxDecoderOptions;
    integer: LDAPSyntaxDecoder;
    oid: LDAPSyntaxDecoder;
}

export interface GserAlgorithmEncoders {
    desc: DescInfo;
    options: LDAPSyntaxEncoderOptions;
    integer: LDAPSyntaxEncoder;
    oid: LDAPSyntaxEncoder;
}

function decodeWith(ctx: GserAlgorithmDecoders, decoder: LDAPSyntaxDecoder, value: string): ASN1Element {
    return decoder(ctx.desc, value, ctx.options);
}

function encodeWith(ctx: GserAlgorithmEncoders, encoder: LDAPSyntaxEncoder, value: ASN1Element): string {
    return Buffer.from(encoder(ctx.desc, value, ctx.options)).toString("utf-8");
}

function decodeGserOid(ctx: GserAlgorithmDecoders, c: GserCursor): ASN1Element {
    return decodeWith(ctx, ctx.oid, readGserObjectIdentifierText(c));
}

function decodeGserInteger(ctx: GserAlgorithmDecoders, c: GserCursor): ASN1Element {
    return decodeWith(ctx, ctx.integer, readGserInteger(c));
}

function nullElement(): BERElement {
    return new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.nill,
        null,
    );
}

function octetStringFromBytes(octets: Uint8Array): BERElement {
    const el = new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.octetString,
    );
    el.value = Buffer.from(octets);
    return el;
}

function bitStringFromBits(bits: number[]): BERElement {
    return new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.bitString,
        new Uint8ClampedArray(bits),
    );
}

function decodeGserNull(c: GserCursor): ASN1Element {
    if (!c.text.startsWith("NULL", c.i)) {
        throw new Error("Invalid GSER NULL.");
    }
    c.i += 4;
    return nullElement();
}

function decodeGserSizedOctetString(c: GserCursor, size: number, name: string): ASN1Element {
    const octets = readGserOctetString(c);
    if (octets.length !== size) {
        throw new Error(`Invalid GSER ${name}.`);
    }
    return octetStringFromBytes(octets);
}

function encodeGserSizedOctetString(el: ASN1Element, size: number, name: string): string {
    requireElement(
        el,
        ASN1TagClass.universal,
        ASN1UniversalType.octetString,
        ASN1Construction.primitive,
        name,
    );
    if (el.octetString.length !== size) {
        throw new Error(`Invalid LDAP ${name}.`);
    }
    return encodeGserOctetString(el.octetString);
}

function decodeGserDssParms(ctx: GserAlgorithmDecoders, c: GserCursor): ASN1Element {
    let p: ASN1Element | undefined;
    let q: ASN1Element | undefined;
    let g: ASN1Element | undefined;
    readGserComponentList(c, "DSS-Parms", [
        { id: "p", read: (inner) => { p = decodeGserInteger(ctx, inner); } },
        { id: "q", read: (inner) => { q = decodeGserInteger(ctx, inner); } },
        { id: "g", read: (inner) => { g = decodeGserInteger(ctx, inner); } },
    ]);
    if (!p || !q || !g) {
        throw new Error("Invalid GSER DSS-Parms.");
    }
    return BERElement.fromSequence([ p, q, g ]);
}

function encodeGserDssParms(ctx: GserAlgorithmEncoders, el: ASN1Element): string {
    requireElement(
        el,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "DSS-Parms",
    );
    const [ p, q, g ] = el.sequence;
    if (!p || !q || !g) {
        throw new Error("Invalid LDAP DSS-Parms.");
    }
    return formatGserSequence([
        `p ${encodeWith(ctx, ctx.integer, p)}`,
        `q ${encodeWith(ctx, ctx.integer, q)}`,
        `g ${encodeWith(ctx, ctx.integer, g)}`,
    ]);
}

function decodeGserValidationParms(ctx: GserAlgorithmDecoders, c: GserCursor): ASN1Element {
    let seed: ASN1Element | undefined;
    let pgenCounter: ASN1Element | undefined;
    readGserComponentList(c, "ValidationParms", [
        { id: "seed", read: (inner) => { seed = bitStringFromBits(readGserBitString(inner, undefined, "seed")); } },
        { id: "pgenCounter", read: (inner) => { pgenCounter = decodeGserInteger(ctx, inner); } },
    ]);
    if (!seed || !pgenCounter) {
        throw new Error("Invalid GSER ValidationParms.");
    }
    return BERElement.fromSequence([ seed, pgenCounter ]);
}

function encodeGserValidationParms(ctx: GserAlgorithmEncoders, el: ASN1Element): string {
    requireElement(
        el,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "ValidationParms",
    );
    const [ seed, pgenCounter ] = el.sequence;
    if (!seed || !pgenCounter) {
        throw new Error("Invalid LDAP ValidationParms.");
    }
    requireElement(
        seed,
        ASN1TagClass.universal,
        ASN1UniversalType.bitString,
        ASN1Construction.primitive,
        "seed",
    );
    return formatGserSequence([
        `seed '${Array.from(seed.bitString).join("")}'B`,
        `pgenCounter ${encodeWith(ctx, ctx.integer, pgenCounter)}`,
    ]);
}

function decodeGserDomainParameters(ctx: GserAlgorithmDecoders, c: GserCursor): ASN1Element {
    let p: ASN1Element | undefined;
    let g: ASN1Element | undefined;
    let q: ASN1Element | undefined;
    let j: ASN1Element | undefined;
    let validationParms: ASN1Element | undefined;
    readGserComponentList(c, "DomainParameters", [
        { id: "p", read: (inner) => { p = decodeGserInteger(ctx, inner); } },
        { id: "g", read: (inner) => { g = decodeGserInteger(ctx, inner); } },
        { id: "q", read: (inner) => { q = decodeGserInteger(ctx, inner); } },
        { id: "j", read: (inner) => { j = decodeGserInteger(ctx, inner); } },
        { id: "validationParms", read: (inner) => { validationParms = decodeGserValidationParms(ctx, inner); } },
    ]);
    if (!p || !g || !q) {
        throw new Error("Invalid GSER DomainParameters.");
    }
    const components = [ p, g, q ];
    if (j) {
        components.push(j);
    }
    if (validationParms) {
        components.push(validationParms);
    }
    return BERElement.fromSequence(components);
}

function encodeGserDomainParameters(ctx: GserAlgorithmEncoders, el: ASN1Element): string {
    requireElement(
        el,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "DomainParameters",
    );
    const [ p, g, q, fourth, fifth ] = el.sequence;
    if (!p || !g || !q) {
        throw new Error("Invalid LDAP DomainParameters.");
    }
    const fields = [
        `p ${encodeWith(ctx, ctx.integer, p)}`,
        `g ${encodeWith(ctx, ctx.integer, g)}`,
        `q ${encodeWith(ctx, ctx.integer, q)}`,
    ];
    let validationParms = fifth;
    if (fourth) {
        if (fourth.tagClass === ASN1TagClass.universal && fourth.tagNumber === ASN1UniversalType.integer) {
            fields.push(`j ${encodeWith(ctx, ctx.integer, fourth)}`);
        } else {
            validationParms = fourth;
        }
    }
    if (validationParms) {
        fields.push(`validationParms ${encodeGserValidationParms(ctx, validationParms)}`);
    }
    return formatGserSequence(fields);
}

function looksLikeOid(c: GserCursor): boolean {
    const first = c.text.charCodeAt(c.i);
    if (first < 0x30 || first > 0x39) {
        return false;
    }
    let i = c.i;
    while (i < c.text.length) {
        const code = c.text.charCodeAt(i);
        if (code >= 0x30 && code <= 0x39) {
            i++;
            continue;
        }
        return code === 0x2e;
    }
    return false;
}

function decodeGserUntypedParameters(ctx: GserAlgorithmDecoders, c: GserCursor): ASN1Element {
    if (isGserOpenBrace(c)) {
        throw new Error("Unsupported GSER AlgorithmIdentifier parameters.");
    }
    if (isGserSquote(c)) {
        const close = c.text.indexOf("'", c.i + 1);
        if (c.text.charCodeAt(close + 1) === 0x48) {
            return octetStringFromBytes(readGserOctetString(c));
        }
        return bitStringFromBits(readGserBitString(c, undefined, "parameters"));
    }
    if (c.text.startsWith("TRUE", c.i)) {
        c.i += 4;
        return new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.boolean, true);
    }
    if (c.text.startsWith("FALSE", c.i)) {
        c.i += 5;
        return new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.boolean, false);
    }
    if (c.text.startsWith("NULL", c.i)) {
        return decodeGserNull(c);
    }
    const first = c.text.charCodeAt(c.i);
    if (
        (first >= 0x41 && first <= 0x5a)
        || (first >= 0x61 && first <= 0x7a)
        || looksLikeOid(c)
    ) {
        return decodeGserOid(ctx, c);
    }
    return decodeGserInteger(ctx, c);
}

function encodeGserUntypedParameters(ctx: GserAlgorithmEncoders, el: ASN1Element): string {
    if (el.tagClass !== ASN1TagClass.universal) {
        throw new Error("Unsupported GSER AlgorithmIdentifier parameters.");
    }
    switch (el.tagNumber) {
        case ASN1UniversalType.integer:
            return encodeWith(ctx, ctx.integer, el);
        case ASN1UniversalType.boolean:
            return el.boolean ? "TRUE" : "FALSE";
        case ASN1UniversalType.nill:
            return "NULL";
        case ASN1UniversalType.objectIdentifier:
            return encodeWith(ctx, ctx.oid, el);
        case ASN1UniversalType.octetString:
            return encodeGserOctetString(el.octetString);
        case ASN1UniversalType.bitString:
            return `'${Array.from(el.bitString).join("")}'B`;
        default:
            throw new Error("Unsupported GSER AlgorithmIdentifier parameters.");
    }
}

function decodeGserParameters(
    ctx: GserAlgorithmDecoders,
    c: GserCursor,
    algorithm: string,
): ASN1Element {
    switch (PARAMETER_KIND[algorithm]) {
        case NULL_PARAMETER:
            return decodeGserNull(c);
        case INTEGER_PARAMETER:
            return decodeGserInteger(ctx, c);
        case OID_PARAMETER:
            return decodeGserOid(ctx, c);
        case AES_IV_PARAMETER:
            return decodeGserSizedOctetString(c, AES_IV_LENGTH, "AES-InitializationVector");
        case KEA_PARAMETER:
            return decodeGserSizedOctetString(c, KEA_PARMS_LENGTH, "KEA-Parms-Id");
        case DSS_PARAMETER:
            return decodeGserDssParms(ctx, c);
        case DOMAIN_PARAMETER:
            return decodeGserDomainParameters(ctx, c);
        case UNSUPPORTED_NESTED_PARAMETER:
            if (isGserOpenBrace(c)) {
                throw new Error("GSER rSASSA-PSS parameters are not supported.");
            }
            return decodeGserUntypedParameters(ctx, c);
        default:
            return decodeGserUntypedParameters(ctx, c);
    }
}

function encodeGserParameters(
    ctx: GserAlgorithmEncoders,
    el: ASN1Element,
    algorithm: string,
): string {
    switch (PARAMETER_KIND[algorithm]) {
        case NULL_PARAMETER:
            requireElement(
                el,
                ASN1TagClass.universal,
                ASN1UniversalType.nill,
                ASN1Construction.primitive,
                "parameters",
            );
            return "NULL";
        case INTEGER_PARAMETER:
            requireElement(
                el,
                ASN1TagClass.universal,
                ASN1UniversalType.integer,
                ASN1Construction.primitive,
                "ShakeOutputLen",
            );
            return encodeWith(ctx, ctx.integer, el);
        case OID_PARAMETER:
            return encodeWith(ctx, ctx.oid, el);
        case AES_IV_PARAMETER:
            return encodeGserSizedOctetString(el, AES_IV_LENGTH, "AES-InitializationVector");
        case KEA_PARAMETER:
            return encodeGserSizedOctetString(el, KEA_PARMS_LENGTH, "KEA-Parms-Id");
        case DSS_PARAMETER:
            return encodeGserDssParms(ctx, el);
        case DOMAIN_PARAMETER:
            return encodeGserDomainParameters(ctx, el);
        case UNSUPPORTED_NESTED_PARAMETER:
            if (el.tagClass === ASN1TagClass.universal && el.tagNumber === ASN1UniversalType.sequence) {
                throw new Error("GSER rSASSA-PSS parameters are not supported.");
            }
            return encodeGserUntypedParameters(ctx, el);
        default:
            return encodeGserUntypedParameters(ctx, el);
    }
}

export function decodeGserAlgorithmIdentifier(
    ctx: GserAlgorithmDecoders,
    cursor: GserCursor,
): ASN1Element {
    let algorithm: ASN1Element | undefined;
    let parameters: ASN1Element | undefined;
    readGserComponentList(cursor, "AlgorithmIdentifier", [
        { id: "algorithm", read: (c) => { algorithm = decodeGserOid(ctx, c); } },
        { id: "parameters", read: (c) => {
            parameters = decodeGserParameters(ctx, c, algorithm!.objectIdentifier.toString());
        } },
    ]);
    if (!algorithm) {
        throw new Error("Invalid AlgorithmIdentifier.");
    }
    return BERElement.fromSequence(parameters ? [ algorithm, parameters ] : [ algorithm ]);
}

export function decodeAlgorithmIdentifier(
    ctx: GserAlgorithmDecoders,
    text: string,
): ASN1Element {
    const cursor: GserCursor = { text, i: 0 };
    const decoded = decodeGserAlgorithmIdentifier(ctx, cursor);
    skipGserSpaces(cursor);
    if (cursor.i !== cursor.text.length) {
        throw new Error("Trailing bytes after AlgorithmIdentifier.");
    }
    return decoded;
}

export function encodeAlgorithmIdentifier(
    ctx: GserAlgorithmEncoders,
    value: ASN1Element,
): Uint8Array {
    requireElement(
        value,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "AlgorithmIdentifier",
    );
    const [ algorithm, parameters ] = value.sequence;
    if (!algorithm) {
        throw new Error("Invalid LDAP AlgorithmIdentifier.");
    }
    requireElement(
        algorithm,
        ASN1TagClass.universal,
        ASN1UniversalType.objectIdentifier,
        ASN1Construction.primitive,
        "algorithm",
    );
    const fields = [ `algorithm ${encodeWith(ctx, ctx.oid, algorithm)}` ];
    if (parameters) {
        fields.push(`parameters ${encodeGserParameters(ctx, parameters, algorithm.objectIdentifier.toString())}`);
    }
    return Buffer.from(formatGserSequence(fields), "utf-8");
}
