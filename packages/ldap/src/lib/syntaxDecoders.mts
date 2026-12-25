/**
 * Almost all IETF RFC 4517 syntaxes are supported here.
 * 
 * Teletex Terminal Identifier is an exception: it was deprecated from the X.500
 * specifications a long time ago. It's also very complicated to support.
 */
import type LDAPSyntaxDecoder from "./types/LDAPSyntaxDecoder.mjs";
import {
    ASN1Element,
    BERElement,
    ASN1TagClass,
    ASN1Construction,
    ASN1UniversalType,
    ObjectIdentifier,
    isNumericCharacter,
    isPrintableCharacter,
    isPrintableString,
    type OBJECT_IDENTIFIER,
    isIA5String,
    isDotDelimitedOID,
} from "@wildboar/asn1";
import {
    _encodePrintableString,
    _encodeNumericString,
    _encodeUTF8String,
    BER,
    _encodeIA5String,
    _encode_explicit,
    _encodeObjectIdentifier,
    _encodeInteger,
} from "@wildboar/asn1/functional";
import { decodeLDAPOIDText } from "./decodeLDAPOID.mjs";
import { lexSubtreeSpec, type ParsedRefinement } from "./lexSubtreeSpec.mjs";
import {
    DEFAULT_GUIDE_SUBSET,
    MAX_CRITERIA_DEPTH,
    parseEnhancedGuide,
    parseGuide,
    type ParsedCriteria,
} from "./parseGuide.mjs";
import type { InfoObjectClassName } from "./types/InfoObjectClassName.mjs";
import type { DescInfo } from "./types/DescInfo.mjs";
import type { LDAPSyntaxDecoderOptions } from "./types/LDAPSyntaxDecoderOptions.mjs";
import bytesToBuffer from "./utils/bytesToBuffer.mjs";
import validateTelephoneNumber from "./utils/validateTelephoneNumber.mjs";
import { validateFax } from "./utils/validateFax.mjs";
import { validateTelexNumber } from "./utils/validateTelexNumber.mjs";
import {
    expectGser,
    expectGserSpaces,
    readGserComponentList,
    readGserIdentifier,
    readGserInteger,
    readGserQuotedString,
    skipGserSpaces,
    type GserCursor,
} from "./utils/gser.mjs";
import {
    decodeCertificateAssertion,
    decodeCertificateListAssertion,
    decodeCertificateListExactAssertion,
    decodeGserCertificateAssertion,
} from "./utils/gserCertificateAssertion.mjs";
import { decodeAlgorithmIdentifier } from "./utils/gserAlgorithmIdentifier.mjs";
import {
    decodePwdAlphabet,
    decodePwdVocabulary,
    decodeUserPwd,
} from "./utils/gserPasswordPolicy.mjs";
import { Buffer } from "node:buffer";
import {
    decomposeRDN,
    AttributeTypeAndValue,
    rdnSequenceFromStringX520,
    _encode_DistinguishedName,
} from "@wildboar/dn";

const ASCII_HASH = 0x23;
const ASCII_SINGLE_QUOTE = 0x27;
const ASCII_ASTERISK = 0x2a;
const ASCII_HYPHEN = 0x2d;
const ASCII_BACKSLASH = 0x5c;
const ASCII_ZERO = 0x30;
const ASCII_ONE = 0x31;
const ASCII_NINE = 0x39;
const ASCII_UPPERCASE_A = 0x41;
const ASCII_UPPERCASE_B = 0x42;
const ASCII_UPPERCASE_F = 0x46;
const ASCII_LOWERCASE_A = 0x61;
const ASCII_LOWERCASE_B = 0x62;
const ASCII_LOWERCASE_F = 0x66;
const BIT_STRING_WRAPPER_LENGTH = 3; // Two quotes and a B suffix.
const POSTAL_ESCAPE_LENGTH = 3; // A backslash and two hexadecimal digits.
const POSTAL_DOLLAR_ESCAPE = "\\24";
const POSTAL_BACKSLASH_ESCAPE = "\\5C";
const POSTAL_BACKSLASH_ESCAPE_LOWERCASE = "\\5c";
const SUBSTRING_STAR_ESCAPE = "\\2A";
const SUBSTRING_STAR_ESCAPE_LOWERCASE = "\\2a";
const IA5_MAX_OCTET = 0x7f; // IA5String uses seven-bit ASCII.
const MAX_ALWAYS_SAFE_INTEGER_DIGITS = 15; // Every 15-digit integer fits in a safe JavaScript number.
const DECIMAL_RADIX = 10;
const ASCII_CASE_OFFSET = "a".charCodeAt(0) - "A".charCodeAt(0);
const UUID_TEXT_LENGTH = 36; // 8-4-4-4-12 hexadecimal digits and four hyphens.
const UUID_OCTET_LENGTH = 16;
const UUID_FIRST_HYPHEN_INDEX = 8;
const UUID_SECOND_HYPHEN_INDEX = 13;
const UUID_THIRD_HYPHEN_INDEX = 18;
const UUID_FOURTH_HYPHEN_INDEX = 23;
const BITS_PER_NIBBLE = 4;
const NO_HEX_DIGIT = -1;
const FIRST_SURROGATE = 0xd800;
const LAST_SURROGATE = 0xdfff;

function requireUnicodeString(value: string): string {
    for (const char of value) {
        const code = char.codePointAt(0)!;
        if (code >= FIRST_SURROGATE && code <= LAST_SURROGATE) {
            throw new Error("Invalid Unicode string.");
        }
    }
    return value;
}

/** Convert textual LDAP values to UTF-8, preserving octet inputs as-is. */
function toOctets(value: Uint8Array | string): Uint8Array {
    return typeof value === "string" ? Buffer.from(requireUnicodeString(value), "utf-8") : value;
}

/** Create an owned copy, encoding string input only once. */
function copyOctets(value: Uint8Array | string): Buffer<ArrayBuffer> {
    return typeof value === "string" ? Buffer.from(requireUnicodeString(value), "utf-8") : Buffer.from(value);
}

function toText(value: Uint8Array | string, encoding: "latin1" | "utf-8"): string {
    return typeof value === "string" ? requireUnicodeString(value) : bytesToBuffer(value).toString(encoding);
}

/** Read an ASCII syntax character without allocating a converted string. */
function codeUnit(value: Uint8Array | string, index: number): number {
    return typeof value === "string" ? value.charCodeAt(index) : value[index];
}

/** Slice a string or octet view without copying adjacent buffer bytes. */
function sliceLdapValue(
    value: Uint8Array | string,
    start: number,
    end?: number,
): Uint8Array | string {
    return typeof value === "string" ? value.slice(start, end) : value.subarray(start, end);
}

/** Validate an LDAP restricted string without converting byte input to text. */
function validateRestrictedString(
    value: Uint8Array | string,
    isValidCharacter: (character: number) => boolean,
    syntax: string,
): void {
    if (value.length === 0) {
        throw new Error(`LDAP ${syntax} must not be empty.`);
    }
    for (let i = 0; i < value.length; i++) {
        if (!isValidCharacter(codeUnit(value, i))) {
            throw new Error(`Invalid LDAP ${syntax} character.`);
        }
    }
}

export
const bitString: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    if (
        value.length < BIT_STRING_WRAPPER_LENGTH
        || codeUnit(value, 0) !== ASCII_SINGLE_QUOTE
        || codeUnit(value, value.length - 2) !== ASCII_SINGLE_QUOTE
        || (codeUnit(value, value.length - 1) !== ASCII_UPPERCASE_B
            && codeUnit(value, value.length - 1) !== ASCII_LOWERCASE_B)
    ) {
        throw new Error("Invalid LDAP Bit String.");
    }
    const bitLength = value.length - BIT_STRING_WRAPPER_LENGTH;
    for (let i = 0; i < bitLength; i++) {
        const digit = codeUnit(value, i + 1);
        if (digit !== ASCII_ZERO && digit !== ASCII_ONE) {
            throw new Error("Invalid LDAP Bit String digit.");
        }
    }
    const contents = new Uint8Array(1 + Math.ceil(bitLength / 8));
    contents[0] = (8 - (bitLength % 8)) % 8;
    for (let i = 0; i < bitLength; i++) {
        if (codeUnit(value, i + 1) === ASCII_ONE) {
            contents[1 + Math.floor(i / 8)] |= 0x80 >> (i % 8);
        }
    }
    const element = new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.bitString,
    );
    element.value = contents;
    return element;
};

