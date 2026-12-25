/**
 * Almost all IETF RFC 4517 syntaxes are supported here.
 * 
 * Teletex Terminal Identifier is an exception: it was deprecated from the X.500
 * specifications a long time ago. It's also very complicated to support.
 */
import type LDAPSyntaxEncoder from "./types/LDAPSyntaxEncoder.mjs";
import type { LDAPSyntaxEncoderOptions } from "./types/LDAPSyntaxEncoderOptions.mjs";
import { _decodeSequence } from "@wildboar/asn1/functional";
import {
    ASN1Construction,
    ASN1Element,
    ASN1TagClass,
    ASN1UniversalType,
    BERElement,
    CERElement,
    DERElement,
} from "@wildboar/asn1";
import { schemaOIDText } from "./identifiers.mjs";
import {
    DEFAULT_GUIDE_SUBSET,
    GUIDE_MATCH_TYPES,
    GUIDE_SUBSETS,
    MAX_CRITERIA_DEPTH,
} from "./parseGuide.mjs";
import { requireElement } from "./utils/requireElement.mjs";
import validateTelephoneNumber from "./utils/validateTelephoneNumber.mjs";
import { validateFax } from "./utils/validateFax.mjs";
import { validateTelexNumber } from "./utils/validateTelexNumber.mjs";
import { formatGserSequence, quoteGserString } from "./utils/gser.mjs";
import {
    encodeCertificateAssertion,
    encodeCertificateListAssertion,
    encodeCertificateListExactAssertion,
} from "./utils/gserCertificateAssertion.mjs";
import { encodeAlgorithmIdentifier } from "./utils/gserAlgorithmIdentifier.mjs";
import {
    encodePwdAlphabet,
    encodePwdVocabulary,
    encodeUserPwd,
} from "./utils/gserPasswordPolicy.mjs";
import { Buffer } from "node:buffer";
import * as bufferModule from "node:buffer";
import {
    _decode_AttributeTypeAndValue,
    _decode_RDNSequence,
    _decode_RelativeDistinguishedName,
    rdnSequenceToString,
    rdnToString,
} from "@wildboar/dn";

const ASCII_HASH = 0x23;
const ASCII_SINGLE_QUOTE = 0x27;
const ASCII_HYPHEN = 0x2d;
const ASCII_ZERO = 0x30;
const ASCII_UPPERCASE_B = 0x42;
const BIT_STRING_WRAPPER_LENGTH = 3; // Two quotes and a B suffix.
const POSTAL_DOLLAR_ESCAPE = "\\24";
const POSTAL_BACKSLASH_ESCAPE = "\\5C";
const SUBSTRING_STAR_ESCAPE = "\\2A";
const UUID_OCTET_LENGTH = 16;
const UUID_TEXT_LENGTH = 36;
const ASCII_LOWERCASE_HEX = "0123456789abcdef";
const UUID_FIRST_HYPHEN_OCTET_INDEX = 4;
const UUID_SECOND_HYPHEN_OCTET_INDEX = 6;
const UUID_THIRD_HYPHEN_OCTET_INDEX = 8;
const UUID_FOURTH_HYPHEN_OCTET_INDEX = 10;
const BITS_PER_NIBBLE = 4;
const LOW_NIBBLE_MASK = 0x0f;

/**
 * @summary Convert a DirectoryString to a normal JavaScript `string`.
 * @description TeletexString uses the local Latin-1 mapping.
 * @function
 */
 export
 function directoryStringToString (ds: ASN1Element): string {
    if (ds.tagClass !== ASN1TagClass.universal) {
        throw new Error();
    }
    switch (ds.tagNumber) {
        case (ASN1UniversalType.teletexString): {
            return Buffer.from(ds.teletexString).toString("latin1");
        }
        case (ASN1UniversalType.printableString): {
            return ds.printableString;
        }
        case (ASN1UniversalType.bmpString): {
            return ds.bmpString;
        }
        case (ASN1UniversalType.universalString): {
            return ds.universalString;
        }
        case (ASN1UniversalType.utf8String): {
            return ds.utf8String;
        }
        default: {
            throw new Error();
        }
    }
 }

// Older runtimes may not expose the native validator; retain the normal path.
const isValidUtf8 = typeof bufferModule.isUtf8 === "function" ? bufferModule.isUtf8 : undefined;
const isAscii = typeof bufferModule.isAscii === "function" ? bufferModule.isAscii : undefined;

function utf8StringToBytes (value: ASN1Element): Buffer {
    if (
        isValidUtf8
        && value.construction === ASN1Construction.primitive
        && (BERElement.isElement(value) || DERElement.isElement(value) || CERElement.isElement(value))
    ) {
        const contents = value.value;
        if (isValidUtf8(contents)) {
            return Buffer.from(contents);
        }
    }
    // Preserve the element's handling of constructed or malformed strings.
    return Buffer.from(value.utf8String, "utf-8");
}

function directoryStringToBytes (ds: ASN1Element): Buffer {
    if (ds.tagClass === ASN1TagClass.universal && ds.tagNumber === ASN1UniversalType.utf8String) {
        return utf8StringToBytes(ds);
    }
    return Buffer.from(directoryStringToString(ds), "utf-8");
}

