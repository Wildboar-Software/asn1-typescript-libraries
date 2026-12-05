import type LDAPSyntaxDecoder from "./types/LDAPSyntaxDecoder.mjs";
import {
    ASN1Element,
    BERElement,
    ASN1TagClass,
    ASN1Construction,
    ASN1UniversalType,
    isPrintableString,
} from "@wildboar/asn1";
import {
    _encodePrintableString,
    _encodeNumericString,
    _encodeUTF8String,
    BER,
} from "@wildboar/asn1/functional";
import decodeLDAPOID from "./decodeLDAPOID.mjs";
import bytesToBuffer from "./utils/bytesToBuffer.mjs";
import { Buffer } from "node:buffer";

const ASCII_SINGLE_QUOTE = 0x27;
const ASCII_HYPHEN = 0x2d;
const ASCII_ZERO = 0x30;
const ASCII_ONE = 0x31;
const ASCII_NINE = 0x39;
const ASCII_UPPERCASE_B = 0x42;
const ASCII_LOWERCASE_B = 0x62;
const BIT_STRING_WRAPPER_LENGTH = 3; // Two quotes and a B suffix.
const POSTAL_ESCAPE_LENGTH = 3; // A backslash and two hexadecimal digits.
const POSTAL_DOLLAR_ESCAPE = "\\24";
const POSTAL_BACKSLASH_ESCAPE = "\\5C";
const POSTAL_BACKSLASH_ESCAPE_LOWERCASE = "\\5c";
const IA5_MAX_OCTET = 0x7f; // IA5String uses seven-bit ASCII.
const MAX_ALWAYS_SAFE_INTEGER_DIGITS = 15; // Every 15-digit integer fits in a safe JavaScript number.
const DECIMAL_RADIX = 10;
const ASCII_CASE_OFFSET = "a".charCodeAt(0) - "A".charCodeAt(0);
const UUID_TEXT_LENGTH = 36; // 8-4-4-4-12 hexadecimal digits and four hyphens.
const UUID_OCTET_LENGTH = 16;
const UUID_TEXT_PATTERN = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

export
const bitString: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    if (
        value.length < BIT_STRING_WRAPPER_LENGTH
        || value[0] !== ASCII_SINGLE_QUOTE
        || value[value.length - 2] !== ASCII_SINGLE_QUOTE
        || (value[value.length - 1] !== ASCII_UPPERCASE_B
            && value[value.length - 1] !== ASCII_LOWERCASE_B)
    ) {
        throw new Error("Invalid LDAP Bit String.");
    }
    for (let i = 1; i < value.length - 2; i++) {
        if (value[i] !== ASCII_ZERO && value[i] !== ASCII_ONE) {
            throw new Error("Invalid LDAP Bit String digit.");
        }
    }
    const bits = new Uint8ClampedArray(value.length - BIT_STRING_WRAPPER_LENGTH);
    for (let i = 0; i < bits.length; i++) {
        bits[i] = value[i + 1] - ASCII_ZERO;
    }
    return new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.bitString,
        bits,
    );
};

/** Match an uppercase ASCII token using ABNF's case-insensitive rules. */
function matchesBooleanToken(value: Uint8Array, uppercase: string): boolean {
    if (value.length !== uppercase.length) {
        return false;
    }
    for (let i = 0; i < value.length; i++) {
        const letter = uppercase.charCodeAt(i);
        if (value[i] !== letter && value[i] !== letter + ASCII_CASE_OFFSET) {
            return false;
        }
    }
    return true;
}

export
const boolean_: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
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
const countryString: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    if (value.length !== 2) {
        throw new Error();
    }
    return new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.printableString,
        (value instanceof Buffer)
            ? value.toString("latin1")
            : bytesToBuffer(value).toString("latin1"),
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
const deliveryMethod: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    const v = (value instanceof Buffer)
        ? value.toString("latin1")
        : bytesToBuffer(value).toString("latin1");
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
const directoryString: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    if (value.length === 0) {
        throw new Error("LDAP Directory String must not be empty.");
    }
    const bytes = Buffer.from(value);
    new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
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
// 3.3.10. Enhanced Guide ....................................11
// 3.3.11. Facsimile Telephone Number ........................12
// 3.3.12. Fax ...............................................12

export
const generalizedTime: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    const el = new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.generalizedTime,
    );
    el.value = Buffer.from(value);
    return el;
};

// 3.3.14. Guide .............................................14

export
const ia5String: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    const bytes = Buffer.from(value);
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
const integer: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    // RFC 4517 permits "0", or an optional minus and a nonzero digit followed by digits.
    const negative = value[0] === ASCII_HYPHEN;
    const digitStart = negative ? 1 : 0;
    if (
        value.length === digitStart
        || (value[digitStart] === ASCII_ZERO && (negative || value.length - digitStart !== 1))
    ) {
        throw new Error("Invalid LDAP Integer.");
    }
    for (let i = digitStart; i < value.length; i++) {
        if (value[i] < ASCII_ZERO || value[i] > ASCII_NINE) {
            throw new Error("Invalid LDAP Integer.");
        }
    }
    const str = bytesToBuffer(value).toString("latin1");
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
const jpeg: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    return new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.octetString,
        value,
    );
};