/** Match an uppercase ASCII token using ABNF's case-insensitive rules. */
function matchesBooleanToken(value: Uint8Array | string, uppercase: string): boolean {
    if (value.length !== uppercase.length) {
        return false;
    }
    for (let i = 0; i < value.length; i++) {
        const letter = uppercase.charCodeAt(i);
        const octet = codeUnit(value, i);
        if (octet !== letter && octet !== letter + ASCII_CASE_OFFSET) {
            return false;
        }
    }
    return true;
}

export
const boolean_: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    const isTrue = matchesBooleanToken(value, "TRUE");
    if (!isTrue && !matchesBooleanToken(value, "FALSE")) {
        throw new Error("Invalid LDAP Boolean.");
    }
    return new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.boolean,
        isTrue,
    );
};

export
const countryString: LDAPSyntaxDecoder = (_desc, input, _options = {}): ASN1Element => {
    const value = toOctets(input);
    if (value.length !== 2) {
        throw new Error();
    }
    validateRestrictedString(value, isPrintableCharacter, "Country String");
    return new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.printableString,
        bytesToBuffer(value).toString("latin1"),
    );
};

function pdmToInt (pdm: string): number {
    switch (pdm.trim().toLowerCase()) {
        case ("any"): return 0;
        case ("mhs"): return 1;
        case ("physical"): return 2;
        case ("telex"): return 3;
        case ("teletex"): return 4;
        case ("g3fax"): return 5;
        case ("g4fax"): return 6;
        case ("ia5"): return 7;
        case ("videotex"): return 8;
        case ("telephone"): return 9;
        default: throw new Error();
    }
}

export
const deliveryMethod: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    const v = toText(value, "latin1");
    return BERElement.fromSequence(
        v
            .split("$")
            .map((line) => line.trim())
            .map(pdmToInt)
            .map((int) => new BERElement(
                ASN1TagClass.universal,
                ASN1Construction.primitive,
                ASN1UniversalType.integer,
                int,
            )),
    );
};

// 3.3.5. Delivery Method .....................................8

export
const directoryString: LDAPSyntaxDecoder = (_desc, input, _options = {}): ASN1Element => {
    if (input.length === 0) {
        throw new Error("LDAP Directory String must not be empty.");
    }
    const bytes = copyOctets(input);
    if (typeof input !== "string") {
        new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
    }
    const el = new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.utf8String,
    );
    el.value = bytes;
    return el;
};

// 3.3.7. DIT Content Rule Description ........................9
// 3.3.8. DIT Structure Rule Description .....................10
// 3.3.9. DN .................................................10

function explicit(tag: number, value: ASN1Element): BERElement {
    return new BERElement(ASN1TagClass.context, ASN1Construction.constructed, tag, value);
}

/** Decode the RFC 4512 `<oid>` rule, resolving descriptors in one namespace. */
function decodeSchemaOID(
    text: string,
    namespace: InfoObjectClassName,
    options: LDAPSyntaxDecoderOptions,
): OBJECT_IDENTIFIER {
    if (/^[A-Za-z][A-Za-z0-9-]*$/.test(text)) {
        const resolved = options.resolveOID?.(text, namespace);
        if (!ObjectIdentifier.isOID(resolved)) {
            throw new Error(`unknown or ambiguous ${namespace} descriptor`);
        }
        return resolved;
    }
    if (!isDotDelimitedOID(text)) {
        throw new Error(`invalid ${namespace} identifier`);
    }
    return decodeLDAPOIDText(text);
}

function encodeCriteria(
    criteria: ParsedCriteria,
    options: LDAPSyntaxDecoderOptions,
    depth: number = 1,
): BERElement {
    // The parser limits nesting in the text, but operator precedence can nest
    // the ASN.1 value further without any parentheses.
    if (depth > MAX_CRITERIA_DEPTH) {
        throw new Error("guide criteria nesting too deep");
    }
    if ("attributeType" in criteria) {
        const { attributeType, matchTypeIndex } = criteria;
        const identifier = decodeSchemaOID(attributeType, "ATTRIBUTE", options);
        return explicit(0, explicit(matchTypeIndex, _encodeObjectIdentifier(identifier, BER)));
    }
    if ("not" in criteria) {
        return explicit(3, encodeCriteria(criteria.not, options, depth + 1));
    }
    const isAnd = ("and" in criteria);
    const operands = isAnd ? criteria.and : criteria.or;
    return explicit(
        isAnd ? 1 : 2,
        BERElement.fromSetOf(operands.map((c) => encodeCriteria(c, options, depth + 1))),
    );
}

/**
 * @summary Decode the Enhanced Guide syntax
 * @description
 *
 * This is defined in
 * [IETF RFC 4517](https://datatracker.ietf.org/doc/html/rfc4517#section-3.3.10),
 * Section 3.3.10.
 *
 * LDAP values look like this:
 *
 * ```text
 * person#(sn$EQ)#oneLevel
 * ```
 *
 * The corresponding X.500 directory syntax, from ITU-T Recommendation X.520, is:
 *
 * ```asn1
 * EnhancedGuide ::= SEQUENCE {
 *   objectClass  [0]  OBJECT-CLASS.&id,
 *   criteria     [1]  Criteria,
 *   subset       [2]  INTEGER {
 *     baseObject   (0),
 *     oneLevel     (1),
 *     wholeSubtree (2)} DEFAULT oneLevel,
 *   ... }
 * ```
 *
 * Descriptors require `options.resolveOID`, which is called with the
 * `OBJECT-CLASS` and `ATTRIBUTE` namespaces. Criteria that are nested more
 * deeply than this package permits in a filter are rejected.
 */
export
const enhancedGuide: LDAPSyntaxDecoder = (_desc, value, options = {}): ASN1Element => {
    const { objectClass, criteria, subset } = parseEnhancedGuide(toText(value, "latin1"));
    return BERElement.fromSequence([
        explicit(0, _encodeObjectIdentifier(decodeSchemaOID(objectClass, "OBJECT-CLASS", options), BER)),
        explicit(1, encodeCriteria(criteria, options)),
        (subset === DEFAULT_GUIDE_SUBSET)
            ? undefined
            : explicit(2, _encodeInteger(subset, BER)),
    ]);
};

/**
 * RFC 4517 facsimile parameters and their G3FacsimileNonBasicParameters bits.
 * Names are matched case-insensitively.
 */
const FAX_PARAMETER_BIT: Record<string, number> = {
    twodimensional: 8,
    fineresolution: 9,
    unlimitedlength: 20,
    b4length: 21,
    a3width: 22,
    b4width: 23,
    uncompressed: 30,
};

/**
 * @summary Decode the Facsimile Telephone Number syntax
 * @description
 *
 * This is defined in
 * [IETF RFC 4517](https://datatracker.ietf.org/doc/html/rfc4517#section-3.3.11),
 * Section 3.3.11.
 *
 * LDAP values look like this:
 *
 * ```text
 * +1 512 315 0280$twoDimensional$fineResolution
 * ```
 *
 * The telephone number uses the Telephone Number syntax. Each `$`-separated
 * parameter name sets the corresponding `G3FacsimileNonBasicParameters` bit.
 * Other G3 bits cannot be represented in this syntax.
 *
 * The corresponding X.500 directory syntax, from ITU-T Recommendation X.520,
 * is:
 *
 * ```asn1
 * FacsimileTelephoneNumber ::= SEQUENCE {
 *   telephoneNumber  TelephoneNumber,
 *   parameters       G3FacsimileNonBasicParameters OPTIONAL,
 *   ... }
 * ```
 */