export
const bitString: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    if (
        value.construction === ASN1Construction.primitive
        && (BERElement.isElement(value) || DERElement.isElement(value) || CERElement.isElement(value))
    ) {
        const contents = value.value;
        const unused = contents[0];
        // Fall back to the element's own decoder for invalid content and for
        // non-canonical DER/CER padding, preserving its validation behavior.
        const valid = contents.length > 0
            && unused <= 7
            && (contents.length > 1 || unused === 0)
            && (BERElement.isElement(value) || unused === 0
                || (contents[contents.length - 1] & ((1 << unused) - 1)) === 0);
        if (valid) {
            const bitLength = (contents.length - 1) * 8 - unused;
            const encoded = new Uint8Array(bitLength + BIT_STRING_WRAPPER_LENGTH);
            encoded[0] = ASCII_SINGLE_QUOTE;
            for (let i = 0; i < bitLength; i++) {
                encoded[i + 1] = ASCII_ZERO + ((contents[1 + Math.floor(i / 8)] >> (7 - (i % 8))) & 1);
            }
            encoded[encoded.length - 2] = ASCII_SINGLE_QUOTE;
            encoded[encoded.length - 1] = ASCII_UPPERCASE_B;
            return encoded;
        }
    }
    const bs = value.bitString;
    const encoded = new Uint8Array(bs.length + BIT_STRING_WRAPPER_LENGTH);
    encoded[0] = ASCII_SINGLE_QUOTE;
    for (let i = 0; i < bs.length; i++) {
        encoded[i + 1] = bs[i] + ASCII_ZERO;
    }
    encoded[encoded.length - 2] = ASCII_SINGLE_QUOTE;
    encoded[encoded.length - 1] = ASCII_UPPERCASE_B;
    return encoded;
};

export
const boolean_: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    return Buffer.from(value.boolean ? "TRUE" : "FALSE", "ascii");
};

export
const countryString: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    return Buffer.from(value.printableString);
};

function pdmToString (pdm: number | bigint): string {
    switch (pdm) {
        case (0): return "any";
        case (1): return "mhs";
        case (2): return "physical";
        case (3): return "telex";
        case (4): return "teletex";
        case (5): return "g3fax";
        case (6): return "g4fax";
        case (7): return "ia5";
        case (8): return "videotex";
        case (9): return "telephone";
        default: return pdm.toString();
    }
}

export
const deliveryMethod: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    return Buffer.from(_decodeSequence(value).map((el) => pdmToString(el.integer)).join(" $ "));
};

export
const directoryString: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    return directoryStringToBytes(value);
};

// 3.3.7. DIT Content Rule Description ........................9
// 3.3.8. DIT Structure Rule Description .....................10
// 3.3.9. DN .................................................10

/** Get the element within an explicit, context-specific tag. */
function explicitInner(value: ASN1Element, tag: number, name: string): ASN1Element {
    requireElement(value, ASN1TagClass.context, tag, ASN1Construction.constructed, name);
    return value.inner;
}

function schemaOIDToString(
    value: ASN1Element,
    name: string,
    options: LDAPSyntaxEncoderOptions,
): string {
    requireElement(
        value,
        ASN1TagClass.universal,
        ASN1UniversalType.objectIdentifier,
        ASN1Construction.primitive,
        name,
    );
    const identifier = value.objectIdentifier;
    return schemaOIDText(options.nameOID?.(identifier) ?? identifier.toString());
}

/**
 * Convert `Criteria` to the `<criteria>` rule, or to the `<term>` rule if
 * `asTerm`, which requires multiple operands to be parenthesized.
 */
function criteriaToString(
    value: ASN1Element,
    options: LDAPSyntaxEncoderOptions,
    asTerm: boolean = false,
    depth: number = 1,
): string {
    if (depth > MAX_CRITERIA_DEPTH) {
        throw new Error("guide criteria nesting too deep");
    }
    const alternative = value.tagNumber;
    const inner = explicitInner(value, alternative, "Criteria");
    switch (alternative) {
        case 0: {
            const matchType = GUIDE_MATCH_TYPES[inner.tagNumber];
            if (matchType === undefined) {
                throw new Error("unsupported CriteriaItem alternative");
            }
            const attributeType = explicitInner(inner, inner.tagNumber, "CriteriaItem");
            return `${schemaOIDToString(attributeType, "AttributeType", options)}$${matchType}`;
        }
        case 1:
        case 2: {
            requireElement(
                inner,
                ASN1TagClass.universal,
                ASN1UniversalType.set,
                ASN1Construction.constructed,
                "Criteria",
            );
            const isAnd = (alternative === 1);
            // This cannot use the .set getter, which rejects repeated tags.
            const operands = inner.setOf;
            if (operands.length === 0) {
                return isAnd ? "?true" : "?false";
            }
            if (operands.length === 1) {
                return criteriaToString(operands[0], options, asTerm, depth + 1);
            }
            const joined = operands
                .map((o) => criteriaToString(o, options, true, depth + 1))
                .join(isAnd ? "&" : "|")
                ;
            return asTerm ? `(${joined})` : joined;
        }
        case 3: {
            return `!${criteriaToString(inner, options, true, depth + 1)}`;
        }
        default: {
            throw new Error("unsupported Criteria alternative");
        }
    }
}

