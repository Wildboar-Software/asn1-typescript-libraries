const ASCII_SPACE = 0x20;
const ASCII_QUOTE = 0x22;
const ASCII_SQUOTE = 0x27;
const ASCII_COMMA = 0x2c;
const ASCII_HYPHEN = 0x2d;
const ASCII_DOT = 0x2e;
const ASCII_ZERO = 0x30;
const ASCII_NINE = 0x39;
const ASCII_COLON = 0x3a;
const ASCII_UPPERCASE_A = 0x41;
const ASCII_UPPERCASE_B = 0x42;
const ASCII_UPPERCASE_F = 0x46;
const ASCII_UPPERCASE_H = 0x48;
const ASCII_UPPERCASE_Z = 0x5a;
const ASCII_LOWERCASE_A = 0x61;
const ASCII_LOWERCASE_Z = 0x7a;
const ASCII_OPEN_BRACE = 0x7b;
const ASCII_CLOSE_BRACE = 0x7d;

/** Mutable index into a GSER character string. */
export interface GserCursor {
    readonly text: string;
    i: number;
    /**
     * Index of the first `""` in the remainder scanned on the first
     * quoted-string read, or `-1` if none. Unset until that scan.
     */
    firstDoubledQuote?: number;
}

export function codeAt(c: GserCursor): number {
    return c.text.charCodeAt(c.i);
}

function isHexDigit(code: number): boolean {
    return isDecimalDigit(code)
        || (code >= ASCII_UPPERCASE_A && code <= ASCII_UPPERCASE_F);
}

function isDecimalDigit(code: number): boolean {
    return code >= ASCII_ZERO && code <= ASCII_NINE;
}

function isAlphanumeric(code: number): boolean {
    return (
        isDecimalDigit(code)
        || (code >= ASCII_UPPERCASE_A && code <= ASCII_UPPERCASE_Z)
        || (code >= ASCII_LOWERCASE_A && code <= ASCII_LOWERCASE_Z)
    );
}

/** Skip RFC 3641 `sp` (zero or more SPACE characters). */
export function skipGserSpaces(c: GserCursor): void {
    while (codeAt(c) === ASCII_SPACE) {
        c.i++;
    }
}

/** Require `expected` at the cursor. */
export function expectGser(c: GserCursor, expected: string, name: string): void {
    if (!c.text.startsWith(expected, c.i)) {
        throw new Error(`Invalid GSER ${name}.`);
    }
    c.i += expected.length;
}

/** Require RFC 3641 `msp` (one or more SPACE characters). */
export function expectGserSpaces(c: GserCursor, name: string): void {
    if (codeAt(c) !== ASCII_SPACE) {
        throw new Error(`Invalid GSER ${name}.`);
    }
    skipGserSpaces(c);
}

/**
 * Read an RFC 3641 `identifier`.
 *
 * Identifiers start with a lowercase letter and may contain letters,
 * digits, and interior hyphens.
 */
export function readGserIdentifier(c: GserCursor): string {
    const start = c.i;
    const first = codeAt(c);
    if (first < ASCII_LOWERCASE_A || first > ASCII_LOWERCASE_Z) {
        throw new Error("Invalid GSER identifier.");
    }
    c.i++;
    while (c.i < c.text.length) {
        const code = codeAt(c);
        if (isAlphanumeric(code)) {
            c.i++;
            continue;
        }
        if (
            code === ASCII_HYPHEN
            && isAlphanumeric(c.text.charCodeAt(c.i + 1))
        ) {
            c.i++;
            continue;
        }
        break;
    }
    return c.text.slice(start, c.i);
}

/**
 * Read an RFC 3641 `IntegerValue` without a named number list.
 */
export function readGserInteger(c: GserCursor): string {
    const start = c.i;
    if (codeAt(c) === ASCII_HYPHEN) {
        c.i++;
        readGserPositiveNumber(c);
        return c.text.slice(start, c.i);
    }
    if (codeAt(c) === ASCII_ZERO) {
        c.i++;
        if (isDecimalDigit(codeAt(c))) {
            throw new Error("Invalid GSER INTEGER.");
        }
        return "0";
    }
    readGserPositiveNumber(c);
    return c.text.slice(start, c.i);
}

function readGserPositiveNumber(c: GserCursor): void {
    const first = codeAt(c);
    if (first < ASCII_ZERO + 1 || first > ASCII_NINE) {
        throw new Error("Invalid GSER INTEGER.");
    }
    c.i++;
    while (isDecimalDigit(codeAt(c))) {
        c.i++;
    }
}