export
const facsimileTelephoneNumber: LDAPSyntaxDecoder = (desc, value, options = {}): ASN1Element => {
    const str = toText(value, "latin1");
    const separator = str.indexOf("$");
    const number = separator === -1 ? str : str.slice(0, separator);
    const tel = telephoneNumber(desc, number, options);
    if (separator === -1) {
        return BERElement.fromSequence([ tel ]);
    }
    let highest = -1;
    const bits = new Uint8ClampedArray(31);
    let start = separator + 1;
    while (start <= str.length) {
        const next = str.indexOf("$", start);
        const end = next === -1 ? str.length : next;
        if (end === start) {
            throw new Error("Invalid LDAP Facsimile Telephone Number parameter.");
        }
        const bit = FAX_PARAMETER_BIT[str.slice(start, end).toLowerCase()];
        if (bit === undefined) {
            throw new Error("Unknown LDAP Facsimile Telephone Number parameter.");
        }
        bits[bit] = 1;
        if (bit > highest) {
            highest = bit;
        }
        if (next === -1) {
            break;
        }
        start = next + 1;
    }
    const parameters = new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.bitString,
        new Uint8ClampedArray(bits.subarray(0, highest + 1)),
    );
    return BERElement.fromSequence([ tel, parameters ]);
};

/**
 * @summary Decode the Fax syntax
 * @description
 *
 * This is defined in
 * [IETF RFC 4517](https://datatracker.ietf.org/doc/html/rfc4517#section-3.3.12),
 * Section 3.3.12. LDAP values are the BER encoding of a Group 3 facsimile
 * body part, not a telephone number.
 *
 * The corresponding ASN.1, assuming `EXPLICIT TAGS` for the outer choice, is:
 *
 * ```asn1
 * Fax ::= CHOICE {
 *   g3-facsimile  [3] G3FacsimileBodyPart }
 *
 * G3FacsimileBodyPart ::= SEQUENCE {
 *   parameters  G3FacsimileParameters,
 *   data        G3FacsimileData }
 *
 * G3FacsimileParameters ::= SET {
 *   number-of-pages        [0] INTEGER OPTIONAL,
 *   non-basic-parameters   [1] G3FacsimileNonBasicParameters OPTIONAL }
 *
 * G3FacsimileData ::= SEQUENCE OF BIT STRING
 *
 * G3FacsimileNonBasicParameters ::= BIT STRING
 * ```
 *
 * `G3FacsimileParameters` SET tags follow X.420 implicit tagging. This decoder
 * consumes one BER value with `fromBytes()` and checks tags and construction;
 * it does not decode BIT STRING contents.
 */
export
const fax: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    const bytes = toOctets(value);
    const el = new BERElement();
    if (el.fromBytes(bytes) !== bytes.length) {
        throw new Error("Trailing bytes after BER value.");
    }
    validateFax(el);
    return el;
};

export
const generalizedTime: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    const el = new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.generalizedTime,
    );
    el.value = copyOctets(value);
    return el;
};

/**
 * @summary Decode the Guide syntax
 * @description
 *
 * This is defined in
 * [IETF RFC 4517](https://datatracker.ietf.org/doc/html/rfc4517#section-3.3.14),
 * Section 3.3.14. It is obsolete: new attribute types should use the Enhanced
 * Guide syntax instead.
 *
 * LDAP values look like this:
 *
 * ```text
 * person#sn$EQ|(cn$SUBSTR&!title$EQ)
 * ```
 *
 * The corresponding X.500 directory syntax, from ITU-T Recommendation X.520, is:
 *
 * ```asn1
 * Guide ::= SET {
 *   objectClass  [0]  OBJECT-CLASS.&id OPTIONAL,
 *   criteria     [1]  Criteria,
 *   ... }
 * ```
 *
 * Descriptors require `options.resolveOID`, which is called with the
 * `OBJECT-CLASS` and `ATTRIBUTE` namespaces. Criteria that are nested more
 * deeply than this package permits in a filter are rejected.
 */
export
const guide: LDAPSyntaxDecoder = (_desc, value, options = {}): ASN1Element => {
    const { objectClass, criteria } = parseGuide(toText(value, "latin1"));
    return BERElement.fromSet([
        (objectClass === undefined)
            ? undefined
            : explicit(0, _encodeObjectIdentifier(decodeSchemaOID(objectClass, "OBJECT-CLASS", options), BER)),
        explicit(1, encodeCriteria(criteria, options)),
    ]);
};

export
const ia5String: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    const bytes = copyOctets(value);
    for (const octet of bytes) {
        if (octet > IA5_MAX_OCTET) {
            throw new Error("Invalid LDAP IA5 String.");
        }
    }
    const el = new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.ia5String,
    );
    el.value = bytes;
    return el;
};

export
const integer: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    // RFC 4517 permits "0", or an optional minus and a nonzero digit followed by digits.
    const negative = codeUnit(value, 0) === ASCII_HYPHEN;
    const digitStart = negative ? 1 : 0;
    if (
        value.length === digitStart
        || (codeUnit(value, digitStart) === ASCII_ZERO && (negative || value.length - digitStart !== 1))
    ) {
        throw new Error("Invalid LDAP Integer.");
    }
    for (let i = digitStart; i < value.length; i++) {
        if (codeUnit(value, i) < ASCII_ZERO || codeUnit(value, i) > ASCII_NINE) {
            throw new Error("Invalid LDAP Integer.");
        }
    }
    const str = typeof value === "string" ? value : bytesToBuffer(value).toString("latin1");
    const v = (value.length - digitStart <= MAX_ALWAYS_SAFE_INTEGER_DIGITS)
        ? Number.parseInt(str, DECIMAL_RADIX)
        : BigInt(str);
    return new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.integer,
        v,
    );
};

export
const jpeg: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    const el = new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.octetString,
    );
    el.value = copyOctets(value);
    return el;
};

// 3.3.18. LDAP Syntax Description ...........................16
// 3.3.19. Matching Rule Description .........................16
// 3.3.20. Matching Rule Use Description .....................17
// 3.3.22. Name Form Description .............................18
// 3.3.23. Numeric String ....................................18

export
const numericString: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    validateRestrictedString(value, isNumericCharacter, "Numeric String");
    const el = new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.numericString,
    );
    if (typeof value !== "string") {
        el.value = new Uint8Array(value);
    } else {
        el.numericString = value;
    }
    return el;
};

// 3.3.24. Object Class Description ..........................18

export
const octetString: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    const el = new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.octetString,
    );
    el.value = copyOctets(value);
    return el;
};

/**
 * Decode an RFC 4517 OID syntax value.
 *
 * Descriptor-form values require `options.resolveOID`. The generic OID
 * syntax does not identify a schema namespace, so the resolver is called
 * without one.
 */
export
const oid: LDAPSyntaxDecoder = (_desc, value, options = {}): ASN1Element => {
    const text = typeof value === "string"
        ? value
        : bytesToBuffer(value).toString("latin1")
        ;
    let identifier: OBJECT_IDENTIFIER;
    if (/^[A-Za-z]/.test(text)) {
        if (/[^A-Za-z0-9-]/.test(text)) {
            throw new Error("Invalid LDAP OID descriptor.");
        }
        if (!options.resolveOID) {
            throw new Error("An LDAP OID descriptor requires a schema resolver.");
        }
        const resolved = options.resolveOID(text);
        if (!ObjectIdentifier.isOID(resolved)) {
            throw new Error("Unknown or ambiguous LDAP OID descriptor.");
        }
        identifier = resolved;
    } else {
        identifier = decodeLDAPOIDText(text);
    }
    return new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.objectIdentifier,
        identifier,
    );
};

// 3.3.27. Other Mailbox .....................................20

export
const otherMailbox: LDAPSyntaxDecoder = (_desc, input, _options = {}): ASN1Element => {
    const value = toText(input, "latin1");
    const separator = value.indexOf("$");
    if (separator <= 0) {
        throw new Error("LDAP Other Mailbox requires a nonempty type and a separator.");
    }
    const mailboxType = value.slice(0, separator);
    if (!isPrintableString(mailboxType)) {
        throw new Error("Invalid LDAP Other Mailbox type.");
    }
    for (let i = separator + 1; i < value.length; i++) {
        if (value.charCodeAt(i) > IA5_MAX_OCTET) {
            throw new Error("Invalid LDAP Other Mailbox IA5 string.");
        }
    }
    const mailbox = value.slice(separator + 1);
    return BERElement.fromSequence([
        new BERElement(
            ASN1TagClass.universal,
            ASN1Construction.primitive,
            ASN1UniversalType.printableString,
            mailboxType,
        ),
        new BERElement(
            ASN1TagClass.universal,
            ASN1Construction.primitive,
            ASN1UniversalType.ia5String,
            mailbox,
        ),
    ]);
};