/**
 * @summary Encode the Enhanced Guide syntax
 * @description
 *
 * This is defined in
 * [IETF RFC 4517](https://datatracker.ietf.org/doc/html/rfc4517#section-3.3.10),
 * Section 3.3.10.
 *
 * LDAP values look like this:
 *
 * ```text
 * person#sn$EQ#oneLevel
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
 * The LDAP syntax cannot represent an `and` or `or` having a single operand, so
 * these are encoded as the operand alone, which is logically equivalent.
 * Unrecognized extensions cannot be represented and cause an error.
 */
export
const enhancedGuide: LDAPSyntaxEncoder = (_desc, value, options = {}): Uint8Array => {
    requireElement(
        value,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "EnhancedGuide",
    );
    const components = value.sequence;
    if ((components.length < 2) || (components.length > 3)) {
        throw new Error("malformed EnhancedGuide: invalid number of components");
    }
    const [objectClassElement, criteriaElement, maybeSubsetElement] = components;
    const objectClass = schemaOIDToString(
        explicitInner(objectClassElement, 0, "EnhancedGuide.objectClass"),
        "EnhancedGuide.objectClass",
        options,
    );
    const criteria = criteriaToString(
        explicitInner(criteriaElement, 1, "EnhancedGuide.criteria"),
        options,
    );
    let subsetValue = DEFAULT_GUIDE_SUBSET;
    if (maybeSubsetElement) {
        const subsetElement = explicitInner(maybeSubsetElement, 2, "EnhancedGuide.subset");
        requireElement(
            subsetElement,
            ASN1TagClass.universal,
            ASN1UniversalType.integer,
            ASN1Construction.primitive,
            "EnhancedGuide.subset",
        );
        subsetValue = Number(subsetElement.integer);
    }
    const subset = GUIDE_SUBSETS[subsetValue];
    if (subset === undefined) {
        throw new Error("unsupported EnhancedGuide.subset");
    }
    return Buffer.from(`${objectClass}#${criteria}#${subset}`, "ascii");
};

const FAX_PARAMETERS: ReadonlyArray<[number, string]> = [
    [ 8, "twoDimensional" ],
    [ 9, "fineResolution" ],
    [ 20, "unlimitedLength" ],
    [ 21, "b4Length" ],
    [ 22, "a3Width" ],
    [ 23, "b4Width" ],
    [ 30, "uncompressed" ],
];

/**
 * @summary Encode the Facsimile Telephone Number syntax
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
 * The telephone number uses the Telephone Number syntax. Set
 * `G3FacsimileNonBasicParameters` bits that have RFC 4517 names are written
 * as `$`-separated names in RFC 4517 order. Other G3 bits and unrecognized
 * X.520 extensions are omitted.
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
const facsimileTelephoneNumber: LDAPSyntaxEncoder = (desc, value, options = {}): Uint8Array => {
    requireElement(
        value,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "FacsimileTelephoneNumber",
    );
    const components = _decodeSequence(value);
    if (components.length < 1) {
        throw new Error("Invalid LDAP Facsimile Telephone Number.");
    }
    const number = telephoneNumber(desc, components[0], options);
    const parameters = components[1];
    if (
        parameters === undefined
        || parameters.tagClass !== ASN1TagClass.universal
        || parameters.tagNumber !== ASN1UniversalType.bitString
    ) {
        return number;
    }
    const bits = parameters.bitString;
    const names: string[] = [];
    for (const [ bit, name ] of FAX_PARAMETERS) {
        if (bits[bit]) {
            names.push(name);
        }
    }
    if (names.length === 0) {
        return number;
    }
    return Buffer.concat([ number, Buffer.from(`$${names.join("$")}`, "ascii") ]);
};

/**
 * @summary Encode the Fax syntax
 * @description
 *
 * This is defined in
 * [IETF RFC 4517](https://datatracker.ietf.org/doc/html/rfc4517#section-3.3.12),
 * Section 3.3.12. LDAP values are the BER encoding of a Group 3 facsimile
 * body part. Tags and construction are checked with the same validation used
 * by the decoder; BIT STRING contents are not decoded.
 */
export
const fax: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    validateFax(value);
    return value.toBytes();
};

export
const generalizedTime: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    return Buffer.from(value.value);
};

/**
 * @summary Encode the Guide syntax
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
 * The LDAP syntax cannot represent an `and` or `or` having a single operand, so
 * these are encoded as the operand alone, which is logically equivalent.
 * Unrecognized extensions cannot be represented and cause an error.
 */
