import {
    commonFolding,
    control,
    format,
    fullFolding,
    mark,
    noncharacter,
    normalizationCorrections,
    privateUse,
    separator,
    surrogate,
    unassigned,
} from "./unicode32Data.mjs";

// The vendored expressions contain UTF-16 surrogate-pair patterns and are
// deliberately non-Unicode-mode expressions. Preserve that when combining them.
// From Jonathan M. Wilbur: I confirmed this is what is prohibited in X.520, Section 7.4.
export const prohibitedUnicode32: RegExp = new RegExp(
    `(?:${unassigned.source}|${privateUse.source}|${surrogate.source}|${noncharacter.source}|\\uFFFD)`,
);
export const leadingMarkUnicode32: RegExp = new RegExp(`^(?:${mark.source})`);
export const markUnicode32: RegExp = mark;
export const mappedToNothingUnicode32: RegExp = new RegExp(
    `(?:[\\u00AD\\u1806\\u034F\\u180B-\\u180D\\uFE00-\\uFE0F\\uFFFC\\u200B]|${control.source}|${format.source})+`,
    "g",
);
export const separatorsUnicode32: RegExp = new RegExp(`(?:${separator.source})`, "g");

/**
 * Characters mapped to SPACE by X.520 clause 7.2. This expression is derived
 * from the Unicode 3.2 Separator category, excluding U+0020 (already SPACE)
 * and U+200B (mapped to nothing), and adding TAB, LF, VT, FF, CR, and NEL.
 * It is a mapping expression, not the Unicode Separator category itself.
 *
 * Apply it before {@link mappedToNothingUnicode32} so the six controls are
 * mapped to SPACE rather than deleted.
 */
export const mappedToSpaceUnicode32: RegExp = new RegExp(
    `(?:[\\t\\n\\v\\f\\r\\u0085]|(?![ \\u200B])(?:${separator.source}))`,
    "g",
);

/**
 * Normalize assigned Unicode 3.2 characters using NFKC. Unicode normalization
 * is stable for characters assigned in 3.2, except for five CJK compatibility
 * ideographs corrected after 3.2. Restore their 3.2 decompositions first.
 * Inputs must not contain unassigned 3.2 code points.
 *
 * https://www.unicode.org/versions/corrigendum4.html
 */
export function normalizeUnicode32 (value: string): string {
    const corrected = value.replace(/[\u{2F868}\u{2F874}\u{2F91F}\u{2F95F}\u{2F9BF}]/gu, (ch) => {
        const decomposition = normalizationCorrections.get(ch.codePointAt(0)!);
        return decomposition ? String.fromCodePoint(...decomposition) : ch;
    });
    return corrected.normalize("NFKC");
}

/** Unicode 3.2 default full case folding, corresponding to RFC 3454 B.3. */
function foldB3 (value: string): string {
    let output = "";
    for (const ch of value) {
        const cp = ch.codePointAt(0)!;
        const full = fullFolding.get(cp);
        if (full) {
            output += String.fromCodePoint(...full);
            continue;
        }
        const common = commonFolding.get(cp);
        output += common !== undefined
            ? String.fromCodePoint(common)
            : ch;
    }
    return output;
}

/**
 * AI assures me that this is limited to 1,345 entries.
 */
const b2Cache = new Map<number, string>();

/**
 * Derive RFC 3454 B.2 from Unicode 3.2 full case folding and NFKC, using the
 * algorithm in RFC 3454 section 3.2. Input must be one assigned code point.
 */
export function foldB2Character (ch: string): string {
    const cp = ch.codePointAt(0)!;
    if (cp < 0x80) {
        // This is ASCII lowercasing. You just add 0x20.
        return (cp >= 0x41 && cp <= 0x5A)
            ? String.fromCharCode(cp + 0x20)
            : ch;
    }
    const cached = b2Cache.get(cp);
    if (cached !== undefined) {
        return cached;
    }
    // Yes, this double fold and normalize approach is the actual procedure.
    const folded = foldB3(ch);
    const b = normalizeUnicode32(folded);
    const c = normalizeUnicode32(foldB3(b));
    const result = b === c
        ? folded
        : c;
    if (result !== ch) {
        b2Cache.set(cp, result);
    }
    return result;
}

export function foldUnicode32 (value: string): string {
    let output = "";
    for (const ch of value) {
        output += foldB2Character(ch);
    }
    return output;
}