function decodePostalLine(encoded: string): string {
    let escapeAt = encoded.indexOf("\\");
    if (escapeAt === -1) {
        return encoded;
    }
    let line = "";
    let start = 0;
    while (escapeAt !== -1) {
        line += encoded.slice(start, escapeAt);
        const escape = encoded.slice(escapeAt, escapeAt + POSTAL_ESCAPE_LENGTH);
        if (escape === POSTAL_DOLLAR_ESCAPE) {
            line += "$";
        } else if (escape === POSTAL_BACKSLASH_ESCAPE || escape === POSTAL_BACKSLASH_ESCAPE_LOWERCASE) {
            line += "\\";
        } else {
            throw new Error("Invalid LDAP Postal Address escape.");
        }
        start = escapeAt + POSTAL_ESCAPE_LENGTH;
        escapeAt = encoded.indexOf("\\", start);
    }
    return line + encoded.slice(start);
}

export
const postalAddress: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    const str = typeof value === "string"
        ? requireUnicodeString(value)
        : new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(value);
    const lines: ASN1Element[] = [];
    let start = 0;
    while (true) {
        const separator = str.indexOf("$", start);
        const end = separator === -1 ? str.length : separator;
        if (end === start) {
            throw new Error("LDAP Postal Address lines must not be empty.");
        }
        const line = decodePostalLine(str.slice(start, end));
        lines.push(new BERElement(
            ASN1TagClass.universal,
            ASN1Construction.primitive,
            ASN1UniversalType.utf8String,
            line,
        ));
        if (separator === -1) {
            break;
        }
        start = separator + 1;
    }
    return BERElement.fromSequence(lines);
};

export
const printableString: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    validateRestrictedString(value, isPrintableCharacter, "Printable String");
    const el = new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.printableString,
    );
    if (typeof value !== "string") {
        el.value = new Uint8Array(value);
    } else {
        el.printableString = value;
    }
    return el;
};

/**
 * @summary Decode the Substring Assertion syntax
 * @description
 *
 * This is defined in
 * [IETF RFC 4517](https://datatracker.ietf.org/doc/html/rfc4517#section-3.3.30),
 * Section 3.3.30. It is used only as an extensibleMatch assertion syntax,
 * not as an attribute syntax or in a SubstringFilter.
 *
 * LDAP values look like this:
 *
 * ```text
 * Sam*J*Part
 * ```
 *
 * Unescaped `*` separates `initial`, `any`, and `final`. `*` and `\` in a
 * substring are escaped as `\2A` and `\5C`. Zero-length substrings are not
 * permitted; a value must contain at least one `*`.
 *
 * The corresponding X.500 directory syntax, from ITU-T Recommendation X.520,
 * is:
 *
 * ```asn1
 * SubstringAssertion ::= SEQUENCE OF CHOICE {
 *   initial  [0]  UnboundedDirectoryString,
 *   any      [1]  UnboundedDirectoryString,
 *   final    [2]  UnboundedDirectoryString,
 *     -- at most one initial and one final component
 *   control       Attribute{{SupportedAttributes}},
 *   ... }
 * ```
 */
export
const substringAssertion: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    const str = typeof value === "string"
        ? requireUnicodeString(value)
        : new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(value);
    const pieces: string[] = [];
    let current = "";
    let sawAsterisk = false;
    for (let i = 0; i < str.length; ) {
        const code = str.charCodeAt(i);
        if (code === ASCII_ASTERISK) {
            pieces.push(current);
            current = "";
            sawAsterisk = true;
            i++;
            continue;
        }
        if (code === ASCII_BACKSLASH) {
            const escape = str.slice(i, i + POSTAL_ESCAPE_LENGTH);
            if (escape === SUBSTRING_STAR_ESCAPE || escape === SUBSTRING_STAR_ESCAPE_LOWERCASE) {
                current += "*";
            } else if (escape === POSTAL_BACKSLASH_ESCAPE || escape === POSTAL_BACKSLASH_ESCAPE_LOWERCASE) {
                current += "\\";
            } else {
                throw new Error("Invalid LDAP Substring Assertion escape.");
            }
            i += POSTAL_ESCAPE_LENGTH;
            continue;
        }
        const point = str.codePointAt(i)!;
        current += String.fromCodePoint(point);
        i += point > 0xffff ? 2 : 1;
    }
    pieces.push(current);
    if (!sawAsterisk) {
        throw new Error("LDAP Substring Assertion requires an asterisk.");
    }
    const components: BERElement[] = [];
    const last = pieces.length - 1;
    if (pieces[0].length > 0) {
        components.push(explicit(0, _encodeUTF8String(pieces[0], BER)));
    }
    for (let i = 1; i < last; i++) {
        if (pieces[i].length === 0) {
            throw new Error("LDAP Substring Assertion substrings must not be empty.");
        }
        components.push(explicit(1, _encodeUTF8String(pieces[i], BER)));
    }
    if (pieces[last].length > 0) {
        components.push(explicit(2, _encodeUTF8String(pieces[last], BER)));
    }
    return BERElement.fromSequence(components);
};

export
const telephoneNumber: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    validateTelephoneNumber(value);
    return printableString(_desc, value, _options);
};

// 3.3.32. Teletex Terminal Identifier .......................23

/**
 * @summary Decode the Telex Number syntax
 * @description
 *
 * This is defined in
 * [IETF RFC 4517](https://datatracker.ietf.org/doc/html/rfc4517#section-3.3.33),
 * Section 3.3.33.
 *
 * LDAP values look like this:
 *
 * ```text
 * 12345$023$ANSWERB
 * ```
 *
 * Each `$`-separated field is a PrintableString. The corresponding X.520
 * type constrains their lengths to 1..14, 1..4, and 1..8 respectively.
 *
 * The corresponding X.500 directory syntax, from ITU-T Recommendation X.520,
 * is:
 *
 * ```asn1
 * TelexNumber ::= SEQUENCE {
 *   telexNumber  PrintableString(SIZE (1..ub-telex-number)),
 *   countryCode  PrintableString(SIZE (1..ub-country-code)),
 *   answerback   PrintableString(SIZE (1..ub-answerback)),
 *   ... }
 * ```
 */
export
const telexNumber: LDAPSyntaxDecoder = (desc, value, options = {}): ASN1Element => {
    const str = toText(value, "latin1");
    const first = str.indexOf("$");
    const last = str.lastIndexOf("$");
    if (first < 0 || first === last || str.indexOf("$", first + 1) !== last) {
        throw new Error("Invalid LDAP Telex Number.");
    }
    const actualNumber = str.slice(0, first);
    const countryCode = str.slice(first + 1, last);
    const answerback = str.slice(last + 1);
    validateTelexNumber(actualNumber, countryCode, answerback);
    return BERElement.fromSequence([
        printableString(desc, actualNumber, options),
        printableString(desc, countryCode, options),
        printableString(desc, answerback, options),
    ]);
};

export
const utcTime: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    const el = new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.utcTime,
    );
    el.value = copyOctets(value);
    return el;
};

/** Convert an ASCII hexadecimal digit to its value, or NO_HEX_DIGIT. */
function hexDigitValue(char: number): number {
    if (char >= ASCII_ZERO && char <= ASCII_NINE)
        return char - ASCII_ZERO;
    if (char >= ASCII_UPPERCASE_A && char <= ASCII_UPPERCASE_F)
        return char - ASCII_UPPERCASE_A + DECIMAL_RADIX;
    if (char >= ASCII_LOWERCASE_A && char <= ASCII_LOWERCASE_F)
        return char - ASCII_LOWERCASE_A + DECIMAL_RADIX;
    return NO_HEX_DIGIT;
}