export
const guide: LDAPSyntaxEncoder = (_desc, value, options = {}): Uint8Array => {
    requireElement(
        value,
        ASN1TagClass.universal,
        ASN1UniversalType.set,
        ASN1Construction.constructed,
        "Guide",
    );
    let maybeObjectClass: string | undefined;
    let maybeCriteria: string | undefined;
    // SET components may appear in any order. This getter does not reject
    // duplicates, unlike the .set getter, so they are rejected below.
    for (const component of value.setOf) {
        if (component.tagNumber === 0) {
            if (maybeObjectClass !== undefined) {
                throw new Error("malformed Guide: duplicate objectClass");
            }
            maybeObjectClass = schemaOIDToString(
                explicitInner(component, 0, "Guide.objectClass"),
                "Guide.objectClass",
                options,
            );
        } else {
            if (maybeCriteria !== undefined) {
                throw new Error("malformed Guide: duplicate criteria");
            }
            maybeCriteria = criteriaToString(
                explicitInner(component, 1, "Guide.criteria"),
                options,
            );
        }
    }
    if (maybeCriteria === undefined) {
        throw new Error("malformed Guide: missing criteria");
    }
    return Buffer.from(
        (maybeObjectClass === undefined)
            ? maybeCriteria
            : `${maybeObjectClass}#${maybeCriteria}`,
        "ascii",
    );
};

export
const ia5String: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    if (
        isAscii
        && value.construction === ASN1Construction.primitive
        && (BERElement.isElement(value) || DERElement.isElement(value) || CERElement.isElement(value))
    ) {
        const contents = value.value;
        if (isAscii(contents)) {
            return Buffer.from(contents);
        }
    }
    return Buffer.from(value.ia5String);
};

export
const integer: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    return Buffer.from(value.integer.toString());
};

export
const jpeg: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    return value.octetString;
};

// 3.3.18. LDAP Syntax Description ...........................16
// 3.3.19. Matching Rule Description .........................16
// 3.3.20. Matching Rule Use Description .....................17
// 3.3.22. Name Form Description .............................18

export
const numericString: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    return Buffer.from(value.numericString);
};

// 3.3.24. Object Class Description ..........................18

export
const octetString: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    return value.octetString;
};

export
const oid: LDAPSyntaxEncoder = (_desc, value, options = {}): Uint8Array => {
    const o = value.objectIdentifier;
    const s = options.nameOID?.(o) ?? o.toString();
    return Buffer.from(s, "utf-8");
};

export
const otherMailbox: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    const [ mailboxType, mailbox ] = _decodeSequence(value);
    return Buffer.from(`${mailboxType.printableString}$${mailbox.ia5String}`);
};

export
const postalAddress: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    const lines = _decodeSequence(value);
    if (lines.length === 0) {
        throw new Error("An LDAP Postal Address must have at least one line.");
    }
    let str = "";
    for (let i = 0; i < lines.length; i++) {
        const text = directoryStringToString(lines[i]);
        if (text.length === 0) {
            throw new Error("LDAP Postal Address lines must not be empty.");
        }
        if (i > 0) {
            str += "$";
        }
        if (!text.includes("$") && !text.includes("\\")) {
            str += text;
            continue;
        }
        for (const char of text) {
            if (char === "$") {
                str += POSTAL_DOLLAR_ESCAPE;
            } else if (char === "\\") {
                str += POSTAL_BACKSLASH_ESCAPE;
            } else {
                str += char;
            }
        }
    }
    return Buffer.from(str, "utf-8");
};

export
const printableString: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    return Buffer.from(value.printableString);
};

function escapeSubstringAssertionPiece(text: string): string {
    if (!text.includes("*") && !text.includes("\\")) {
        return text;
    }
    let escaped = "";
    for (const char of text) {
        if (char === "*") {
            escaped += SUBSTRING_STAR_ESCAPE;
        } else if (char === "\\") {
            escaped += POSTAL_BACKSLASH_ESCAPE;
        } else {
            escaped += char;
        }
    }
    return escaped;
}

