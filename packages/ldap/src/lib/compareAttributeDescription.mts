import type { AttributeDescription } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/AttributeDescription.ta.mjs";
import bytesToBuffer from "./utils/bytesToBuffer.mjs";

const ASCII_MAX_OCTET = 0x7f;

function normalizeASCII(description: AttributeDescription): string | undefined {
    for (let i = 0; i < description.length; i++) {
        if (description[i] > ASCII_MAX_OCTET) {
            return undefined;
        }
    }
    return bytesToBuffer(description)
        .toString("latin1")
        .toLowerCase();
}

function optionSet(description: string, separator: number): Set<string> {
    const options = new Set<string>();
    let start = separator + 1;
    while (true) {
        const next = description.indexOf(";", start);
        options.add(description.slice(start, next === -1 ? undefined : next));
        if (next === -1) {
            return options;
        }
        start = next + 1;
    }
}

/**
 * @summary Compare two `AttributeDescription`s
 * @description
 * 
 * Compares attribute type identifiers and sets of options case-insensitively.
 * Option order and repetition do not affect equality. Attribute types are
 * compared textually; schema aliases and subtypes are not resolved.
 * Other syntax validation is left to the caller. Non-ASCII descriptions might
 * match, if they are byte-for-byte identical.
 * 
 * @param a One `AttributeDescription`
 * @param b The other
 * @returns Whether they match
 * @function
 */
export
function compareAttributeDescription (a: AttributeDescription, b: AttributeDescription): boolean {
    if (Buffer.compare(a, b) === 0) {
        return true; // Zero-allocation fast path
    }
    const aText = normalizeASCII(a);
    if (aText === undefined) {
        return false;
    }
    const bText = normalizeASCII(b);
    if (bText === undefined) {
        return false;
    }
    const aSeparator = aText.indexOf(";");
    const bSeparator = bText.indexOf(";");
    const aType = aSeparator === -1
        ? aText
        : aText.slice(0, aSeparator)
        ;
    const bType = bSeparator === -1
        ? bText
        : bText.slice(0, bSeparator)
        ;
    if (aType !== bType) {
        return false;
    }
    if (aSeparator === -1 || bSeparator === -1) {
        return aSeparator === bSeparator;
    }
    const aOptions = optionSet(aText, aSeparator);
    const bOptions = optionSet(bText, bSeparator);
    if (aOptions.size !== bOptions.size) {
        return false;
    }
    for (const option of aOptions) {
        if (!bOptions.has(option)) {
            return false;
        }
    }
    return true;
}

export default compareAttributeDescription;