/**
 * Specified in IETF RFC 4530: https://datatracker.ietf.org/doc/html/rfc4530
 *
 * @param value
 * @returns
 */
export
const uuid: LDAPSyntaxDecoder = (_desc, input, _options = {}): ASN1Element => {
    if (input.length !== UUID_TEXT_LENGTH) {
        throw new Error("Invalid LDAP UUID length.");
    }
    const octets = new Uint8Array(UUID_OCTET_LENGTH);
    let outputIndex = 0;
    let highNibble = NO_HEX_DIGIT;
    for (let i = 0; i < UUID_TEXT_LENGTH; i++) {
        const char = codeUnit(input, i);
        if (
            i === UUID_FIRST_HYPHEN_INDEX
            || i === UUID_SECOND_HYPHEN_INDEX
            || i === UUID_THIRD_HYPHEN_INDEX
            || i === UUID_FOURTH_HYPHEN_INDEX
        ) {
            if (char !== ASCII_HYPHEN)
                throw new Error("Invalid LDAP UUID format.");
            continue;
        }
        const digit = hexDigitValue(char);
        if (digit === NO_HEX_DIGIT)
            throw new Error("Invalid LDAP UUID format.");
        if (highNibble === NO_HEX_DIGIT) {
            highNibble = digit << BITS_PER_NIBBLE;
        } else {
            octets[outputIndex++] = highNibble | digit;
            highNibble = NO_HEX_DIGIT;
        }
    }
    const element = new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.octetString,
    );
    element.value = octets;
    return element;
};

// These RFC 4523 syntaxes contain one BER value. Parsing is not certificate
// schema, signature, or trust validation.
function decodeSingleBER (value: Uint8Array | string): ASN1Element {
    const bytes = toOctets(value);
    const el = new BERElement();
    // String conversion owns its buffer; byte inputs belong to the caller.
    if (el.fromBytes(bytes, typeof value === "string") !== bytes.length) {
        throw new Error("Trailing bytes after BER value.");
    }
    return el;
}

export
const certificate: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    return decodeSingleBER(value);
};

export
const certificateList: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    return decodeSingleBER(value);
};

export
const certificatePair: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    return decodeSingleBER(value);
};

export
const supportedAlgorithm: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    return decodeSingleBER(value);
};

/**
 * @summary Decode the CertificateExactAssertion syntax
 * @description
 *
 * This is defined in
 * [IETF RFC 4523](https://datatracker.ietf.org/doc/html/rfc4523#section-2.5),
 * Section 2.5. LDAP values use GSER
 * ([RFC 3641](https://datatracker.ietf.org/doc/html/rfc3641)) with the
 * `RDNSequence` encoding from
 * [RFC 3642](https://datatracker.ietf.org/doc/html/rfc3642#section-6).
 *
 * LDAP values look like this:
 *
 * ```text
 * { serialNumber 5, issuer rdnSequence:"CN=CA,C=US" }
 * ```
 *
 * The corresponding X.509 type is:
 *
 * ```asn1
 * CertificateExactAssertion ::= SEQUENCE {
 *   serialNumber  CertificateSerialNumber,
 *   issuer        Name,
 *   ... }
 * ```
 */
function decodeGserCertificateExactAssertion(
    desc: DescInfo,
    c: GserCursor,
    options: LDAPSyntaxDecoderOptions,
): ASN1Element {
    skipGserSpaces(c);
    expectGser(c, "{", "CertificateExactAssertion");
    skipGserSpaces(c);
    if (readGserIdentifier(c) !== "serialNumber") {
        throw new Error("Invalid CertificateExactAssertion serialNumber.");
    }
    expectGserSpaces(c, "serialNumber");
    const serial = integer(desc, readGserInteger(c), options);
    skipGserSpaces(c);
    expectGser(c, ",", "CertificateExactAssertion");
    skipGserSpaces(c);
    if (readGserIdentifier(c) !== "issuer") {
        throw new Error("Invalid CertificateExactAssertion issuer.");
    }
    expectGserSpaces(c, "issuer");
    if (readGserIdentifier(c) !== "rdnSequence") {
        throw new Error("Invalid CertificateExactAssertion Name.");
    }
    expectGser(c, ":", "CertificateExactAssertion Name");
    const issuer = dn(desc, readGserQuotedString(c), options);
    skipGserSpaces(c);
    expectGser(c, "}", "CertificateExactAssertion");
    return BERElement.fromSequence([ serial, issuer ]);
}

function implicitContext(tag: number, el: ASN1Element): BERElement {
    const wrapped = new BERElement(ASN1TagClass.context, el.construction, tag);
    wrapped.value = Buffer.from(el.value);
    return wrapped;
}

export
const certificateExactAssertion: LDAPSyntaxDecoder = (desc, value, options = {}): ASN1Element => {
    const cursor: GserCursor = { text: toText(value, "utf-8"), i: 0 };
    const decoded = decodeGserCertificateExactAssertion(desc, cursor, options);
    skipGserSpaces(cursor);
    if (cursor.i !== cursor.text.length) {
        throw new Error("Trailing bytes after CertificateExactAssertion.");
    }
    return decoded;
};

function certificateAssertionDecoders(
    desc: DescInfo,
    options: LDAPSyntaxDecoderOptions,
) {
    return {
        desc,
        options,
        integer,
        oid,
        dn,
        utcTime,
        generalizedTime,
        ia5String,
        directoryString,
    };
}

/**
 * @summary Decode the CertificateAssertion syntax
 * @description
 *
 * This is defined in
 * [IETF RFC 4523](https://datatracker.ietf.org/doc/html/rfc4523#section-2.6),
 * Section 2.6. LDAP values use GSER
 * ([RFC 3641](https://datatracker.ietf.org/doc/html/rfc3641)) with the
 * equivalent ABNF in Appendix A.2. `Name` uses the `RDNSequence` encoding from
 * [RFC 3642](https://datatracker.ietf.org/doc/html/rfc3642#section-6).
 *
 * LDAP values look like this:
 *
 * ```text
 * { serialNumber 5, issuer rdnSequence:"CN=CA,C=US", keyUsage { digitalSignature } }
 * ```
 *
 * The corresponding X.509 type is:
 *
 * ```asn1
 * CertificateAssertion ::= SEQUENCE {
 *   serialNumber            [0]  CertificateSerialNumber OPTIONAL,
 *   issuer                  [1]  Name OPTIONAL,
 *   subjectKeyIdentifier    [2]  SubjectKeyIdentifier OPTIONAL,
 *   authorityKeyIdentifier  [3]  AuthorityKeyIdentifier OPTIONAL,
 *   certificateValid        [4]  Time OPTIONAL,
 *   privateKeyValid         [5]  GeneralizedTime OPTIONAL,
 *   subjectPublicKeyAlgID   [6]  OBJECT IDENTIFIER OPTIONAL,
 *   keyUsage                [7]  KeyUsage OPTIONAL,
 *   subjectAltName          [8]  AltNameType OPTIONAL,
 *   policy                  [9]  CertPolicySet OPTIONAL,
 *   pathToName              [10] Name OPTIONAL,
 *   subject                 [11] Name OPTIONAL,
 *   nameConstraints         [12] NameConstraintsSyntax OPTIONAL,
 *   ... }
 * ```
 */
export
const certificateAssertion: LDAPSyntaxDecoder = (desc, value, options = {}): ASN1Element => {
    return decodeCertificateAssertion(certificateAssertionDecoders(desc, options), toText(value, "utf-8"));
};