/**
 * @summary Encode the Substring Assertion syntax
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
 * permitted. `control` and unrecognized X.520 extensions cannot be
 * represented and cause an error.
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
const substringAssertion: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    requireElement(
        value,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "SubstringAssertion",
    );
    const components = _decodeSequence(value);
    let initial: string | undefined;
    const anys: string[] = [];
    let final_: string | undefined;
    let previous = -1;
    for (const component of components) {
        const tag = component.tagNumber;
        if (
            component.tagClass !== ASN1TagClass.context
            || component.construction !== ASN1Construction.constructed
            || tag < 0
            || tag > 2
            || tag < previous
            || (tag === 0 && previous !== -1)
            || (tag === 2 && previous === 2)
        ) {
            throw new Error("Invalid LDAP Substring Assertion component.");
        }
        previous = tag;
        const text = directoryStringToString(component.inner);
        if (text.length === 0) {
            throw new Error("LDAP Substring Assertion substrings must not be empty.");
        }
        const escaped = escapeSubstringAssertionPiece(text);
        if (tag === 0) {
            initial = escaped;
        } else if (tag === 1) {
            anys.push(escaped);
        } else {
            final_ = escaped;
        }
    }
    const parts: string[] = [initial ?? ""];
    for (const any of anys) {
        parts.push(any);
    }
    parts.push(final_ ?? "");
    return Buffer.from(parts.join("*"), "utf-8");
};

export
const telephoneNumber: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    const str = value.printableString;
    validateTelephoneNumber(str);
    return Buffer.from(str);
};

// 3.3.32. Teletex Terminal Identifier .......................23

const TELEX_NUMBER_FIELDS = [ "telexNumber", "countryCode", "answerback" ] as const;

/**
 * @summary Encode the Telex Number syntax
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
 * The three PrintableString components are written `$`-separated. X.520
 * SEQUENCE extensions are omitted. Field lengths must be 1..14, 1..4,
 * and 1..8.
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
const telexNumber: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    requireElement(
        value,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "TelexNumber",
    );
    const components = _decodeSequence(value);
    if (components.length < TELEX_NUMBER_FIELDS.length) {
        throw new Error("Invalid LDAP Telex Number.");
    }
    const fields: string[] = [];
    for (let i = 0; i < TELEX_NUMBER_FIELDS.length; i++) {
        requireElement(
            components[i],
            ASN1TagClass.universal,
            ASN1UniversalType.printableString,
            undefined,
            TELEX_NUMBER_FIELDS[i],
        );
        fields.push(components[i].printableString);
    }
    validateTelexNumber(fields[0], fields[1], fields[2]);
    return Buffer.from(fields.join("$"));
};

export
const utcTime: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    return Buffer.from(value.value);
};

/**
 * Specified in IETF RFC 4530: https://datatracker.ietf.org/doc/html/rfc4530
 *
 * @param value
 * @returns
 */
export
const uuid: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    const octets = value.construction === ASN1Construction.primitive
        && (BERElement.isElement(value) || DERElement.isElement(value) || CERElement.isElement(value))
        ? value.value
        : value.octetString;
    if (octets.length !== UUID_OCTET_LENGTH) {
        throw new Error("LDAP UUID must contain exactly 16 octets.");
    }
    const encoded = Buffer.alloc(UUID_TEXT_LENGTH);
    let outputIndex = 0;
    for (let i = 0; i < octets.length; i++) {
        if (
            i === UUID_FIRST_HYPHEN_OCTET_INDEX
            || i === UUID_SECOND_HYPHEN_OCTET_INDEX
            || i === UUID_THIRD_HYPHEN_OCTET_INDEX
            || i === UUID_FOURTH_HYPHEN_OCTET_INDEX
        ) {
            encoded[outputIndex++] = ASCII_HYPHEN;
        }
        encoded[outputIndex++] = ASCII_LOWERCASE_HEX.charCodeAt(octets[i] >> BITS_PER_NIBBLE);
        encoded[outputIndex++] = ASCII_LOWERCASE_HEX.charCodeAt(octets[i] & LOW_NIBBLE_MASK);
    }
    return encoded;
};

// From IETF RFC 4523: https://www.rfc-editor.org/rfc/rfc4523.html

export
const certificate: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    return value.toBytes();
};

export
const certificateList: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    return value.toBytes();
};

export
const certificatePair: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    return value.toBytes();
};

export
const supportedAlgorithm: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    return value.toBytes();
};

