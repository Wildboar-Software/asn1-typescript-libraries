const ASCII_SPACE = 0x20;
const ASCII_QUOTE = 0x22;
const ASCII_HYPHEN = 0x2d;
const ASCII_ZERO = 0x30;
const ASCII_NINE = 0x39;
const ASCII_UPPERCASE_A = 0x41;
const ASCII_UPPERCASE_Z = 0x5a;
const ASCII_LOWERCASE_A = 0x61;
const ASCII_LOWERCASE_Z = 0x7a;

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

function codeAt(c: GserCursor): number {
    return c.text.charCodeAt(c.i);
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