/**
 * @summary Decode the CertificatePairExactAssertion syntax
 * @description
 *
 * This is defined in
 * [IETF RFC 4523](https://datatracker.ietf.org/doc/html/rfc4523#section-2.7),
 * Section 2.7. LDAP values use GSER
 * ([RFC 3641](https://datatracker.ietf.org/doc/html/rfc3641)) with the
 * equivalent ABNF in Appendix A.3. At least one of
 * `issuedToThisCAAssertion` and `issuedByThisCAAssertion` must be present.
 *
 * LDAP values look like this:
 *
 * ```text
 * { issuedToThisCAAssertion { serialNumber 5, issuer rdnSequence:"CN=CA,C=US" } }
 * ```
 *
 * The corresponding X.509 type is:
 *
 * ```asn1
 * CertificatePairExactAssertion ::= SEQUENCE {
 *   issuedToThisCAAssertion  [0]  CertificateExactAssertion OPTIONAL,
 *   issuedByThisCAAssertion  [1]  CertificateExactAssertion OPTIONAL,
 *   ... }
 *   (WITH COMPONENTS { ..., issuedToThisCAAssertion  PRESENT } |
 *    WITH COMPONENTS { ..., issuedByThisCAAssertion  PRESENT } )
 * ```
 */
export
const certificatePairExactAssertion: LDAPSyntaxDecoder = (desc, value, options = {}): ASN1Element => {
    const cursor: GserCursor = { text: toText(value, "utf-8"), i: 0 };
    let issuedTo: ASN1Element | undefined;
    let issuedBy: ASN1Element | undefined;
    readGserComponentList(cursor, "CertificatePairExactAssertion", [
        {
            id: "issuedToThisCAAssertion",
            read: (c) => { issuedTo = decodeGserCertificateExactAssertion(desc, c, options); },
        },
        {
            id: "issuedByThisCAAssertion",
            read: (c) => { issuedBy = decodeGserCertificateExactAssertion(desc, c, options); },
        },
    ]);
    skipGserSpaces(cursor);
    if (cursor.i !== cursor.text.length) {
        throw new Error("Trailing bytes after CertificatePairExactAssertion.");
    }
    if (!issuedTo && !issuedBy) {
        throw new Error("Invalid CertificatePairExactAssertion.");
    }
    const components: ASN1Element[] = [];
    if (issuedTo) {
        components.push(implicitContext(0, issuedTo));
    }
    if (issuedBy) {
        components.push(implicitContext(1, issuedBy));
    }
    return BERElement.fromSequence(components);
};

/**
 * @summary Decode the CertificatePairAssertion syntax
 * @description
 *
 * This is defined in
 * [IETF RFC 4523](https://datatracker.ietf.org/doc/html/rfc4523#section-2.8),
 * Section 2.8. LDAP values use GSER
 * ([RFC 3641](https://datatracker.ietf.org/doc/html/rfc3641)) with the
 * equivalent ABNF in Appendix A.4. At least one of
 * `issuedToThisCAAssertion` and `issuedByThisCAAssertion` must be present.
 *
 * LDAP values look like this:
 *
 * ```text
 * { issuedToThisCAAssertion { serialNumber 5, keyUsage { digitalSignature } } }
 * ```
 *
 * The corresponding X.509 type is:
 *
 * ```asn1
 * CertificatePairAssertion ::= SEQUENCE {
 *   issuedToThisCAAssertion  [0]  CertificateAssertion OPTIONAL,
 *   issuedByThisCAAssertion  [1]  CertificateAssertion OPTIONAL,
 *   ... }
 *   (WITH COMPONENTS {..., issuedToThisCAAssertion  PRESENT } |
 *    WITH COMPONENTS {..., issuedByThisCAAssertion  PRESENT } )
 * ```
 */
export
const certificatePairAssertion: LDAPSyntaxDecoder = (desc, value, options = {}): ASN1Element => {
    const ctx = certificateAssertionDecoders(desc, options);
    const cursor: GserCursor = { text: toText(value, "utf-8"), i: 0 };
    let issuedTo: ASN1Element | undefined;
    let issuedBy: ASN1Element | undefined;
    readGserComponentList(cursor, "CertificatePairAssertion", [
        {
            id: "issuedToThisCAAssertion",
            read: (c) => { issuedTo = decodeGserCertificateAssertion(ctx, c); },
        },
        {
            id: "issuedByThisCAAssertion",
            read: (c) => { issuedBy = decodeGserCertificateAssertion(ctx, c); },
        },
    ]);
    skipGserSpaces(cursor);
    if (cursor.i !== cursor.text.length) {
        throw new Error("Trailing bytes after CertificatePairAssertion.");
    }
    if (!issuedTo && !issuedBy) {
        throw new Error("Invalid CertificatePairAssertion.");
    }
    const components: ASN1Element[] = [];
    if (issuedTo) {
        components.push(implicitContext(0, issuedTo));
    }
    if (issuedBy) {
        components.push(implicitContext(1, issuedBy));
    }
    return BERElement.fromSequence(components);
};

/**
 * @summary Decode the CertificateListExactAssertion syntax
 * @description
 *
 * This is defined in
 * [IETF RFC 4523](https://datatracker.ietf.org/doc/html/rfc4523#section-2.9),
 * Section 2.9. LDAP values use GSER
 * ([RFC 3641](https://datatracker.ietf.org/doc/html/rfc3641)) with the
 * equivalent ABNF in Appendix A.5. `Name` and
 * `RelativeDistinguishedName` use the encodings from
 * [RFC 3642](https://datatracker.ietf.org/doc/html/rfc3642#section-6).
 *
 * LDAP values look like this:
 *
 * ```text
 * { issuer rdnSequence:"CN=CA,C=US", thisUpdate utcTime:"260102030405Z" }
 * ```
 *
 * The corresponding X.509 type is:
 *
 * ```asn1
 * CertificateListExactAssertion ::= SEQUENCE {
 *   issuer             Name,
 *   thisUpdate         Time,
 *   distributionPoint  DistributionPointName OPTIONAL }
 * ```
 */
export
const certificateListExactAssertion: LDAPSyntaxDecoder = (desc, value, options = {}): ASN1Element => {
    return decodeCertificateListExactAssertion({
        desc,
        options,
        integer,
        oid,
        dn,
        utcTime,
        generalizedTime,
        ia5String,
        directoryString,
        rdn,
    }, toText(value, "utf-8"));
};

/**
 * @summary Decode the CertificateListAssertion syntax
 * @description
 *
 * This is defined in
 * [IETF RFC 4523](https://datatracker.ietf.org/doc/html/rfc4523#section-2.10),
 * Section 2.10. LDAP values use GSER
 * ([RFC 3641](https://datatracker.ietf.org/doc/html/rfc3641)) with the
 * equivalent ABNF in Appendix A.6. `Name` and
 * `RelativeDistinguishedName` use the encodings from
 * [RFC 3642](https://datatracker.ietf.org/doc/html/rfc3642#section-6).
 *
 * LDAP values look like this:
 *
 * ```text
 * { issuer rdnSequence:"CN=CA,C=US", minCRLNumber 1, reasonFlags { keyCompromise } }
 * ```
 *
 * The corresponding X.509 type is:
 *
 * ```asn1
 * CertificateListAssertion ::= SEQUENCE {
 *   issuer                       Name                   OPTIONAL,
 *   minCRLNumber            [0]  CRLNumber              OPTIONAL,
 *   maxCRLNumber            [1]  CRLNumber              OPTIONAL,
 *   reasonFlags                  ReasonFlags            OPTIONAL,
 *   dateAndTime                  Time                   OPTIONAL,
 *   distributionPoint       [2]  DistributionPointName  OPTIONAL,
 *   authorityKeyIdentifier  [3]  AuthorityKeyIdentifier OPTIONAL,
 *   ... }
 * ```
 */
export
const certificateListAssertion: LDAPSyntaxDecoder = (desc, value, options = {}): ASN1Element => {
    return decodeCertificateListAssertion({
        desc,
        options,
        integer,
        oid,
        dn,
        utcTime,
        generalizedTime,
        ia5String,
        directoryString,
        rdn,
    }, toText(value, "utf-8"));
};