/**
 * @summary Encode the CertificateExactAssertion syntax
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
 * X.509 SEQUENCE extensions are omitted.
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
export
const certificateExactAssertion: LDAPSyntaxEncoder = (desc, value, options = {}): Uint8Array => {
    requireElement(
        value,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "CertificateExactAssertion",
    );
    const components = _decodeSequence(value);
    if (components.length < 2) {
        throw new Error("Invalid LDAP CertificateExactAssertion.");
    }
    requireElement(
        components[0],
        ASN1TagClass.universal,
        ASN1UniversalType.integer,
        ASN1Construction.primitive,
        "serialNumber",
    );
    requireElement(
        components[1],
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "issuer",
    );
    const serialNumber = Buffer.from(integer(desc, components[0], options)).toString("ascii");
    const issuer = Buffer.from(dn(desc, components[1], options)).toString("utf-8");
    return Buffer.from(
        `{ serialNumber ${serialNumber}, issuer rdnSequence:${quoteGserString(issuer)} }`,
        "utf-8",
    );
};

/**
 * @summary Encode the CertificateAssertion syntax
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
 * X.509 SEQUENCE extensions are omitted.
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
const certificateAssertion: LDAPSyntaxEncoder = (desc, value, options = {}): Uint8Array => {
    return encodeCertificateAssertion({
        desc,
        options,
        integer,
        oid,
        dn,
        utcTime,
        generalizedTime,
        ia5String,
        directoryString,
    }, value);
};

function unwrapImplicit(
    el: ASN1Element,
    tag: number,
    tagNumber: number,
    construction: ASN1Construction,
    name: string,
): BERElement {
    requireElement(el, ASN1TagClass.context, tag, construction, name);
    const inner = new BERElement(ASN1TagClass.universal, construction, tagNumber);
    inner.value = Buffer.from(el.value);
    return inner;
}

/**
 * @summary Encode the CertificatePairExactAssertion syntax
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
 * X.509 SEQUENCE extensions are omitted.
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
const certificatePairExactAssertion: LDAPSyntaxEncoder = (desc, value, options = {}): Uint8Array => {
    requireElement(
        value,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "CertificatePairExactAssertion",
    );
    const fields: string[] = [];
    let expected = 0;
    for (const component of value.sequence) {
        if (component.tagClass !== ASN1TagClass.context) {
            throw new Error("Invalid LDAP CertificatePairExactAssertion.");
        }
        if (component.tagNumber > 1) {
            continue;
        }
        if (component.tagNumber < expected) {
            throw new Error("Invalid LDAP CertificatePairExactAssertion.");
        }
        expected = component.tagNumber + 1;
        const inner = unwrapImplicit(
            component,
            component.tagNumber,
            ASN1UniversalType.sequence,
            ASN1Construction.constructed,
            component.tagNumber === 0 ? "issuedToThisCAAssertion" : "issuedByThisCAAssertion",
        );
        const encoded = Buffer.from(certificateExactAssertion(desc, inner, options)).toString("utf-8");
        fields.push(
            `${component.tagNumber === 0 ? "issuedToThisCAAssertion" : "issuedByThisCAAssertion"} ${encoded}`,
        );
    }
    if (fields.length === 0) {
        throw new Error("Invalid LDAP CertificatePairExactAssertion.");
    }
    return Buffer.from(formatGserSequence(fields), "utf-8");
};

/**
 * @summary Encode the CertificatePairAssertion syntax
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
 * X.509 SEQUENCE extensions are omitted.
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
const certificatePairAssertion: LDAPSyntaxEncoder = (desc, value, options = {}): Uint8Array => {
    requireElement(
        value,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "CertificatePairAssertion",
    );
    const fields: string[] = [];
    let expected = 0;
    for (const component of value.sequence) {
        if (component.tagClass !== ASN1TagClass.context) {
            throw new Error("Invalid LDAP CertificatePairAssertion.");
        }
        if (component.tagNumber > 1) {
            continue;
        }
        if (component.tagNumber < expected) {
            throw new Error("Invalid LDAP CertificatePairAssertion.");
        }
        expected = component.tagNumber + 1;
        const inner = unwrapImplicit(
            component,
            component.tagNumber,
            ASN1UniversalType.sequence,
            ASN1Construction.constructed,
            component.tagNumber === 0 ? "issuedToThisCAAssertion" : "issuedByThisCAAssertion",
        );
        const encoded = Buffer.from(certificateAssertion(desc, inner, options)).toString("utf-8");
        fields.push(
            `${component.tagNumber === 0 ? "issuedToThisCAAssertion" : "issuedByThisCAAssertion"} ${encoded}`,
        );
    }
    if (fields.length === 0) {
        throw new Error("Invalid LDAP CertificatePairAssertion.");
    }
    return Buffer.from(formatGserSequence(fields), "utf-8");
};

/**
 * @summary Encode the CertificateListExactAssertion syntax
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
const certificateListExactAssertion: LDAPSyntaxEncoder = (desc, value, options = {}): Uint8Array => {
    return encodeCertificateListExactAssertion({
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
    }, value);
};

/**
 * @summary Encode the CertificateListAssertion syntax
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
 * X.509 SEQUENCE extensions are omitted.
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
const certificateListAssertion: LDAPSyntaxEncoder = (desc, value, options = {}): Uint8Array => {
    return encodeCertificateListAssertion({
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
    }, value);
};

/**
 * @summary Encode the AlgorithmIdentifier syntax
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
 * X.509 SEQUENCE extensions are omitted.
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
const algorithmIdentifier: LDAPSyntaxEncoder = (desc, value, options = {}): Uint8Array => {
    return encodeAlgorithmIdentifier({
        desc,
        options,
        integer,
        oid,
    }, value);
};

/**
 * @summary Encode the Password Vocabulary Description syntax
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
const pwdVocabularyDescription: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    return encodePwdVocabulary(value);
};

/**
 * @summary Encode the Password Alphabet Description syntax
 * @description
 *
 * LDAP transfer syntax for `PwdAlphabet` from ITU-T X.520 PasswordPolicy.
 * Values use GSER ([RFC 3641](https://datatracker.ietf.org/doc/html/rfc3641))
 * `SEQUENCE OF` quoted `UTF8String`s.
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
const pwdAlphabetDescription: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    return encodePwdAlphabet(value);
};

/**
 * @summary Encode the User Password Description syntax
 * @description
 *
 * LDAP transfer syntax for `UserPwd` from ITU-T X.520 PasswordPolicy.
 * Values use GSER ([RFC 3641](https://datatracker.ietf.org/doc/html/rfc3641)).
 * `encrypted` SEQUENCE extensions are omitted.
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
const userPwdDescription: LDAPSyntaxEncoder = (desc, value, options = {}): Uint8Array => {
    return encodeUserPwd({
        desc,
        options,
        integer,
        oid,
    }, value);
};

/**
 * @summary Encode the Password Encryption Algorithm Description syntax
 * @description
 *
 * LDAP transfer syntax for `PwdEncAlg` from ITU-T X.520 PasswordPolicy.
 * `PwdEncAlg` is `AlgorithmIdentifier{{SupportedAlgorithms}}`.
 */
