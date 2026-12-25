import {
    ASN1Construction,
    ASN1Element,
    ASN1TagClass,
    ASN1UniversalType,
    BERElement,
    isPrintableString,
} from "@wildboar/asn1";
import type { DescInfo } from "../types/DescInfo.mjs";
import type LDAPSyntaxDecoder from "../types/LDAPSyntaxDecoder.mjs";
import type LDAPSyntaxEncoder from "../types/LDAPSyntaxEncoder.mjs";
import type { LDAPSyntaxDecoderOptions } from "../types/LDAPSyntaxDecoderOptions.mjs";
import type { LDAPSyntaxEncoderOptions } from "../types/LDAPSyntaxEncoderOptions.mjs";
import { requireElement } from "./requireElement.mjs";
import {
    codeAt,
    encodeGserNamedBitList,
    encodeGserOctetString,
    expectGserColon,
    formatGserSequence,
    isGserCloseBrace,
    isGserOpenBrace,
    isGserQuote,
    isGserSquote,
    quoteGserString,
    readGserBitString,
    readGserComponentList,
    readGserIdentifier,
    readGserInteger,
    readGserObjectIdentifierText,
    readGserOctetString,
    readGserQuotedString,
    readGserSequenceOf,
    skipGserSpaces,
    type GserCursor,
} from "./gser.mjs";
import { Buffer } from "node:buffer";

const KEY_USAGE_NAMES = [
    "digitalSignature",
    "nonRepudiation",
    "keyEncipherment",
    "dataEncipherment",
    "keyAgreement",
    "keyCertSign",
    "cRLSign",
    "encipherOnly",
    "decipherOnly",
] as const;

const KEY_USAGE_BITS: Record<string, number> = Object.fromEntries(
    KEY_USAGE_NAMES.map((name, bit) => [ name, bit ]),
);

const REASON_FLAG_NAMES = [
    "unused",
    "keyCompromise",
    "cACompromise",
    "affiliationChanged",
    "superseded",
    "cessationOfOperation",
    "certificateHold",
    "privilegeWithdrawn",
    "aACompromise",
] as const;

const REASON_FLAG_BITS: Record<string, number> = Object.fromEntries(
    REASON_FLAG_NAMES.map((name, bit) => [ name, bit ]),
);

const BUILTIN_ALT_NAMES = [
    undefined,
    "rfc822Name",
    "dNSName",
    "x400Address",
    "directoryName",
    "ediPartyName",
    "uniformResourceIdentifier",
    "iPAddress",
    "registeredId",
] as const;

const BUILTIN_ALT_BITS: Record<string, number> = {
    rfc822Name: 1,
    dNSName: 2,
    x400Address: 3,
    directoryName: 4,
    ediPartyName: 5,
    uniformResourceIdentifier: 6,
    iPAddress: 7,
    registeredId: 8,
};

const DIRECTORY_STRING_TAGS: Record<string, number> = {
    teletexString: ASN1UniversalType.teletexString,
    printableString: ASN1UniversalType.printableString,
    bmpString: ASN1UniversalType.bmpString,
    universalString: ASN1UniversalType.universalString,
    utf8String: ASN1UniversalType.utf8String,
};

const DIRECTORY_STRING_IDS: Record<number, string> = {
    [ASN1UniversalType.teletexString]: "teletexString",
    [ASN1UniversalType.printableString]: "printableString",
    [ASN1UniversalType.bmpString]: "bmpString",
    [ASN1UniversalType.universalString]: "universalString",
    [ASN1UniversalType.utf8String]: "utf8String",
};

const GENERAL_NAME_IDS = [
    "otherName",
    "rfc822Name",
    "dNSName",
    "x400Address",
    "directoryName",
    "ediPartyName",
    "uniformResourceIdentifier",
    "iPAddress",
    "registeredID",
] as const;

export interface GserAssertionDecoders {
    desc: DescInfo;
    options: LDAPSyntaxDecoderOptions;
    integer: LDAPSyntaxDecoder;
    oid: LDAPSyntaxDecoder;
    dn: LDAPSyntaxDecoder;
    utcTime: LDAPSyntaxDecoder;
    generalizedTime: LDAPSyntaxDecoder;
    ia5String: LDAPSyntaxDecoder;
    directoryString: LDAPSyntaxDecoder;
}

export interface GserAssertionEncoders {
    desc: DescInfo;
    options: LDAPSyntaxEncoderOptions;
    integer: LDAPSyntaxEncoder;
    oid: LDAPSyntaxEncoder;
    dn: LDAPSyntaxEncoder;
    utcTime: LDAPSyntaxEncoder;
    generalizedTime: LDAPSyntaxEncoder;
    ia5String: LDAPSyntaxEncoder;
    directoryString: LDAPSyntaxEncoder;
}

export interface GserListAssertionDecoders extends GserAssertionDecoders {
    rdn: LDAPSyntaxDecoder;
}

export interface GserListAssertionEncoders extends GserAssertionEncoders {
    rdn: LDAPSyntaxEncoder;
}

function decodeWith<T extends GserAssertionDecoders>(
    ctx: T,
    decoder: LDAPSyntaxDecoder,
    value: string,
): ASN1Element {
    return decoder(ctx.desc, value, ctx.options);
}

function encodeWith<T extends GserAssertionEncoders>(
    ctx: T,
    encoder: LDAPSyntaxEncoder,
    value: ASN1Element,
): string {
    return Buffer.from(encoder(ctx.desc, value, ctx.options)).toString("utf-8");
}

function implicit(tag: number, el: ASN1Element): BERElement {
    const wrapped = new BERElement(ASN1TagClass.context, el.construction, tag);
    wrapped.value = Buffer.from(el.value);
    return wrapped;
}

function explicit(tag: number, el: ASN1Element): BERElement {
    return new BERElement(ASN1TagClass.context, ASN1Construction.constructed, tag, el);
}

function unwrapImplicit(
    el: ASN1Element,
    tag: number,
    tagNumber: number,
    construction: ASN1Construction | undefined,
    name: string,
): BERElement {
    requireElement(el, ASN1TagClass.context, tag, construction, name);
    const inner = new BERElement(ASN1TagClass.universal, el.construction, tagNumber);
    inner.value = Buffer.from(el.value);
    return inner;
}

