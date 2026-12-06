import { teletexToString } from "@wildboar/teletex";

/**
 * Compare standard attribute values according to X.402 §18.4(f, g, j).
 * Set `printableOrNumeric` when both values use those ASCII-only syntaxes.
 */
export function standardAttributeValuesAreEqual(
    a: string | undefined,
    b: string | undefined,
    printableOrNumeric = false,
): boolean {
    if (a === undefined || b === undefined) {
        return a === b;
    }
    const normalize = (value: string): string => {
        let start = 0;
        let end = value.length;
        while (value[start] === " ") start++;
        while (end > start && value[end - 1] === " ") end--;
        const spaced = value.slice(start, end).replace(/ +/g, " ");
        return printableOrNumeric
            ? spaced.toUpperCase()
            : spaced.normalize("NFC").toLowerCase().toUpperCase().normalize("NFC");
    };
    return normalize(a) === normalize(b);
}

/** Decode Teletex after removing the insignificant controls and underline. */
function comparableTeletex(value: Uint8Array): string {
    const bytes: number[] = [];
    for (const byte of value) {
        if ([0x0e, 0x0f, 0x19, 0x1b, 0x1d, 0x8e, 0x8f].includes(byte)) {
            throw new SyntaxError("Teletex character-set switching is not supported");
        }
        if ([0x90, 0x98, 0x9b, 0x9d, 0x9e, 0x9f].includes(byte)) {
            throw new SyntaxError("Teletex control sequences are not supported");
        }
        if (byte === 0xcc || byte < 0x20 || (byte >= 0x7f && byte <= 0x9f)) {
            continue;
        }
        bytes.push(byte);
    }
    return teletexToString(Uint8Array.from(bytes));
}

/** Compare Teletex values according to X.402 §18.4(f–i). */
export function teletexValuesAreEqual(a: Uint8Array | undefined, b: Uint8Array | undefined): boolean {
    if (a === undefined || b === undefined) {
        return a === b;
    }
    return standardAttributeValuesAreEqual(comparableTeletex(a), comparableTeletex(b));
}