export
const pwdEncAlgDescription: LDAPSyntaxEncoder = algorithmIdentifier;

export
const null_: LDAPSyntaxEncoder = (_desc, _value, _options = {}): Uint8Array => {
    return Buffer.from("NULL");
};

export
const countryString3c: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    return Buffer.from(value.printableString);
}

export
const countryString3n: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    return Buffer.from(value.numericString);
}

export
const dnsString: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    return utf8StringToBytes(value);
}

export
const intEmailString: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    return utf8StringToBytes(value);
}

export
const jidString: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    return utf8StringToBytes(value);
}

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
 * { zone "31U", easting "45", northing "100" }
 * ```
 */
export
const utmCoords: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    const components = _decodeSequence(value);
    if (components.length !== 3) {
        throw new Error("833b2654-2626-4599-b7c9-f8f073c86de3");
    }
    const zone = components[0].printableString.replaceAll('"', "");
    const easting = components[1].numericString.replaceAll(" ", "");
    const northing = components[2].numericString.replaceAll(" ", "");
    if (
        zone.length !== 3
        || easting.length > 6
        || northing.length > 10
        || easting.length === 0
        || northing.length === 0
    ) {
        throw new Error("invalid utm coordinates");
    }
    const str = `{ zone "${zone}", easting "${easting}", northing "${northing}" }`;
    return Buffer.from(str);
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
 * A key containing `=` or a server containing `:` cannot be represented
 * unambiguously in this syntax and causes an error.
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
const bootParameterSyntax: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    const els = _decodeSequence(value);
    if (els.length !== 3) {
        throw new Error("malformed BootParameterSyntax");
    }
    for (const el of els) {
        if (
            el.tagClass !== ASN1TagClass.universal
            || el.tagNumber !== ASN1UniversalType.ia5String
        ) {
            throw new Error("malformed BootParameterSyntax: unexpected tag");
        }
    }
    const [key, server, path] = els;
    // These decoders validate the IA5String already.
    const k = key.ia5String;
    const s = server.ia5String;
    const p = path.ia5String;
    if (k.includes("=")) {
        throw new Error("malformed BootParameterSyntax: key contains '='");
    }
    if (s.includes(":")) {
        throw new Error("malformed BootParameterSyntax: server contains ':'");
    }
    return Buffer.from(`${k}=${s}:${p}`);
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
 * fields. This encoder emits an absent field as empty and preserves a present
 * IA5String containing `-`, matching the decoder's mapping.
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
const nisNetgroupTripleSyntax: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    const els = _decodeSequence(value);
    if (els.length > 3) {
        throw new Error("malformed NisNetgroupTripleSyntax: invalid number of components");
    }
    let h: ASN1Element | undefined;
    let u: ASN1Element | undefined;
    let d: ASN1Element | undefined;
    for (let i = 0; i < els.length; i++) {
        const el = els[i];
        if (el.tagClass !== ASN1TagClass.context || el.tagNumber < i) {
            throw new Error("malformed NisNetgroupTripleSyntax: invalid tag");
        }
        // I presume these are EXPLICIT encoded, so there is a full IA5 TLV
        // inside of the context-tagged TLVs. This is a zero-alloc hack.
        if (el.value[0] !== ASN1UniversalType.ia5String) {
            throw new Error("malformed NisNetgroupTripleSyntax: invalid construction");
        }
        switch (el.tagNumber) {
            case 0: h = el; break;
            case 1: u = el; break;
            case 2: d = el; break;
            default:
                throw new Error("malformed NisNetgroupTripleSyntax: invalid tag");
        }
    }
    // Validation is done as part of decoding.
    const hostname: string = h?.inner.ia5String.replaceAll(",", "") ?? "";
    const username: string = u?.inner.ia5String.replaceAll(",", "") ?? "";
    const domainname: string = d?.inner.ia5String.replaceAll(",", "") ?? "";
    const str = [ hostname, username, domainname ].join(",");
    return Buffer.from(`(${str})`, "ascii");
};

/**
 * This is defined in 
 * [IETF RFC 3687](https://www.rfc-editor.org/info/rfc3687/#section-3.2.2.1),
 * Section 3.2.2.1.
 * 
 * It is an LDAP-formatted Relative Distinguished Name (e.g. `cn=jwilbur`).
 */
export
const rdn: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    const r = _decode_RelativeDistinguishedName(value);
    // Using toLdapString() ensures that only IANA-registered LDAP attribute
    // types are displayed using textual names.
    const s = rdnToString(r, (atav) => atav.toLdapString());
    return Buffer.from(s, "utf-8");
};

export
const dn: LDAPSyntaxEncoder = (_desc, value, _options = {}): Uint8Array => {
    const r = _decode_RDNSequence(value);
    r.reverse(); // Remember, we have to reverse an LDAP DN to obtain an X.500 DN.
    // Using toLdapString() ensures that only IANA-registered LDAP attribute
    // types are displayed using textual names.
    const s = rdnSequenceToString(r, (atav) => atav.toLdapString());
    return Buffer.from(s, "utf-8");
};

/**
 * @summary Encode the Name and Optional UID syntax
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
 * A `#` produced by the distinguished name is not escaped further. Unrecognized
 * X.520 extension components cannot be represented and cause an error.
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
const nameAndOptionalUID: LDAPSyntaxEncoder = (desc, value, options = {}): Uint8Array => {
    requireElement(
        value,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "NameAndOptionalUID",
    );
    const components = _decodeSequence(value);
    if (components.length < 1 || components.length > 2) {
        throw new Error("Invalid LDAP NameAndOptionalUID.");
    }
    requireElement(
        components[0],
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "NameAndOptionalUID dn",
    );
    const name = dn(desc, components[0], options);
    if (components.length === 1) {
        return name;
    }
    if (
        components[1].tagClass !== ASN1TagClass.universal
        || components[1].tagNumber !== ASN1UniversalType.bitString
    ) {
        throw new Error("Invalid LDAP NameAndOptionalUID uid.");
    }
    const uid = bitString(desc, components[1], options);
    const encoded = new Uint8Array(name.length + 1 + uid.length);
    encoded.set(name, 0);
    encoded[name.length] = ASCII_HASH;
    encoded.set(uid, name.length + 1);
    return encoded;
};