/**
 * Read a GSER double-quoted string. Embedded quotes are doubled.
 *
 * On the first call, the remainder of `c.text` is scanned for `""` and
 * the first index is stored on the cursor. When none exist, the value is
 * a slice up to the next `"`.
 */
export function readGserQuotedString(c: GserCursor): string {
    if (c.firstDoubledQuote === undefined) {
        c.firstDoubledQuote = c.text.indexOf("\"\"", c.i);
    }
    expectGser(c, "\"", "quoted string");
    if (c.firstDoubledQuote < 0) {
        const end = c.text.indexOf("\"", c.i);
        if (end < 0) {
            throw new Error("Unterminated GSER quoted string.");
        }
        const value = c.text.slice(c.i, end);
        c.i = end + 1;
        return value;
    }
    let value = "";
    while (c.i < c.text.length) {
        if (codeAt(c) === ASCII_QUOTE) {
            if (c.text.charCodeAt(c.i + 1) === ASCII_QUOTE) {
                value += "\"";
                c.i += 2;
                continue;
            }
            c.i++;
            return value;
        }
        value += c.text[c.i++];
    }
    throw new Error("Unterminated GSER quoted string.");
}

/** Quote a string for GSER, doubling embedded double quotes. */
export function quoteGserString(value: string): string {
    return `"${value.replaceAll("\"", "\"\"")}"`;
}

export function isGserOpenBrace(c: GserCursor): boolean {
    return codeAt(c) === ASCII_OPEN_BRACE;
}

export function isGserCloseBrace(c: GserCursor): boolean {
    return codeAt(c) === ASCII_CLOSE_BRACE;
}

export function isGserQuote(c: GserCursor): boolean {
    return codeAt(c) === ASCII_QUOTE;
}

export function isGserSquote(c: GserCursor): boolean {
    return codeAt(c) === ASCII_SQUOTE;
}

export function expectGserColon(c: GserCursor, name: string): void {
    expectGser(c, ":", name);
}

/**
 * Read an RFC 3641 `hstring` (`'...'H`) as octets.
 *
 * An odd number of hexadecimal digits pads a trailing zero nibble.
 */
export function readGserOctetString(c: GserCursor): Uint8Array {
    expectGser(c, "'", "OCTET STRING");
    const start = c.i;
    while (c.i < c.text.length && isHexDigit(codeAt(c))) {
        c.i++;
    }
    const hex = c.text.slice(start, c.i);
    expectGser(c, "'H", "OCTET STRING");
    const padded = hex.length % 2 === 0 ? hex : `${hex}0`;
    return Buffer.from(padded, "hex");
}

/** Encode octets as an RFC 3641 `hstring`. */
export function encodeGserOctetString(octets: Uint8Array): string {
    return `'${Buffer.from(octets).toString("hex").toUpperCase()}'H`;
}

/**
 * Read RFC 3641 `numeric-oid` / `descr`.
 */
export function readGserObjectIdentifierText(c: GserCursor): string {
    const start = c.i;
    const first = codeAt(c);
    if (
        (first >= ASCII_UPPERCASE_A && first <= ASCII_UPPERCASE_Z)
        || (first >= ASCII_LOWERCASE_A && first <= ASCII_LOWERCASE_Z)
    ) {
        c.i++;
        while (c.i < c.text.length) {
            const code = codeAt(c);
            if (isAlphanumeric(code) || code === ASCII_HYPHEN) {
                c.i++;
                continue;
            }
            break;
        }
        return c.text.slice(start, c.i);
    }
    readGserOidComponent(c);
    let components = 1;
    while (codeAt(c) === ASCII_DOT) {
        c.i++;
        readGserOidComponent(c);
        components++;
    }
    if (components < 2) {
        throw new Error("Invalid GSER OBJECT IDENTIFIER.");
    }
    return c.text.slice(start, c.i);
}

function readGserOidComponent(c: GserCursor): void {
    if (codeAt(c) === ASCII_ZERO) {
        c.i++;
        if (isDecimalDigit(codeAt(c))) {
            throw new Error("Invalid GSER OBJECT IDENTIFIER.");
        }
        return;
    }
    readGserPositiveNumber(c);
}

/**
 * Read an RFC 3641 `ComponentList` in definition order.
 *
 * Unknown identifiers and out-of-order components are rejected.
 */