/**
 * @summary Decode the AlgorithmIdentifier syntax
 * @description
 *
 * This is defined in
 * [IETF RFC 4523](https://datatracker.ietf.org/doc/html/rfc4523#section-2.11),
 * Section 2.11. LDAP values use GSER
 * ([RFC 3641](https://datatracker.ietf.org/doc/html/rfc3641)) with the
 * equivalent ABNF in Appendix A.7. `parameters` is the GSER encoding of the
 * type identified by `algorithm`. Structured parameter types from
 * X.509 AlgorithmObjectIdentifiers are supported, except `rSASSA-PSS`
 * (its PARMS nest another `AlgorithmIdentifier`).
 *
 * LDAP values look like this:
 *
 * ```text
 * { algorithm 1.2.840.10040.4.1, parameters { p 1, q 2, g 3 } }
 * ```
 *
 * The corresponding X.509 type is:
 *
 * ```asn1
 * AlgorithmIdentifier{ALGORITHM:SupportedAlgorithms} ::= SEQUENCE {
 *   algorithm   ALGORITHM.&id({SupportedAlgorithms}),
 *   parameters  ALGORITHM.&Type({SupportedAlgorithms}{@algorithm}) OPTIONAL,
 *   ... }
 * ```
 */
export
const algorithmIdentifier: LDAPSyntaxDecoder = (desc, value, options = {}): ASN1Element => {
    return decodeAlgorithmIdentifier({
        desc,
        options,
        integer,
        oid,
    }, toText(value, "utf-8"));
};

/**
 * @summary Decode the Password Vocabulary Description syntax
 * @description
 *
 * LDAP transfer syntax for `PwdVocabulary` from ITU-T X.520 PasswordPolicy.
 * Values use GSER ([RFC 3641](https://datatracker.ietf.org/doc/html/rfc3641)).
 *
 * LDAP values look like this:
 *
 * ```text
 * { noDictionaryWords, noPersonNames }
 * ```
 *
 * The corresponding type is:
 *
 * ```asn1
 * PwdVocabulary ::= BIT STRING {
 *   noDictionaryWords   (0),
 *   noPersonNames       (1),
 *   noGeographicalNames (2) }
 * ```
 */
export
const pwdVocabularyDescription: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    return decodePwdVocabulary(toText(value, "utf-8"));
};

/**
 * @summary Decode the Password Alphabet Description syntax
 * @description
 *
 * LDAP transfer syntax for `PwdAlphabet` from ITU-T X.520 PasswordPolicy.
 * Values use GSER ([RFC 3641](https://datatracker.ietf.org/doc/html/rfc3641))
 * `SEQUENCE OF` quoted `UTF8String`s. Each string is a required character class.
 *
 * LDAP values look like this:
 *
 * ```text
 * { "abcdefghijklmnopqrstuvwxyz", "0123456789" }
 * ```
 *
 * The corresponding type is:
 *
 * ```asn1
 * PwdAlphabet ::= SEQUENCE OF UTF8String
 * ```
 */
export
const pwdAlphabetDescription: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    return decodePwdAlphabet(toText(value, "utf-8"));
};

/**
 * @summary Decode the User Password Description syntax
 * @description
 *
 * LDAP transfer syntax for `UserPwd` from ITU-T X.520 PasswordPolicy.
 * Values use GSER ([RFC 3641](https://datatracker.ietf.org/doc/html/rfc3641)).
 *
 * LDAP values look like this:
 *
 * ```text
 * clear:"s3cret"
 * encrypted:{ algorithmIdentifier { algorithm 1.2.840.113549.1.1.1, parameters NULL }, encryptedString '00'H }
 * ```
 *
 * The corresponding type is:
 *
 * ```asn1
 * UserPwd ::= CHOICE {
 *   clear      UTF8String,
 *   encrypted  SEQUENCE {
 *     algorithmIdentifier  AlgorithmIdentifier{{SupportedAlgorithms}},
 *     encryptedString      OCTET STRING,
 *     ... },
 *   ... }
 * ```
 */
export
const userPwdDescription: LDAPSyntaxDecoder = (desc, value, options = {}): ASN1Element => {
    return decodeUserPwd({
        desc,
        options,
        integer,
        oid,
    }, toText(value, "utf-8"));
};

/**
 * @summary Decode the Password Encryption Algorithm Description syntax
 * @description
 *
 * LDAP transfer syntax for `PwdEncAlg` from ITU-T X.520 PasswordPolicy.
 * `PwdEncAlg` is `AlgorithmIdentifier{{SupportedAlgorithms}}`.
 */
export
const pwdEncAlgDescription: LDAPSyntaxDecoder = algorithmIdentifier;

// export
// const authPasswordSyntax: LDAPSyntaxDecoder = (_desc, value, _options): ASN1Element => {
//     const str = Buffer.from(value).toString("utf-8");
// };

// export
// const componentFilter: LDAPSyntaxDecoder = (_desc, value, _options): ASN1Element => {
//     const str = Buffer.from(value).toString("utf-8");
// };

export
const null_: LDAPSyntaxDecoder = (_desc, _value, _options = {}): ASN1Element => {
    // Theoretically, we could check the syntax, but there's no point other than
    // unnecessary policing.
    return new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.nill,
        null,
    );
};

export
const countryString3c: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    const str = toText(value, "latin1");
    validateRestrictedString(str, isPrintableCharacter, "Country String 3c");
    if (!/^[A-Z]{3}$/.test(str)) {
        throw new Error();
    }
    return _encodePrintableString(str, BER);
};

export
const countryString3n: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    const str = toText(value, "latin1");
    validateRestrictedString(str, isNumericCharacter, "Country String 3n");
    if (!/^[0-9]{3}$/.test(str)) {
        throw new Error();
    }
    return _encodeNumericString(str, BER);
};

export
const dnsString: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    const str = toText(value, "utf-8");
    return _encodeUTF8String(str, BER);
};

/**
 * This is defined in ITU-T Recommendation X.520 (2019), Section 9.1.1.
 * 
 * The corresponding X.500 directory syntax is:
 * 
 * ```asn1
 * UtmCoordinates ::= SEQUENCE {
 *   zone      PrintableString,
 *   easting   NumericString,
 *   northing  NumericString }
 * ```
 * 
 * LDAP values look like this:
 * 
 * ```text
 * { zone "U31", easting "45", northing "100" }
 * ```
 *
 * For compatibility with the existing encoder, this decoder requires three
 * zone characters and limits easting and northing to 6 and 10 digits.
 * X.520 itself does not specify those coordinate length limits.
 */
export
const utmCoords: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    const str = toText(value, "utf-8");
    // GSER SEQUENCE components appear in definition order; only ASCII spaces
    // are separators. NumericString also permits spaces inside its value.
    const match = /^\{ *zone +"([A-Za-z][0-9]{2})", *easting +"([0-9 ]+)", *northing +"([0-9 ]+)" *\}(?![\s\S])/.exec(str);
    if (!match) throw new Error("Malformed utmCoords LDAP string.");
    const [, zone, easting, northing] = match;
    const eastingDigits = easting.replaceAll(" ", "").length;
    const northingDigits = northing.replaceAll(" ", "").length;
    if (eastingDigits < 1 || eastingDigits > 6 || northingDigits < 1 || northingDigits > 10) {
        throw new Error("Invalid utmCoords coordinate length.");
    }
    return BERElement.fromSequence([
        _encodePrintableString(zone, BER),
        _encodeNumericString(easting, BER),
        _encodeNumericString(northing, BER),
    ]);
};

/**
 * This is defined in
 * [IETF RFC 2307](https://datatracker.ietf.org/doc/html/rfc2307#section-2.4)
 * Section 2.4 as part of the NIS LDAP Schema.
 * 
 * LDAP values look like this:
 * 
 * ```text
 * root=fileserver:/export/workstations/client1/root
 * ```
 * 
 * And the RFC states that these get translated to X.500 directories as:
 * 
 * ```asn1
 * BootParameterSyntax ::= SEQUENCE {
 *     key      IA5String,
 *     server   IA5String,
 *     path     IA5String
 * }
 * ```
 */