function subtreeUniversal(value: ASN1Element, tag: number, constructed: boolean): void {
    if (value.tagClass !== ASN1TagClass.universal || value.tagNumber !== tag
        || value.construction !== (constructed ? ASN1Construction.constructed : ASN1Construction.primitive)) {
        throw new Error("Invalid subtree specification ASN.1 value.");
    }
}

function subtreeInner(value: ASN1Element, tag: number): ASN1Element {
    if (
        value.tagClass !== ASN1TagClass.context
        || value.tagNumber !== tag
        || value.construction !== ASN1Construction.constructed
    ) {
        throw new Error("Invalid subtree specification explicit tag.");
    }
    return value.inner;
}

function subtreeRefinementToString(value: ASN1Element, options: LDAPSyntaxEncoderOptions): string {
    const tag = value.tagNumber;
    if (tag < 0 || tag > 3) throw new Error("Unsupported refinement alternative.");
    const inner = subtreeInner(value, tag);
    if (tag === 0) {
        subtreeUniversal(inner, ASN1UniversalType.objectIdentifier, false);
        const identifier = inner.objectIdentifier;
        const numeric = identifier.toString();
        const name = options.nameOID?.(identifier) ?? numeric;
        return `item:${name}`;
    }
    if (tag === 3)
        return `not:${subtreeRefinementToString(inner, options)}`;
    subtreeUniversal(inner, ASN1UniversalType.set, true);
    // These are SET OF, whose elements may repeat a tag. The .set getter rejects that.
    const children = inner
        .setOf
        .map((child) => subtreeRefinementToString(child, options));
    return `${tag === 1 ? "and" : "or"}:{${children.join(", ")}}`;
}

/** Encode an ASN.1 SubtreeSpecification as LDAP text defined by RFC 3672. */
export
const subtreeSpec: LDAPSyntaxEncoder = (desc, value, options = {}): Uint8Array => {
    subtreeUniversal(value, ASN1UniversalType.sequence, true);
    const fields: string[] = [];
    const localName = (element: ASN1Element): string => {
        subtreeUniversal(element, ASN1UniversalType.sequence, true);
        const name = Buffer.from(dn(desc, element, options)).toString("utf-8");
        return `"${name.replaceAll('"', '""')}"`;
    };
    let previous = -1;
    for (const component of value.sequence) {
        const tag = component.tagNumber;
        if (component.tagClass !== ASN1TagClass.context || tag <= previous || tag > 4) {
            throw new Error("Unsupported or invalid subtree specification component.");
        }
        previous = tag;
        const inner = subtreeInner(component, tag);
        switch (tag) {
            case 0:
                fields.push(`base ${localName(inner)}`);
                break;
            case 1:
                subtreeUniversal(inner, ASN1UniversalType.set, true);
                fields.push(`specificExclusions {${inner.setOf.map((exclusion) => {
                    const choice = exclusion.tagNumber;
                    if (choice !== 0 && choice !== 1)
                        throw new Error("Unsupported specific exclusion.");
                    return (
                        (choice === 0
                            ? "chopBefore:"
                            : "chopAfter:")
                        + localName(subtreeInner(exclusion, choice))
                    );
                }).join(", ")}}`);
                break;
            case 2:
            case 3: {
                subtreeUniversal(inner, ASN1UniversalType.integer, false);
                const distance = inner.integer;
                if (distance < 0)
                    throw new Error("Negative subtree distance.");
                fields.push(`${tag === 2 ? "minimum" : "maximum"} ${distance}`);
                break;
            }
            case 4:
                fields.push(`specificationFilter ${subtreeRefinementToString(inner, options)}`);
                break;
        }
    }
    return Buffer.from(fields.length ? `{ ${fields.join(", ")} }` : "{}", "utf-8");
};
