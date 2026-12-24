import {
    ASN1Construction,
    ASN1Element,
    ASN1TagClass,
    ASN1UniversalType,
    BERElement,
} from "@wildboar/asn1";
import { requireElement } from "./requireElement.mjs";
import {
    encodeGserNamedBitList,
    encodeGserOctetString,
    expectGserColon,
    formatGserSequence,
    quoteGserString,
    readGserBitString,
    readGserComponentList,
    readGserIdentifier,
    readGserOctetString,
    readGserQuotedString,
    readGserSequenceOf,
    skipGserSpaces,
    type GserCursor,
} from "./gser.mjs";
import {
    decodeGserAlgorithmIdentifier,
    encodeAlgorithmIdentifier,
    type GserAlgorithmDecoders,
    type GserAlgorithmEncoders,
} from "./gserAlgorithmIdentifier.mjs";
import { Buffer } from "node:buffer";

const PWD_VOCABULARY_NAMES = [
    "noDictionaryWords",
    "noPersonNames",
    "noGeographicalNames",
] as const;

const PWD_VOCABULARY_BITS: Record<string, number> = Object.fromEntries(
    PWD_VOCABULARY_NAMES.map((name, bit) => [ name, bit ]),
);

function utf8FromText(text: string): BERElement {
    const el = new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.utf8String,
    );
    el.utf8String = text;
    return el;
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

function finish(cursor: GserCursor, name: string): void {
    skipGserSpaces(cursor);
    if (cursor.i !== cursor.text.length) {
        throw new Error(`Trailing bytes after ${name}.`);
    }
}

export function decodePwdVocabulary(text: string): ASN1Element {
    const cursor: GserCursor = { text, i: 0 };
    skipGserSpaces(cursor);
    const decoded = bitStringFromBits(readGserBitString(cursor, PWD_VOCABULARY_BITS, "PwdVocabulary"));
    finish(cursor, "PwdVocabulary");
    return decoded;
}

export function encodePwdVocabulary(value: ASN1Element): Uint8Array {
    requireElement(
        value,
        ASN1TagClass.universal,
        ASN1UniversalType.bitString,
        ASN1Construction.primitive,
        "PwdVocabulary",
    );
    return Buffer.from(encodeGserNamedBitList(value.bitString, PWD_VOCABULARY_NAMES), "utf-8");
}

export function decodePwdAlphabet(text: string): ASN1Element {
    const cursor: GserCursor = { text, i: 0 };
    const strings = readGserSequenceOf(cursor, "PwdAlphabet", (c) => utf8FromText(readGserQuotedString(c)), 0);
    finish(cursor, "PwdAlphabet");
    return BERElement.fromSequence(strings);
}

export function encodePwdAlphabet(value: ASN1Element): Uint8Array {
    requireElement(
        value,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "PwdAlphabet",
    );
    return Buffer.from(formatGserSequence(value.sequence.map((el) => {
        requireElement(
            el,
            ASN1TagClass.universal,
            ASN1UniversalType.utf8String,
            ASN1Construction.primitive,
            "PwdAlphabet",
        );
        return quoteGserString(el.utf8String);
    })), "utf-8");
}

function decodeUserPwdEncrypted(ctx: GserAlgorithmDecoders, c: GserCursor): ASN1Element {
    let algorithmIdentifier: ASN1Element | undefined;
    let encryptedString: ASN1Element | undefined;
    readGserComponentList(c, "UserPwd-encrypted", [
        { id: "algorithmIdentifier", read: (inner) => { algorithmIdentifier = decodeGserAlgorithmIdentifier(ctx, inner); } },
        { id: "encryptedString", read: (inner) => { encryptedString = octetStringFromBytes(readGserOctetString(inner)); } },
    ]);
    if (!algorithmIdentifier || !encryptedString) {
        throw new Error("Invalid GSER UserPwd encrypted.");
    }
    return BERElement.fromSequence([ algorithmIdentifier, encryptedString ]);
}

function encodeUserPwdEncrypted(ctx: GserAlgorithmEncoders, el: ASN1Element): string {
    requireElement(
        el,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "encrypted",
    );
    const [ algorithmIdentifier, encryptedString ] = el.sequence;
    if (!algorithmIdentifier || !encryptedString) {
        throw new Error("Invalid LDAP UserPwd encrypted.");
    }
    requireElement(
        encryptedString,
        ASN1TagClass.universal,
        ASN1UniversalType.octetString,
        ASN1Construction.primitive,
        "encryptedString",
    );
    return formatGserSequence([
        `algorithmIdentifier ${Buffer.from(encodeAlgorithmIdentifier(ctx, algorithmIdentifier)).toString("utf-8")}`,
        `encryptedString ${encodeGserOctetString(encryptedString.octetString)}`,
    ]);
}

export function decodeUserPwd(ctx: GserAlgorithmDecoders, text: string): ASN1Element {
    const cursor: GserCursor = { text, i: 0 };
    skipGserSpaces(cursor);
    const alternative = readGserIdentifier(cursor);
    expectGserColon(cursor, "UserPwd");
    let decoded: ASN1Element;
    if (alternative === "clear") {
        decoded = utf8FromText(readGserQuotedString(cursor));
    } else if (alternative === "encrypted") {
        decoded = decodeUserPwdEncrypted(ctx, cursor);
    } else {
        throw new Error("Invalid GSER UserPwd.");
    }
    finish(cursor, "UserPwd");
    return decoded;
}

export function encodeUserPwd(ctx: GserAlgorithmEncoders, value: ASN1Element): Uint8Array {
    if (value.tagClass !== ASN1TagClass.universal) {
        throw new Error("Invalid LDAP UserPwd.");
    }
    if (value.tagNumber === ASN1UniversalType.utf8String && value.construction === ASN1Construction.primitive) {
        return Buffer.from(`clear:${quoteGserString(value.utf8String)}`, "utf-8");
    }
    if (value.tagNumber === ASN1UniversalType.sequence) {
        return Buffer.from(`encrypted:${encodeUserPwdEncrypted(ctx, value)}`, "utf-8");
    }
    throw new Error("Invalid LDAP UserPwd.");
}