/** Concatenate primitive or constructed BER restricted-character-string contents. */
function gserRestrictedStringText(el: ASN1Element, name: string): string {
    if (el.construction === ASN1Construction.primitive) {
        return Buffer.from(el.value).toString("ascii");
    }
    if (!BERElement.isElement(el)) {
        throw new Error(`Invalid constructed ${name}.`);
    }
    return Buffer.from(el.deconstruct(name)).toString("ascii");
}

function unwrapExplicit(el: ASN1Element, tag: number, name: string): ASN1Element {
    requireElement(el, ASN1TagClass.context, tag, ASN1Construction.constructed, name);
    return el.inner;
}

function bitStringFromBits(bits: number[]): BERElement {
    return new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.bitString,
        new Uint8ClampedArray(bits),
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

function decodeGserName(ctx: GserAssertionDecoders, c: GserCursor, name: string): ASN1Element {
    if (readGserIdentifier(c) !== "rdnSequence") {
        throw new Error(`Invalid GSER ${name}.`);
    }
    expectGserColon(c, name);
    return decodeWith(ctx, ctx.dn, readGserQuotedString(c));
}

function encodeGserName(ctx: GserAssertionEncoders, el: ASN1Element, name: string): string {
    requireElement(
        el,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        name,
    );
    return `rdnSequence:${quoteGserString(encodeWith(ctx, ctx.dn, el))}`;
}

function decodeGserTime(ctx: GserAssertionDecoders, c: GserCursor): ASN1Element {
    const alternative = readGserIdentifier(c);
    expectGserColon(c, "Time");
    const text = readGserQuotedString(c);
    if (alternative === "utcTime") {
        return decodeWith(ctx, ctx.utcTime, text);
    }
    if (alternative === "generalizedTime") {
        return decodeWith(ctx, ctx.generalizedTime, text);
    }
    throw new Error("Invalid GSER Time.");
}

function encodeGserTime(_ctx: GserAssertionEncoders, el: ASN1Element): string {
    if (el.tagClass !== ASN1TagClass.universal) {
        throw new Error("Invalid Time.");
    }
    if (el.tagNumber === ASN1UniversalType.utcTime) {
        return `utcTime:${quoteGserString(gserRestrictedStringText(el, "UTCTime"))}`;
    }
    if (el.tagNumber === ASN1UniversalType.generalizedTime) {
        return `generalizedTime:${quoteGserString(gserRestrictedStringText(el, "GeneralizedTime"))}`;
    }
    throw new Error("Invalid Time.");
}

function decodeGserOid(ctx: GserAssertionDecoders, c: GserCursor): ASN1Element {
    return decodeWith(ctx, ctx.oid, readGserObjectIdentifierText(c));
}

function decodeGserInteger(ctx: GserAssertionDecoders, c: GserCursor): ASN1Element {
    return decodeWith(ctx, ctx.integer, readGserInteger(c));
}

function decodeGserNonNegativeInteger(ctx: GserAssertionDecoders, c: GserCursor, name: string): ASN1Element {
    const text = readGserInteger(c);
    if (text.startsWith("-")) {
        throw new Error(`Invalid GSER ${name}.`);
    }
    return decodeWith(ctx, ctx.integer, text);
}

function decodeGserIa5(ctx: GserAssertionDecoders, c: GserCursor): ASN1Element {
    return decodeWith(ctx, ctx.ia5String, readGserQuotedString(c));
}

function decodeGserDirectoryString(ctx: GserAssertionDecoders, c: GserCursor): ASN1Element {
    if (isGserQuote(c)) {
        const text = readGserQuotedString(c);
        if (isPrintableString(text)) {
            return new BERElement(
                ASN1TagClass.universal,
                ASN1Construction.primitive,
                ASN1UniversalType.printableString,
                text,
            );
        }
        return decodeWith(ctx, ctx.directoryString, text);
    }
    const alternative = readGserIdentifier(c);
    const tagNumber = DIRECTORY_STRING_TAGS[alternative];
    if (tagNumber === undefined) {
        throw new Error("Invalid GSER DirectoryString.");
    }
    expectGserColon(c, "DirectoryString");
    const text = readGserQuotedString(c);
    if (tagNumber === ASN1UniversalType.printableString) {
        return new BERElement(
            ASN1TagClass.universal,
            ASN1Construction.primitive,
            ASN1UniversalType.printableString,
            decodeWith(ctx, ctx.directoryString, text).utf8String,
        );
    }
    if (tagNumber === ASN1UniversalType.teletexString) {
        const el = new BERElement(
            ASN1TagClass.universal,
            ASN1Construction.primitive,
            ASN1UniversalType.teletexString,
        );
        el.value = Buffer.from(text, "latin1");
        return el;
    }
    if (tagNumber === ASN1UniversalType.bmpString) {
        return new BERElement(
            ASN1TagClass.universal,
            ASN1Construction.primitive,
            ASN1UniversalType.bmpString,
            text,
        );
    }
    if (tagNumber === ASN1UniversalType.universalString) {
        return new BERElement(
            ASN1TagClass.universal,
            ASN1Construction.primitive,
            ASN1UniversalType.universalString,
            text,
        );
    }
    return decodeWith(ctx, ctx.directoryString, text);
}

function encodeGserDirectoryString(ctx: GserAssertionEncoders, el: ASN1Element): string {
    if (el.tagClass !== ASN1TagClass.universal) {
        throw new Error("Invalid DirectoryString.");
    }
    if (el.tagNumber === ASN1UniversalType.printableString) {
        return quoteGserString(el.printableString);
    }
    const id = DIRECTORY_STRING_IDS[el.tagNumber];
    if (id === undefined) {
        throw new Error("Invalid DirectoryString.");
    }
    const text = el.tagNumber === ASN1UniversalType.teletexString
        ? Buffer.from(el.teletexString).toString("latin1")
        : el.tagNumber === ASN1UniversalType.utf8String
            ? encodeWith(ctx, ctx.directoryString, el)
            : el.tagNumber === ASN1UniversalType.bmpString
                ? el.bmpString
                : el.universalString;
    if (el.tagNumber === ASN1UniversalType.utf8String && !isPrintableString(text)) {
        return quoteGserString(text);
    }
    return `${id}:${quoteGserString(text)}`;
}

function decodeGserOpenValue(ctx: GserAssertionDecoders, c: GserCursor): ASN1Element {
    if (isGserQuote(c)) {
        return decodeWith(ctx, ctx.directoryString, readGserQuotedString(c));
    }
    if (isGserSquote(c)) {
        const close = c.text.indexOf("'", c.i + 1);
        const suffix = c.text.charCodeAt(close + 1);
        if (suffix === 0x48) { // 'H'
            return octetStringFromBytes(readGserOctetString(c));
        }
        return bitStringFromBits(readGserBitString(c, undefined, "value"));
    }
    if (c.text.startsWith("TRUE", c.i)) {
        c.i += 4;
        return new BERElement(
            ASN1TagClass.universal,
            ASN1Construction.primitive,
            ASN1UniversalType.boolean,
            true,
        );
    }
    if (c.text.startsWith("FALSE", c.i)) {
        c.i += 5;
        return new BERElement(
            ASN1TagClass.universal,
            ASN1Construction.primitive,
            ASN1UniversalType.boolean,
            false,
        );
    }
    if (c.text.startsWith("NULL", c.i)) {
        c.i += 4;
        return new BERElement(
            ASN1TagClass.universal,
            ASN1Construction.primitive,
            ASN1UniversalType.nill,
            null,
        );
    }
    if (isGserOpenBrace(c)) {
        throw new Error("Unsupported GSER OtherName value.");
    }
    const first = codeAt(c);
    if (
        (first >= 0x41 && first <= 0x5a)
        || (first >= 0x61 && first <= 0x7a)
        || looksLikeOid(c)
    ) {
        return decodeGserOid(ctx, c);
    }
    return decodeGserInteger(ctx, c);
}

function looksLikeOid(c: GserCursor): boolean {
    let i = c.i;
    const first = c.text.charCodeAt(i);
    if (first < 0x30 || first > 0x39) {
        return false;
    }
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

function encodeGserOpenValue(ctx: GserAssertionEncoders, el: ASN1Element): string {
    if (el.tagClass !== ASN1TagClass.universal) {
        throw new Error("Unsupported GSER OtherName value.");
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
        case ASN1UniversalType.utf8String:
        case ASN1UniversalType.printableString:
        case ASN1UniversalType.ia5String:
            return quoteGserString(
                el.tagNumber === ASN1UniversalType.ia5String
                    ? encodeWith(ctx, ctx.ia5String, el)
                    : el.tagNumber === ASN1UniversalType.printableString
                        ? el.printableString
                        : encodeWith(ctx, ctx.directoryString, el),
            );
        default:
            throw new Error("Unsupported GSER OtherName value.");
    }
}

function decodeGserOtherName(ctx: GserAssertionDecoders, c: GserCursor): ASN1Element {
    let typeId: ASN1Element | undefined;
    let value: ASN1Element | undefined;
    readGserComponentList(c, "OtherName", [
        { id: "type-id", read: (inner) => { typeId = decodeGserOid(ctx, inner); } },
        { id: "value", read: (inner) => { value = decodeGserOpenValue(ctx, inner); } },
    ]);
    if (!typeId || !value) {
        throw new Error("Invalid GSER OtherName.");
    }
    return BERElement.fromSequence([ typeId, explicit(0, value) ]);
}

function encodeGserOtherName(ctx: GserAssertionEncoders, el: ASN1Element): string {
    requireElement(
        el,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "OtherName",
    );
    const [ typeId, value ] = el.sequence;
    requireElement(
        typeId,
        ASN1TagClass.universal,
        ASN1UniversalType.objectIdentifier,
        ASN1Construction.primitive,
        "type-id",
    );
    return formatGserSequence([
        `type-id ${encodeWith(ctx, ctx.oid, typeId)}`,
        `value ${encodeGserOpenValue(ctx, unwrapExplicit(value, 0, "value"))}`,
    ]);
}

function decodeGserEdiPartyName(ctx: GserAssertionDecoders, c: GserCursor): ASN1Element {
    let nameAssigner: ASN1Element | undefined;
    let partyName: ASN1Element | undefined;
    readGserComponentList(c, "EDIPartyName", [
        { id: "nameAssigner", read: (inner) => { nameAssigner = decodeGserDirectoryString(ctx, inner); } },
        { id: "partyName", read: (inner) => { partyName = decodeGserDirectoryString(ctx, inner); } },
    ]);
    if (!partyName) {
        throw new Error("Invalid GSER EDIPartyName.");
    }
    const components: ASN1Element[] = [];
    if (nameAssigner) {
        components.push(explicit(0, nameAssigner));
    }
    components.push(explicit(1, partyName));
    return BERElement.fromSequence(components);
}

function encodeGserEdiPartyName(ctx: GserAssertionEncoders, el: ASN1Element): string {
    requireElement(
        el,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "EDIPartyName",
    );
    const fields: string[] = [];
    for (const component of el.sequence) {
        if (component.tagClass !== ASN1TagClass.context) {
            throw new Error("Invalid EDIPartyName.");
        }
        if (component.tagNumber === 0) {
            fields.push(`nameAssigner ${encodeGserDirectoryString(ctx, unwrapExplicit(component, 0, "nameAssigner"))}`);
        } else if (component.tagNumber === 1) {
            fields.push(`partyName ${encodeGserDirectoryString(ctx, unwrapExplicit(component, 1, "partyName"))}`);
        }
    }
    if (!fields.some((field) => field.startsWith("partyName "))) {
        throw new Error("Invalid EDIPartyName.");
    }
    return formatGserSequence(fields);
}

function decodeGserGeneralName(ctx: GserAssertionDecoders, c: GserCursor): ASN1Element {
    const alternative = readGserIdentifier(c);
    expectGserColon(c, "GeneralName");
    switch (alternative) {
        case "otherName":
            return implicit(0, decodeGserOtherName(ctx, c));
        case "rfc822Name":
            return implicit(1, decodeGserIa5(ctx, c));
        case "dNSName":
            return implicit(2, decodeGserIa5(ctx, c));
        case "x400Address":
            throw new Error("GSER x400Address is not supported.");
        case "directoryName":
            return explicit(4, decodeGserName(ctx, c, "directoryName"));
        case "ediPartyName":
            return implicit(5, decodeGserEdiPartyName(ctx, c));
        case "uniformResourceIdentifier":
            return implicit(6, decodeGserIa5(ctx, c));
        case "iPAddress":
            return implicit(7, octetStringFromBytes(readGserOctetString(c)));
        case "registeredID":
            return implicit(8, decodeGserOid(ctx, c));
        default:
            throw new Error("Invalid GSER GeneralName.");
    }
}

function encodeGserGeneralName(ctx: GserAssertionEncoders, el: ASN1Element): string {
    if (el.tagClass !== ASN1TagClass.context || el.tagNumber > 8) {
        throw new Error("Invalid GeneralName.");
    }
    const id = GENERAL_NAME_IDS[el.tagNumber];
    switch (el.tagNumber) {
        case 0:
            return `${id}:${encodeGserOtherName(ctx, unwrapImplicit(
                el, 0, ASN1UniversalType.sequence, ASN1Construction.constructed, id,
            ))}`;
        case 1:
        case 2:
        case 6:
            return `${id}:${quoteGserString(encodeWith(
                ctx,
                ctx.ia5String,
                unwrapImplicit(el, el.tagNumber, ASN1UniversalType.ia5String, undefined, id),
            ))}`;
        case 3:
            throw new Error("GSER x400Address is not supported.");
        case 4:
            return `${id}:${encodeGserName(ctx, unwrapExplicit(el, 4, id), id)}`;
        case 5:
            return `${id}:${encodeGserEdiPartyName(ctx, unwrapImplicit(
                el, 5, ASN1UniversalType.sequence, ASN1Construction.constructed, id,
            ))}`;
        case 7:
            return `${id}:${encodeGserOctetString(unwrapImplicit(
                el, 7, ASN1UniversalType.octetString, ASN1Construction.primitive, id,
            ).octetString)}`;
        case 8:
            return `${id}:${encodeWith(ctx, ctx.oid, unwrapImplicit(
                el, 8, ASN1UniversalType.objectIdentifier, ASN1Construction.primitive, id,
            ))}`;
        default:
            throw new Error("Invalid GeneralName.");
    }
}

function decodeGserGeneralNames(ctx: GserAssertionDecoders, c: GserCursor): ASN1Element {
    return BERElement.fromSequence(readGserSequenceOf(c, "GeneralNames", (inner) => decodeGserGeneralName(ctx, inner), 1));
}

function encodeGserGeneralNames(ctx: GserAssertionEncoders, el: ASN1Element, name: string): string {
    requireElement(
        el,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        name,
    );
    const names = el.sequence;
    if (names.length === 0) {
        throw new Error(`Invalid ${name}.`);
    }
    return formatGserSequence(names.map((item) => encodeGserGeneralName(ctx, item)));
}

function decodeGserRelativeDistinguishedName(
    ctx: GserListAssertionDecoders,
    c: GserCursor,
): ASN1Element {
    const rdn = decodeWith(ctx, ctx.rdn, readGserQuotedString(c));
    if (rdn.setOf.length === 0) {
        throw new Error("Invalid GSER RelativeDistinguishedName.");
    }
    return rdn;
}

function decodeGserDistributionPointName(
    ctx: GserListAssertionDecoders,
    c: GserCursor,
): ASN1Element {
    const alternative = readGserIdentifier(c);
    expectGserColon(c, "DistributionPointName");
    if (alternative === "fullName") {
        return implicit(0, decodeGserGeneralNames(ctx, c));
    }
    if (alternative === "nameRelativeToCRLIssuer") {
        return implicit(1, decodeGserRelativeDistinguishedName(ctx, c));
    }
    throw new Error("Invalid GSER DistributionPointName.");
}

function encodeGserDistributionPointName(ctx: GserListAssertionEncoders, el: ASN1Element): string {
    if (el.tagClass !== ASN1TagClass.context) {
        throw new Error("Invalid DistributionPointName.");
    }
    if (el.tagNumber === 0) {
        return `fullName:${encodeGserGeneralNames(ctx, unwrapImplicit(
            el, 0, ASN1UniversalType.sequence, ASN1Construction.constructed, "fullName",
        ), "fullName")}`;
    }
    if (el.tagNumber === 1) {
        return `nameRelativeToCRLIssuer:${quoteGserString(encodeWith(ctx, ctx.rdn, unwrapImplicit(
            el, 1, ASN1UniversalType.set, ASN1Construction.constructed, "nameRelativeToCRLIssuer",
        )))}`;
    }
    throw new Error("Invalid DistributionPointName.");
}

function decodeGserAuthorityKeyIdentifier(ctx: GserAssertionDecoders, c: GserCursor): ASN1Element {
    let keyIdentifier: ASN1Element | undefined;
    let authorityCertIssuer: ASN1Element | undefined;
    let authorityCertSerialNumber: ASN1Element | undefined;
    readGserComponentList(c, "AuthorityKeyIdentifier", [
        { id: "keyIdentifier", read: (inner) => { keyIdentifier = octetStringFromBytes(readGserOctetString(inner)); } },
        { id: "authorityCertIssuer", read: (inner) => { authorityCertIssuer = decodeGserGeneralNames(ctx, inner); } },
        { id: "authorityCertSerialNumber", read: (inner) => { authorityCertSerialNumber = decodeGserInteger(ctx, inner); } },
    ]);
    if (!authorityCertIssuer !== !authorityCertSerialNumber) {
        throw new Error("Invalid GSER AuthorityKeyIdentifier.");
    }
    const components: ASN1Element[] = [];
    if (keyIdentifier) {
        components.push(implicit(0, keyIdentifier));
    }
    if (authorityCertIssuer) {
        components.push(implicit(1, authorityCertIssuer));
    }
    if (authorityCertSerialNumber) {
        components.push(implicit(2, authorityCertSerialNumber));
    }
    return BERElement.fromSequence(components);
}

function encodeGserAuthorityKeyIdentifier(ctx: GserAssertionEncoders, el: ASN1Element): string {
    requireElement(
        el,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "AuthorityKeyIdentifier",
    );
    const fields: string[] = [];
    let issuer = false;
    let serial = false;
    for (const component of el.sequence) {
        if (component.tagClass !== ASN1TagClass.context || component.tagNumber > 2) {
            continue;
        }
        if (component.tagNumber === 0) {
            fields.push(`keyIdentifier ${encodeGserOctetString(unwrapImplicit(
                component, 0, ASN1UniversalType.octetString, ASN1Construction.primitive, "keyIdentifier",
            ).octetString)}`);
        } else if (component.tagNumber === 1) {
            issuer = true;
            fields.push(`authorityCertIssuer ${encodeGserGeneralNames(ctx, unwrapImplicit(
                component, 1, ASN1UniversalType.sequence, ASN1Construction.constructed, "authorityCertIssuer",
            ), "authorityCertIssuer")}`);
        } else {
            serial = true;
            fields.push(`authorityCertSerialNumber ${encodeWith(ctx, ctx.integer, unwrapImplicit(
                component, 2, ASN1UniversalType.integer, ASN1Construction.primitive, "authorityCertSerialNumber",
            ))}`);
        }
    }
    if (issuer !== serial) {
        throw new Error("Invalid AuthorityKeyIdentifier.");
    }
    return formatGserSequence(fields);
}

function decodeGserGeneralSubtree(ctx: GserAssertionDecoders, c: GserCursor): ASN1Element {
    let base: ASN1Element | undefined;
    let minimum: ASN1Element | undefined;
    let maximum: ASN1Element | undefined;
    readGserComponentList(c, "GeneralSubtree", [
        { id: "base", read: (inner) => { base = decodeGserGeneralName(ctx, inner); } },
        { id: "minimum", read: (inner) => { minimum = decodeGserNonNegativeInteger(ctx, inner, "minimum"); } },
        { id: "maximum", read: (inner) => { maximum = decodeGserNonNegativeInteger(ctx, inner, "maximum"); } },
    ]);
    if (!base) {
        throw new Error("Invalid GSER GeneralSubtree.");
    }
    const components = [ base ];
    if (minimum && minimum.integer !== 0) {
        components.push(implicit(0, minimum));
    }
    if (maximum) {
        components.push(implicit(1, maximum));
    }
    return BERElement.fromSequence(components);
}

function encodeGserGeneralSubtree(ctx: GserAssertionEncoders, el: ASN1Element): string {
    requireElement(
        el,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "GeneralSubtree",
    );
    const [ base, ...rest ] = el.sequence;
    const fields = [ `base ${encodeGserGeneralName(ctx, base)}` ];
    for (const component of rest) {
        if (component.tagClass !== ASN1TagClass.context) {
            continue;
        }
        if (component.tagNumber === 0) {
            const distance = unwrapImplicit(
                component, 0, ASN1UniversalType.integer, ASN1Construction.primitive, "minimum",
            );
            if (distance.integer !== 0) {
                fields.push(`minimum ${encodeWith(ctx, ctx.integer, distance)}`);
            }
        } else if (component.tagNumber === 1) {
            fields.push(`maximum ${encodeWith(ctx, ctx.integer, unwrapImplicit(
                component, 1, ASN1UniversalType.integer, ASN1Construction.primitive, "maximum",
            ))}`);
        }
    }
    return formatGserSequence(fields);
}

function decodeGserGeneralSubtrees(ctx: GserAssertionDecoders, c: GserCursor): ASN1Element {
    return BERElement.fromSequence(
        readGserSequenceOf(c, "GeneralSubtrees", (inner) => decodeGserGeneralSubtree(ctx, inner), 1),
    );
}

function encodeGserGeneralSubtrees(ctx: GserAssertionEncoders, el: ASN1Element, name: string): string {
    requireElement(
        el,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        name,
    );
    const trees = el.sequence;
    if (trees.length === 0) {
        throw new Error(`Invalid ${name}.`);
    }
    return formatGserSequence(trees.map((tree) => encodeGserGeneralSubtree(ctx, tree)));
}

function decodeGserNameConstraints(ctx: GserAssertionDecoders, c: GserCursor): ASN1Element {
    let permitted: ASN1Element | undefined;
    let excluded: ASN1Element | undefined;
    readGserComponentList(c, "NameConstraintsSyntax", [
        { id: "permittedSubtrees", read: (inner) => { permitted = decodeGserGeneralSubtrees(ctx, inner); } },
        { id: "excludedSubtrees", read: (inner) => { excluded = decodeGserGeneralSubtrees(ctx, inner); } },
    ]);
    if (!permitted && !excluded) {
        throw new Error("Invalid GSER NameConstraintsSyntax.");
    }
    const components: ASN1Element[] = [];
    if (permitted) {
        components.push(implicit(0, permitted));
    }
    if (excluded) {
        components.push(implicit(1, excluded));
    }
    return BERElement.fromSequence(components);
}

function encodeGserNameConstraints(ctx: GserAssertionEncoders, el: ASN1Element): string {
    requireElement(
        el,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "NameConstraintsSyntax",
    );
    const fields: string[] = [];
    for (const component of el.sequence) {
        if (component.tagClass !== ASN1TagClass.context) {
            continue;
        }
        if (component.tagNumber === 0) {
            fields.push(`permittedSubtrees ${encodeGserGeneralSubtrees(ctx, unwrapImplicit(
                component, 0, ASN1UniversalType.sequence, ASN1Construction.constructed, "permittedSubtrees",
            ), "permittedSubtrees")}`);
        } else if (component.tagNumber === 1) {
            fields.push(`excludedSubtrees ${encodeGserGeneralSubtrees(ctx, unwrapImplicit(
                component, 1, ASN1UniversalType.sequence, ASN1Construction.constructed, "excludedSubtrees",
            ), "excludedSubtrees")}`);
        }
    }
    if (fields.length === 0) {
        throw new Error("Invalid NameConstraintsSyntax.");
    }
    return formatGserSequence(fields);
}

function decodeGserAltNameType(ctx: GserAssertionDecoders, c: GserCursor): ASN1Element {
    const alternative = readGserIdentifier(c);
    expectGserColon(c, "AltNameType");
    if (alternative === "builtinNameForm") {
        const form = readGserIdentifier(c);
        const value = BUILTIN_ALT_BITS[form];
        if (value === undefined) {
            throw new Error("Invalid GSER AltNameType.");
        }
        return new BERElement(
            ASN1TagClass.universal,
            ASN1Construction.primitive,
            ASN1UniversalType.enumerated,
            value,
        );
    }
    if (alternative === "otherNameForm") {
        return decodeGserOid(ctx, c);
    }
    throw new Error("Invalid GSER AltNameType.");
}

function encodeGserAltNameType(ctx: GserAssertionEncoders, el: ASN1Element): string {
    if (el.tagClass !== ASN1TagClass.universal) {
        throw new Error("Invalid AltNameType.");
    }
    if (el.tagNumber === ASN1UniversalType.enumerated) {
        const id = BUILTIN_ALT_NAMES[el.enumerated];
        if (!id) {
            throw new Error("Invalid AltNameType.");
        }
        return `builtinNameForm:${id}`;
    }
    if (el.tagNumber === ASN1UniversalType.objectIdentifier) {
        return `otherNameForm:${encodeWith(ctx, ctx.oid, el)}`;
    }
    throw new Error("Invalid AltNameType.");
}

function decodeGserKeyUsage(c: GserCursor): ASN1Element {
    return bitStringFromBits(readGserBitString(c, KEY_USAGE_BITS, "KeyUsage"));
}

function encodeGserKeyUsage(el: ASN1Element): string {
    requireElement(
        el,
        ASN1TagClass.universal,
        ASN1UniversalType.bitString,
        ASN1Construction.primitive,
        "keyUsage",
    );
    return encodeGserNamedBitList(el.bitString, KEY_USAGE_NAMES);
}

function decodeGserPolicy(ctx: GserAssertionDecoders, c: GserCursor): ASN1Element {
    return BERElement.fromSequence(
        readGserSequenceOf(c, "CertPolicySet", (inner) => decodeGserOid(ctx, inner), 1),
    );
}

function encodeGserPolicy(ctx: GserAssertionEncoders, el: ASN1Element): string {
    requireElement(
        el,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "policy",
    );
    const policies = el.sequence;
    if (policies.length === 0) {
        throw new Error("Invalid CertPolicySet.");
    }
    return formatGserSequence(policies.map((policy) => encodeWith(ctx, ctx.oid, policy)));
}

export function decodeGserCertificateAssertion(
    ctx: GserAssertionDecoders,
    cursor: GserCursor,
): ASN1Element {
    let serialNumber: ASN1Element | undefined;
    let issuer: ASN1Element | undefined;
    let subjectKeyIdentifier: ASN1Element | undefined;
    let authorityKeyIdentifier: ASN1Element | undefined;
    let certificateValid: ASN1Element | undefined;
    let privateKeyValid: ASN1Element | undefined;
    let subjectPublicKeyAlgID: ASN1Element | undefined;
    let keyUsage: ASN1Element | undefined;
    let subjectAltName: ASN1Element | undefined;
    let policy: ASN1Element | undefined;
    let pathToName: ASN1Element | undefined;
    let subject: ASN1Element | undefined;
    let nameConstraints: ASN1Element | undefined;
    readGserComponentList(cursor, "CertificateAssertion", [
        { id: "serialNumber", read: (c) => { serialNumber = decodeGserInteger(ctx, c); } },
        { id: "issuer", read: (c) => { issuer = decodeGserName(ctx, c, "issuer"); } },
        { id: "subjectKeyIdentifier", read: (c) => { subjectKeyIdentifier = octetStringFromBytes(readGserOctetString(c)); } },
        { id: "authorityKeyIdentifier", read: (c) => { authorityKeyIdentifier = decodeGserAuthorityKeyIdentifier(ctx, c); } },
        { id: "certificateValid", read: (c) => { certificateValid = decodeGserTime(ctx, c); } },
        { id: "privateKeyValid", read: (c) => { privateKeyValid = decodeWith(ctx, ctx.generalizedTime, readGserQuotedString(c)); } },
        { id: "subjectPublicKeyAlgID", read: (c) => { subjectPublicKeyAlgID = decodeGserOid(ctx, c); } },
        { id: "keyUsage", read: (c) => { keyUsage = decodeGserKeyUsage(c); } },
        { id: "subjectAltName", read: (c) => { subjectAltName = decodeGserAltNameType(ctx, c); } },
        { id: "policy", read: (c) => { policy = decodeGserPolicy(ctx, c); } },
        { id: "pathToName", read: (c) => { pathToName = decodeGserName(ctx, c, "pathToName"); } },
        { id: "subject", read: (c) => { subject = decodeGserName(ctx, c, "subject"); } },
        { id: "nameConstraints", read: (c) => { nameConstraints = decodeGserNameConstraints(ctx, c); } },
    ]);
    const components: ASN1Element[] = [];
    if (serialNumber) {
        components.push(implicit(0, serialNumber));
    }
    if (issuer) {
        components.push(explicit(1, issuer));
    }
    if (subjectKeyIdentifier) {
        components.push(implicit(2, subjectKeyIdentifier));
    }
    if (authorityKeyIdentifier) {
        components.push(implicit(3, authorityKeyIdentifier));
    }
    if (certificateValid) {
        components.push(explicit(4, certificateValid));
    }
    if (privateKeyValid) {
        components.push(implicit(5, privateKeyValid));
    }
    if (subjectPublicKeyAlgID) {
        components.push(implicit(6, subjectPublicKeyAlgID));
    }
    if (keyUsage) {
        components.push(implicit(7, keyUsage));
    }
    if (subjectAltName) {
        components.push(explicit(8, subjectAltName));
    }
    if (policy) {
        components.push(implicit(9, policy));
    }
    if (pathToName) {
        components.push(explicit(10, pathToName));
    }
    if (subject) {
        components.push(explicit(11, subject));
    }
    if (nameConstraints) {
        components.push(implicit(12, nameConstraints));
    }
    return BERElement.fromSequence(components);
}

export function decodeCertificateAssertion(
    ctx: GserAssertionDecoders,
    text: string,
): ASN1Element {
    const cursor: GserCursor = { text, i: 0 };
    const decoded = decodeGserCertificateAssertion(ctx, cursor);
    skipGserSpaces(cursor);
    if (cursor.i !== cursor.text.length) {
        throw new Error("Trailing bytes after CertificateAssertion.");
    }
    return decoded;
}

export function encodeCertificateAssertion(
    ctx: GserAssertionEncoders,
    value: ASN1Element,
): Uint8Array {
    requireElement(
        value,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "CertificateAssertion",
    );
    const fields: string[] = [];
    let expected = 0;
    for (const component of value.sequence) {
        if (component.tagClass !== ASN1TagClass.context) {
            throw new Error("Invalid LDAP CertificateAssertion.");
        }
        if (component.tagNumber > 12) {
            continue;
        }
        if (component.tagNumber < expected) {
            throw new Error("Invalid LDAP CertificateAssertion.");
        }
        expected = component.tagNumber + 1;
        switch (component.tagNumber) {
            case 0:
                fields.push(`serialNumber ${encodeWith(ctx, ctx.integer, unwrapImplicit(
                    component, 0, ASN1UniversalType.integer, ASN1Construction.primitive, "serialNumber",
                ))}`);
                break;
            case 1:
                fields.push(`issuer ${encodeGserName(ctx, unwrapExplicit(component, 1, "issuer"), "issuer")}`);
                break;
            case 2:
                fields.push(`subjectKeyIdentifier ${encodeGserOctetString(unwrapImplicit(
                    component, 2, ASN1UniversalType.octetString, ASN1Construction.primitive, "subjectKeyIdentifier",
                ).octetString)}`);
                break;
            case 3:
                fields.push(`authorityKeyIdentifier ${encodeGserAuthorityKeyIdentifier(ctx, unwrapImplicit(
                    component, 3, ASN1UniversalType.sequence, ASN1Construction.constructed, "authorityKeyIdentifier",
                ))}`);
                break;
            case 4:
                fields.push(`certificateValid ${encodeGserTime(ctx, unwrapExplicit(component, 4, "certificateValid"))}`);
                break;
            case 5:
                fields.push(`privateKeyValid ${quoteGserString(gserRestrictedStringText(unwrapImplicit(
                    component, 5, ASN1UniversalType.generalizedTime, undefined, "privateKeyValid",
                ), "GeneralizedTime"))}`);
                break;
            case 6:
                fields.push(`subjectPublicKeyAlgID ${encodeWith(ctx, ctx.oid, unwrapImplicit(
                    component, 6, ASN1UniversalType.objectIdentifier, ASN1Construction.primitive, "subjectPublicKeyAlgID",
                ))}`);
                break;
            case 7:
                fields.push(`keyUsage ${encodeGserKeyUsage(unwrapImplicit(
                    component, 7, ASN1UniversalType.bitString, ASN1Construction.primitive, "keyUsage",
                ))}`);
                break;
            case 8:
                fields.push(`subjectAltName ${encodeGserAltNameType(ctx, unwrapExplicit(component, 8, "subjectAltName"))}`);
                break;
            case 9:
                fields.push(`policy ${encodeGserPolicy(ctx, unwrapImplicit(
                    component, 9, ASN1UniversalType.sequence, ASN1Construction.constructed, "policy",
                ))}`);
                break;
            case 10:
                fields.push(`pathToName ${encodeGserName(ctx, unwrapExplicit(component, 10, "pathToName"), "pathToName")}`);
                break;
            case 11:
                fields.push(`subject ${encodeGserName(ctx, unwrapExplicit(component, 11, "subject"), "subject")}`);
                break;
            case 12:
                fields.push(`nameConstraints ${encodeGserNameConstraints(ctx, unwrapImplicit(
                    component, 12, ASN1UniversalType.sequence, ASN1Construction.constructed, "nameConstraints",
                ))}`);
                break;
        }
    }
    return Buffer.from(formatGserSequence(fields), "utf-8");
}

export function decodeGserCertificateListExactAssertion(
    ctx: GserListAssertionDecoders,
    cursor: GserCursor,
): ASN1Element {
    let issuer: ASN1Element | undefined;
    let thisUpdate: ASN1Element | undefined;
    let distributionPoint: ASN1Element | undefined;
    readGserComponentList(cursor, "CertificateListExactAssertion", [
        { id: "issuer", read: (c) => { issuer = decodeGserName(ctx, c, "issuer"); } },
        { id: "thisUpdate", read: (c) => { thisUpdate = decodeGserTime(ctx, c); } },
        { id: "distributionPoint", read: (c) => { distributionPoint = decodeGserDistributionPointName(ctx, c); } },
    ]);
    if (!issuer || !thisUpdate) {
        throw new Error("Invalid CertificateListExactAssertion.");
    }
    const components = [ issuer, thisUpdate ];
    if (distributionPoint) {
        components.push(distributionPoint);
    }
    return BERElement.fromSequence(components);
}

export function decodeCertificateListExactAssertion(
    ctx: GserListAssertionDecoders,
    text: string,
): ASN1Element {
    const cursor: GserCursor = { text, i: 0 };
    const decoded = decodeGserCertificateListExactAssertion(ctx, cursor);
    skipGserSpaces(cursor);
    if (cursor.i !== cursor.text.length) {
        throw new Error("Trailing bytes after CertificateListExactAssertion.");
    }
    return decoded;
}

export function encodeCertificateListExactAssertion(
    ctx: GserListAssertionEncoders,
    value: ASN1Element,
): Uint8Array {
    requireElement(
        value,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "CertificateListExactAssertion",
    );
    const [ issuer, thisUpdate, distributionPoint, ...rest ] = value.sequence;
    if (!issuer || !thisUpdate || rest.length > 0) {
        throw new Error("Invalid LDAP CertificateListExactAssertion.");
    }
    const fields = [
        `issuer ${encodeGserName(ctx, issuer, "issuer")}`,
        `thisUpdate ${encodeGserTime(ctx, thisUpdate)}`,
    ];
    if (distributionPoint) {
        fields.push(`distributionPoint ${encodeGserDistributionPointName(ctx, distributionPoint)}`);
    }
    return Buffer.from(formatGserSequence(fields), "utf-8");
}

function decodeGserReasonFlags(c: GserCursor): ASN1Element {
    return bitStringFromBits(readGserBitString(c, REASON_FLAG_BITS, "ReasonFlags"));
}

function encodeGserReasonFlags(el: ASN1Element): string {
    requireElement(
        el,
        ASN1TagClass.universal,
        ASN1UniversalType.bitString,
        ASN1Construction.primitive,
        "reasonFlags",
    );
    return encodeGserNamedBitList(el.bitString, REASON_FLAG_NAMES);
}

function encodeGserCrlNumber(ctx: GserAssertionEncoders, el: ASN1Element, name: string): string {
    requireElement(
        el,
        ASN1TagClass.universal,
        ASN1UniversalType.integer,
        ASN1Construction.primitive,
        name,
    );
    const text = encodeWith(ctx, ctx.integer, el);
    if (text.startsWith("-")) {
        throw new Error(`Invalid LDAP ${name}.`);
    }
    return text;
}

/**
 * Map a SEQUENCE component to its `CertificateListAssertion` definition order.
 *
 * Known fields are mixed-tagged (untagged `Name` / `ReasonFlags` / `Time`, plus
 * context tags `[0]`–`[3]`), so the encoder cannot walk `tagNumber` alone.
 * The returned index is compared against the previous field so components that
 * appear out of ASN.1 order are rejected.
 *
 * @returns {number | undefined}
 * `0` `issuer`,
 * `1` `minCRLNumber`,
 * `2` `maxCRLNumber`,
 * `3` `reasonFlags`,
 * `4` `dateAndTime`,
 * `5` `distributionPoint`,
 * `6` `authorityKeyIdentifier`,
 * or `undefined` for a SEQUENCE extension (`[4]` and above).
 */
function certificateListAssertionField(el: ASN1Element): number | undefined {
    if (el.tagClass === ASN1TagClass.context) {
        if (el.tagNumber > 3) {
            return undefined;
        }
        switch (el.tagNumber) {
            case 0: return 1;
            case 1: return 2;
            case 2: return 5;
            case 3: return 6;
            default: throw new Error("Invalid LDAP CertificateListAssertion.");
        }
    }
    if (el.tagClass !== ASN1TagClass.universal) {
        throw new Error("Invalid LDAP CertificateListAssertion.");
    }
    if (el.tagNumber === ASN1UniversalType.sequence && el.construction === ASN1Construction.constructed) {
        return 0;
    }
    if (el.tagNumber === ASN1UniversalType.bitString) {
        return 3;
    }
    if (el.tagNumber === ASN1UniversalType.utcTime || el.tagNumber === ASN1UniversalType.generalizedTime) {
        return 4;
    }
    throw new Error("Invalid LDAP CertificateListAssertion.");
}

export function decodeGserCertificateListAssertion(
    ctx: GserListAssertionDecoders,
    cursor: GserCursor,
): ASN1Element {
    let issuer: ASN1Element | undefined;
    let minCRLNumber: ASN1Element | undefined;
    let maxCRLNumber: ASN1Element | undefined;
    let reasonFlags: ASN1Element | undefined;
    let dateAndTime: ASN1Element | undefined;
    let distributionPoint: ASN1Element | undefined;
    let authorityKeyIdentifier: ASN1Element | undefined;
    readGserComponentList(cursor, "CertificateListAssertion", [
        { id: "issuer", read: (c) => { issuer = decodeGserName(ctx, c, "issuer"); } },
        { id: "minCRLNumber", read: (c) => { minCRLNumber = decodeGserNonNegativeInteger(ctx, c, "minCRLNumber"); } },
        { id: "maxCRLNumber", read: (c) => { maxCRLNumber = decodeGserNonNegativeInteger(ctx, c, "maxCRLNumber"); } },
        { id: "reasonFlags", read: (c) => { reasonFlags = decodeGserReasonFlags(c); } },
        { id: "dateAndTime", read: (c) => { dateAndTime = decodeGserTime(ctx, c); } },
        { id: "distributionPoint", read: (c) => { distributionPoint = decodeGserDistributionPointName(ctx, c); } },
        { id: "authorityKeyIdentifier", read: (c) => { authorityKeyIdentifier = decodeGserAuthorityKeyIdentifier(ctx, c); } },
    ]);
    const components: ASN1Element[] = [];
    if (issuer) {
        components.push(issuer);
    }
    if (minCRLNumber) {
        components.push(implicit(0, minCRLNumber));
    }
    if (maxCRLNumber) {
        components.push(implicit(1, maxCRLNumber));
    }
    if (reasonFlags) {
        components.push(reasonFlags);
    }
    if (dateAndTime) {
        components.push(dateAndTime);
    }
    if (distributionPoint) {
        components.push(explicit(2, distributionPoint));
    }
    if (authorityKeyIdentifier) {
        components.push(implicit(3, authorityKeyIdentifier));
    }
    return BERElement.fromSequence(components);
}

export function decodeCertificateListAssertion(
    ctx: GserListAssertionDecoders,
    text: string,
): ASN1Element {
    const cursor: GserCursor = { text, i: 0 };
    const decoded = decodeGserCertificateListAssertion(ctx, cursor);
    skipGserSpaces(cursor);
    if (cursor.i !== cursor.text.length) {
        throw new Error("Trailing bytes after CertificateListAssertion.");
    }
    return decoded;
}

export function encodeCertificateListAssertion(
    ctx: GserListAssertionEncoders,
    value: ASN1Element,
): Uint8Array {
    requireElement(
        value,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "CertificateListAssertion",
    );
    const fields: string[] = [];
    let expected = 0;
    for (const component of value.sequence) {
        const field = certificateListAssertionField(component);
        if (field === undefined) {
            continue;
        }
        if (field < expected) {
            throw new Error("Invalid LDAP CertificateListAssertion.");
        }
        expected = field + 1;
        switch (field) {
            case 0:
                fields.push(`issuer ${encodeGserName(ctx, component, "issuer")}`);
                break;
            case 1:
                fields.push(`minCRLNumber ${encodeGserCrlNumber(ctx, unwrapImplicit(
                    component, 0, ASN1UniversalType.integer, ASN1Construction.primitive, "minCRLNumber",
                ), "minCRLNumber")}`);
                break;
            case 2:
                fields.push(`maxCRLNumber ${encodeGserCrlNumber(ctx, unwrapImplicit(
                    component, 1, ASN1UniversalType.integer, ASN1Construction.primitive, "maxCRLNumber",
                ), "maxCRLNumber")}`);
                break;
            case 3:
                fields.push(`reasonFlags ${encodeGserReasonFlags(component)}`);
                break;
            case 4:
                fields.push(`dateAndTime ${encodeGserTime(ctx, component)}`);
                break;
            case 5:
                fields.push(`distributionPoint ${encodeGserDistributionPointName(
                    ctx,
                    unwrapExplicit(component, 2, "distributionPoint"),
                )}`);
                break;
            case 6:
                fields.push(`authorityKeyIdentifier ${encodeGserAuthorityKeyIdentifier(ctx, unwrapImplicit(
                    component, 3, ASN1UniversalType.sequence, ASN1Construction.constructed, "authorityKeyIdentifier",
                ))}`);
                break;
        }
    }
    return Buffer.from(formatGserSequence(fields), "utf-8");
}