export function readGserComponentList(
    c: GserCursor,
    name: string,
    components: readonly {
        id: string;
        read: (c: GserCursor) => void;
    }[],
): void {
    skipGserSpaces(c);
    expectGser(c, "{", name);
    skipGserSpaces(c);
    if (isGserCloseBrace(c)) {
        c.i++;
        return;
    }
    let allowed = 0;
    while (true) {
        const id = readGserIdentifier(c);
        const index = components.findIndex((component, i) => i >= allowed && component.id === id);
        if (index < 0) {
            throw new Error(`Invalid GSER ${name} component.`);
        }
        expectGserSpaces(c, id);
        components[index].read(c);
        allowed = index + 1;
        skipGserSpaces(c);
        if (codeAt(c) === ASCII_COMMA) {
            c.i++;
            skipGserSpaces(c);
            continue;
        }
        expectGser(c, "}", name);
        return;
    }
}

/**
 * Read an RFC 3641 `SequenceOfValue`.
 */
export function readGserSequenceOf<T>(
    c: GserCursor,
    name: string,
    readOne: (c: GserCursor) => T,
    min: number,
): T[] {
    skipGserSpaces(c);
    expectGser(c, "{", name);
    skipGserSpaces(c);
    if (isGserCloseBrace(c)) {
        if (min > 0) {
            throw new Error(`Invalid GSER ${name}.`);
        }
        c.i++;
        return [];
    }
    const items = [ readOne(c) ];
    skipGserSpaces(c);
    while (codeAt(c) === ASCII_COMMA) {
        c.i++;
        skipGserSpaces(c);
        items.push(readOne(c));
        skipGserSpaces(c);
    }
    expectGser(c, "}", name);
    if (items.length < min) {
        throw new Error(`Invalid GSER ${name}.`);
    }
    return items;
}

/** Format a GSER `ComponentList` / `SequenceOfValue`. */
export function formatGserSequence(fields: string[]): string {
    return fields.length > 0 ? `{ ${fields.join(", ")} }` : "{}";
}

/**
 * Read an RFC 3641 BIT STRING `bstring`, `hstring`, or named `bit-list`.
 */
export function readGserBitString(
    c: GserCursor,
    namedBits: Readonly<Record<string, number>> | undefined,
    name: string,
): number[] {
    if (isGserOpenBrace(c)) {
        if (!namedBits) {
            throw new Error(`Invalid GSER ${name}.`);
        }
        const bits: number[] = [];
        const seen = new Set<string>();
        readGserSequenceOf(c, name, (inner) => {
            const id = readGserIdentifier(inner);
            const bit = namedBits[id];
            if (bit === undefined || seen.has(id)) {
                throw new Error(`Invalid GSER ${name}.`);
            }
            seen.add(id);
            bits[bit] = 1;
            return id;
        }, 0);
        for (let i = 0; i < bits.length; i++) {
            if (bits[i] !== 1) {
                bits[i] = 0;
            }
        }
        return bits;
    }
    expectGser(c, "'", name);
    const start = c.i;
    while (c.i < c.text.length && codeAt(c) !== ASCII_SQUOTE) {
        c.i++;
    }
    const digits = c.text.slice(start, c.i);
    expectGser(c, "'", name);
    const suffix = codeAt(c);
    c.i++;
    if (suffix === ASCII_UPPERCASE_B) {
        const bits: number[] = [];
        for (let i = 0; i < digits.length; i++) {
            const digit = digits.charCodeAt(i);
            if (digit !== ASCII_ZERO && digit !== ASCII_ZERO + 1) {
                throw new Error(`Invalid GSER ${name}.`);
            }
            bits.push(digit - ASCII_ZERO);
        }
        return bits;
    }
    if (suffix === ASCII_UPPERCASE_H) {
        for (let i = 0; i < digits.length; i++) {
            if (!isHexDigit(digits.charCodeAt(i))) {
                throw new Error(`Invalid GSER ${name}.`);
            }
        }
        const padded = digits.length % 2 === 0 ? digits : `${digits}0`;
        const octets = Buffer.from(padded, "hex");
        const bits: number[] = [];
        const bitLength = digits.length * 4;
        for (let i = 0; i < bitLength; i++) {
            bits.push((octets[i >> 3] >> (7 - (i & 7))) & 1);
        }
        return bits;
    }
    throw new Error(`Invalid GSER ${name}.`);
}

/** Encode 1-bits as an RFC 3641 named `bit-list`. */
export function encodeGserNamedBitList(
    bits: ArrayLike<number>,
    names: readonly string[],
): string {
    const identifiers: string[] = [];
    for (let i = 0; i < names.length; i++) {
        if (bits[i]) {
            identifiers.push(names[i]);
        }
    }
    return formatGserSequence(identifiers);
}