// 3.3.18. LDAP Syntax Description ...........................16
// 3.3.19. Matching Rule Description .........................16
// 3.3.20. Matching Rule Use Description .....................17
// 3.3.21. Name and Optional UID .............................17
// 3.3.22. Name Form Description .............................18
// 3.3.23. Numeric String ....................................18

export
const numericString: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    const str = (value instanceof Buffer)
        ? value.toString("latin1")
        : bytesToBuffer(value).toString("latin1");
    const el = new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.numericString,
    );
    el.numericString = str;
    return el;
};

// 3.3.24. Object Class Description ..........................18

export
const octetString: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    return new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.octetString,
        value,
    );
};

// 3.3.26. OID ...............................................19

export
const oid: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    return new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.objectIdentifier,
        decodeLDAPOID(value),
    );
};

// 3.3.27. Other Mailbox .....................................20

export
const otherMailbox: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    const bytes = bytesToBuffer(value);
    const separator = bytes.indexOf("$");
    if (separator <= 0) {
        throw new Error("LDAP Other Mailbox requires a nonempty type and a separator.");
    }
    const mailboxType = bytes.toString("latin1", 0, separator);
    if (!isPrintableString(mailboxType)) {
        throw new Error("Invalid LDAP Other Mailbox type.");
    }
    for (let i = separator + 1; i < bytes.length; i++) {
        if (bytes[i] > IA5_MAX_OCTET) {
            throw new Error("Invalid LDAP Other Mailbox IA5 string.");
        }
    }
    const mailbox = bytes.toString("latin1", separator + 1);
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
const postalAddress: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    const str = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(value);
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
const printableString: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    const str = (value instanceof Buffer)
        ? value.toString("latin1")
        : bytesToBuffer(value).toString("latin1");
    const el = new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.printableString,
    );
    el.printableString = str;
    return el;
};

// 3.3.30. Substring Assertion ...............................22

export
const telephoneNumber: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    const str = (value instanceof Buffer)
        ? value.toString("latin1")
        : bytesToBuffer(value).toString("latin1");
    const el = new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.printableString,
    );
    el.printableString = str;
    return el;
};

// 3.3.32. Teletex Terminal Identifier .......................23
// 3.3.33. Telex Number ......................................24

export
const utcTime: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    const el = new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.utcTime,
    );
    el.value = Buffer.from(value);
    return el;
};

/**
 * Specified in IETF RFC 4530: https://datatracker.ietf.org/doc/html/rfc4530
 *
 * @param value
 * @returns
 */
export
const uuid: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    if (value.length !== UUID_TEXT_LENGTH) {
        throw new Error("Invalid LDAP UUID length.");
    }
    const text = bytesToBuffer(value).toString("latin1");
    if (!UUID_TEXT_PATTERN.test(text)) {
        throw new Error("Invalid LDAP UUID format.");
    }
    const octets = Buffer.from(text.replace(/-/g, ""), "hex");
    if (octets.length !== UUID_OCTET_LENGTH) {
        throw new Error("Invalid LDAP UUID length.");
    }
    return new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.octetString,
        octets,
    );
};

// From IETF RFC 4523: https://www.rfc-editor.org/rfc/rfc4523.html

export
const certificate: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    const el = new BERElement();
    el.fromBytes(value);
    return el;
};

export
const certificateList: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    const el = new BERElement();
    el.fromBytes(value);
    return el;
};

export
const certificatePair: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    const el = new BERElement();
    el.fromBytes(value);
    return el;
};

export
const supportedAlgorithm: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    const el = new BERElement();
    el.fromBytes(value);
    return el;
};

// export
// const certificateExactAssertion: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {

// };

// export
// const certificateAssertion: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {

// };

// export
// const certificatePairExactAssertion: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {

// };

// export
// const certificatePairAssertion: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {

// };

// export
// const certificateListExactAssertion: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {

// };

// export
// const certificateListAssertion: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {

// };

// export
// const algorithmIdentifier: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {

// };

// export
// const authPasswordSyntax: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
//     const str = Buffer.from(value).toString("utf-8");
// };

// export
// const componentFilter: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
//     const str = Buffer.from(value).toString("utf-8");
// };

export
const null_: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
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
const countryString3c: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    const str = Buffer.from(
        value.buffer,
        value.byteOffset,
        value.byteLength,
    ).toString("latin1");
    if (str.length > 3 || !/[A-Z]/.test(str)) {
        throw new Error();
    }
    return _encodePrintableString(str, BER);
};

export
const countryString3n: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    const str = Buffer.from(
        value.buffer,
        value.byteOffset,
        value.byteLength,
    ).toString("latin1");
    if (str.length > 3 || !/\d+/.test(str)) {
        throw new Error();
    }
    return _encodeNumericString(str, BER);
};

export
const dnsString: LDAPSyntaxDecoder = (value: Uint8Array): ASN1Element => {
    const str = Buffer.from(
        value.buffer,
        value.byteOffset,
        value.byteLength,
    ).toString("utf-8");
    return _encodeUTF8String(str, BER);
};