export
const bootParameterSyntax: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    const str = toText(value, "latin1");
    const indexOfNextEq = str.indexOf("=");
    if (indexOfNextEq < 0) {
        throw new Error("2aaf79ea-5509-4380-bca1-822821123046");
    }
    const indexOfNextColon = str.indexOf(":", indexOfNextEq + 1);
    if (indexOfNextColon < 0) {
        throw new Error("fde3b2d4-d3af-4c4e-a0ba-071e25bb1f9e");
    }
    const key = str.slice(0, indexOfNextEq);
    const server = str.slice(indexOfNextEq + 1, indexOfNextColon);
    const path = str.slice(indexOfNextColon + 1);
    if (!isIA5String(key)) {
        throw new Error("malformed BootParameterSyntax: invalid character in key");
    }
    if (!isIA5String(server)) {
        throw new Error("malformed BootParameterSyntax: invalid character in server");
    }
    if (!isIA5String(path)) {
        throw new Error("malformed BootParameterSyntax: invalid character in path");
    }
    return BERElement.fromSequence([
        _encodeIA5String(key, BER),
        _encodeIA5String(server, BER),
        _encodeIA5String(path, BER),
    ]);
};

/**
 * This is defined in
 * [IETF RFC 2307](https://datatracker.ietf.org/doc/html/rfc2307#section-2.4)
 * Section 2.4 as part of the NIS LDAP Schema.
 * 
 * LDAP values look like this:
 * 
 * ```text
 * (host01,jwilbur,example.com)
 * ```
 *
 * In traditional netgroup usage, an empty field is a wildcard, whereas `-`
 * denotes no valid value. For host and user fields, `-` can still match a
 * wildcarded membership query; applications may interpret triples differently.
 * See [FreeBSD netgroup(5)](https://man.freebsd.org/cgi/man.cgi?query=netgroup&sektion=5)
 * and [Solaris netgroup(5)](https://docs.oracle.com/cd/E88353_01/html/E37852/netgroup-5.html).
 *
 * RFC 2307 does not specify how these text forms map to the optional ASN.1
 * fields. This decoder omits an empty field and encodes `-` as a present
 * IA5String, preserving the distinction.
 * 
 * And the RFC states that these get translated to X.500 directories as:
 * 
 * ```asn1
 * NisNetgroupTripleSyntax ::= SEQUENCE {
 *     hostname     [0] IA5String OPTIONAL,
 *     username     [1] IA5String OPTIONAL,
 *     domainname   [2] IA5String OPTIONAL
 * }
 * ```
 */
export
const nisNetgroupTripleSyntax: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    const str = toText(value, "latin1");
    const substrings = str.slice(1, -1).split(",");
    if (substrings.length !== 3) {
        throw new Error("malformed NisNetgroupTripleSyntax: not in three parts");
    }
    const [ hostname, username, domainname ] = substrings;
    const components = new Array<ASN1Element>(3);
    let componentsCount = 0;
    if (hostname?.length) {
        if (!isIA5String(hostname)) {
            throw new Error("malformed NisNetgroupTripleSyntax: invalid hostname");
        }
        components[componentsCount++] = new BERElement(
            ASN1TagClass.context,
            ASN1Construction.constructed,
            0,
            _encodeIA5String(hostname, BER),
        );
    }
    if (username?.length) {
        if (!isIA5String(username)) {
            throw new Error("malformed NisNetgroupTripleSyntax: invalid username");
        }
        components[componentsCount++] = new BERElement(
            ASN1TagClass.context,
            ASN1Construction.constructed,
            1,
            _encodeIA5String(username, BER),
        );
    }
    if (domainname?.length) {
        if (!isIA5String(domainname)) {
            throw new Error("malformed NisNetgroupTripleSyntax: invalid domainname");
        }
        components[componentsCount++] = new BERElement(
            ASN1TagClass.context,
            ASN1Construction.constructed,
            2,
            _encodeIA5String(domainname, BER),
        );
    }
    components.length = componentsCount;
    return BERElement.fromSequence(components);
};

/**
 * This is defined in 
 * [IETF RFC 3687](https://www.rfc-editor.org/info/rfc3687/#section-3.2.2.1),
 * Section 3.2.2.1.
 * 
 * It is an LDAP-formatted Relative Distinguished Name (e.g. `cn=jwilbur`).
 */
export
const rdn: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    const str = toText(value, "utf-8");
    return BERElement.fromSet(
        Array.from(decomposeRDN(str))
            .map((atavstr) => AttributeTypeAndValue
                .fromParsed(atavstr)
                .toBER()),
    );
};

export
const dn: LDAPSyntaxDecoder = (_desc, value, _options = {}): ASN1Element => {
    const str = toText(value, "utf-8");
    const r = rdnSequenceFromStringX520(str);
    r.reverse(); // Remember, we have to reverse an LDAP DN to obtain an X.500 DN.
    return _encode_DistinguishedName(r, BER);
};

/**
 * @summary Decode the Name and Optional UID syntax
 * @description
 *
 * This is defined in
 * [IETF RFC 4517](https://datatracker.ietf.org/doc/html/rfc4517#section-3.3.21),
 * Section 3.3.21.
 *
 * LDAP values look like this:
 *
 * ```text
 * 1.3.6.1.4.1.1466.0=#04024869,O=Test,C=GB#'0101'B
 * ```
 *
 * A `#` in the distinguished name is not escaped further. The last `#` is
 * tried as the UID delimiter; if the suffix is not a Bit String, that `#`
 * is left in the distinguished name (for example an RFC 4514 hexstring).
 *
 * The corresponding X.500 directory syntax, from ITU-T Recommendation X.520,
 * is:
 *
 * ```asn1
 * NameAndOptionalUID ::= SEQUENCE {
 *   dn   DistinguishedName,
 *   uid  UniqueIdentifier OPTIONAL,
 *   ... }
 * ```
 */
export
const nameAndOptionalUID: LDAPSyntaxDecoder = (desc, value, options = {}): ASN1Element => {
    const split = typeof value === "string"
        ? value.lastIndexOf("#")
        : value.lastIndexOf(ASCII_HASH);
    if (split >= 0) {
        let uid: ASN1Element | undefined;
        try {
            uid = bitString(desc, sliceLdapValue(value, split + 1), options);
        } catch {
            // The last "#" belongs to the distinguished name.
        }
        if (uid) {
            return BERElement.fromSequence([
                dn(desc, sliceLdapValue(value, 0, split), options),
                uid,
            ]);
        }
    }
    return BERElement.fromSequence([ dn(desc, value, options) ]);
};


function decodeSubtreeRefinement(
    refinement: ParsedRefinement,
    options: LDAPSyntaxDecoderOptions,
): BERElement {
    if ("item" in refinement) {
        const identifier = decodeSchemaOID(refinement.item, "OBJECT-CLASS", options);
        return explicit(0, _encodeObjectIdentifier(identifier, BER));
    }
    if ("not" in refinement) {
        return explicit(3, decodeSubtreeRefinement(refinement.not, options));
    }
    const children = "and" in refinement ? refinement.and : refinement.or;
    return explicit(
        "and" in refinement ? 1 : 2,
        BERElement.fromSet(children.map((child) => decodeSubtreeRefinement(child, options))),
    );
}

/** Decode the LDAP Subtree Specification syntax defined in RFC 3672. */
export
const subtreeSpec: LDAPSyntaxDecoder = (desc, value, options = {}): ASN1Element => {
    const text = typeof value === "string"
        ? requireUnicodeString(value)
        : new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(value);
    const spec = lexSubtreeSpec(text);
    const components: BERElement[] = [];
    if (spec.base !== undefined) {
        components.push(explicit(0, dn(desc, spec.base, options)));
    }
    if (spec.specificExclusions !== undefined) {
        components.push(explicit(1, BERElement.fromSet(spec.specificExclusions.map((exclusion) =>
            "chopBefore" in exclusion
                ? explicit(0, dn(desc, exclusion.chopBefore, options))
                : explicit(1, dn(desc, exclusion.chopAfter, options))
        ))));
    }
    for (const [tag, distance] of [[2, spec.minimum], [3, spec.maximum]] as const) {
        if (distance === undefined) continue;
        if (
            (typeof distance === "number" && !Number.isSafeInteger(distance))
            || distance < 0
        ) {
            throw new Error("Invalid subtree distance.");
        }
        components.push(explicit(tag, _encodeInteger(distance, BER)));
    }
    if (spec.specificationFilter !== undefined) {
        components.push(explicit(4, decodeSubtreeRefinement(spec.specificationFilter, options)));
    }
    return BERElement.fromSequence(components);
};
