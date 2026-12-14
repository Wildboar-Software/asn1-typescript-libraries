import {
    foldUnicode32,
    leadingMarkUnicode32,
    mappedToNothingUnicode32,
    mappedToSpaceUnicode32,
    markUnicode32,
    normalizeUnicode32,
    prohibitedUnicode32,
} from "./unicode32.mjs";

/**
 * Derived clause 7.2 SPACE mapping; see {@link mappedToSpaceUnicode32}.
 */
const mappedToSpace: RegExp = mappedToSpaceUnicode32;

/**
 * Clause 7.2 map-to-nothing: SOFT HYPHEN, MONGOLIAN TODO SOFT
 * HYPHEN, COMBINING GRAPHEME JOINER, Mongolian free-variation
 * selectors, variation selectors U+FE00..U+FE0F, OBJECT
 * REPLACEMENT CHARACTER, ZERO WIDTH SPACE, remaining controls,
 * and remaining format characters.
 */
const mappedToNothing: RegExp = mappedToNothingUnicode32;

/**
 * Code units outside printable ASCII. Used only as a reject for the
 * long-string scan, so it stays non-global and `test` cannot stick.
 */
const notPlainAscii: RegExp = /[^\u0020-\u007E]/;

/**
 * Leading or trailing U+0020, or a run of U+0020 spaces. Other
 * separators have already been mapped to U+0020.
 */
const needsInsignificantSpaceRemoval: RegExp = /^ |  | $/;

const insignificantSpaces: RegExp = / +/g;
const spaceFollowedByMark: RegExp = new RegExp(` (?:${markUnicode32.source})`);

const SPACE: number = 0x20;

/**
 * Above this length, a string that is not printable ASCII is prepared
 * with the regexp steps directly. A character scan is faster for
 * shorter strings and for printable ASCII of any length. It is slower
 * when a mapped character sits near the end of a longer string: the
 * scan walks the whole string and then so does `replace`.
 */
const SCAN_LIMIT: number = 64;

/**
 * Unassigned, private-use, noncharacter, and surrogate code points, and
 * U+FFFD, are prohibited. The Unicode 3.2 surrogate expression distinguishes
 * well-formed UTF-16 pairs from unpaired code units.
 *
 * Unicode properties are from Unicode 3.2. This expression checks individual
 * code points, not the separate rule against a leading combining character or
 * an empty string.
 */
export const prohibitedCharacters: RegExp = prohibitedUnicode32;

/** A normalized string must not start with a combining character. */
const leadingCombiningCharacter: RegExp = leadingMarkUnicode32;

/**
 * Apply RFC 3454 B.2, derived from Unicode 3.2 full case folding.
 */
function foldCase (str: string): string {
    if (!notPlainAscii.test(str)) {
        return str.toLowerCase();
    }
    return foldUnicode32(str);
}

export interface PrepStringOptions {
    /**
     * Clause 7.2: case-fold as in IETF RFC 3454 B.2 during Map.
     * Used by case-ignore and stored-prefix matchers.
     */
    readonly caseFold?: boolean;
    /**
     * The caller indicates that every character is printable ASCII
     * (U+0020..U+007E). Currently informational only: preparation does not
     * use this flag to skip validation or change its behavior.
     */
    readonly isPrintable?: boolean;
}

/**
 * Clause 7.6.1. A run of spaces becomes one SPACE, and leading and
 * trailing SPACE are removed. A string of only spaces becomes one SPACE.
 * Single internal U+0020s are already in that form; `replace` would
 * still allocate a new string for them.
 */
function removeInsignificantSpaces (mapped: string): string {
    if (!needsInsignificantSpaceRemoval.test(mapped)) {
        return mapped;
    }
    // A space followed by a combining mark is not an insignificant space.
    if (!spaceFollowedByMark.test(mapped)) {
        const trimmed: string = mapped.replace(insignificantSpaces, " ").trim();
        return trimmed.length === 0 ? " " : trimmed;
    }
    let output = "";
    let pendingSpace = false;
    const chars = [...mapped];
    for (let i = 0; i < chars.length; i++) {
        const ch = chars[i];
        if (ch === " " && !(chars[i + 1] && markUnicode32.test(chars[i + 1]))) {
            pendingSpace = true;
        } else {
            if (pendingSpace && output.length > 0) output += " ";
            output += ch;
            pendingSpace = false;
        }
    }
    return output.length === 0 ? " " : output;
}

/**
 * Map, normalize, prohibit, and insignificant-space removal, always
 * running the regexp steps. Used when the string is longer than
 * {@link SCAN_LIMIT} and is not printable ASCII.
 */
function prepStringGeneral (str: string, caseFold: boolean): string | undefined {
    // 7.2: Map. SPACE mappings precede deletion of remaining controls.
    let mapped: string = str
        .replace(mappedToSpace, " ")
        .replace(mappedToNothing, "");
    // Unicode 3.2 unassigned code points have no 3.2 mapping or
    // normalization. Reject them before a newer runtime can transform them.
    if (caseFold) {
        mapped = foldCase(mapped);
    }
    // Comment by Jonathan M. Wilbur (not AI):
    // I checked: there are only control characters above ASCII (>0x7F)
    // to the first Unicode code point that needs normalization (0x0A).
    // It is safe to say that normalization will virtually always be needed if
    // the input isn't plain ASCII.
    mapped = normalizeUnicode32(mapped); // 7.3: Normalize
    if (mapped.length === 0 || leadingCombiningCharacter.test(mapped)) {
        return undefined;
    }
    return removeInsignificantSpaces(mapped);
}

/**
 * Prepare a short string or any printable ASCII string by scanning
 * it once.
 *
 * This is the path taken when {@link prepStringGeneral} does not apply:
 * the string is at most {@link SCAN_LIMIT} code units, or every code
 * unit is in U+0020..U+007E. Printable ASCII skips Map, Prohibit, and
 * NFKC, and its case fold is `toLowerCase`. A short string that is not
 * printable ASCII applies SPACE mapping and calls the deletion `replace`
 * only if the scan found a possible deletion, then {@link foldCase} when
 * case folding is requested.
 */
function prepStringShortOrAscii (str: string, caseFold: boolean): string | undefined {
    const n: number = str.length;
    let maybeMappedToNothing: boolean = false;
    /** Whether the string needs insignificant whitespace removal. */
    let needsSpace: boolean = false;
    /** Whether the previous character was a space. */
    let prevSpace: boolean = false;
    /** Whether the string is plain ASCII. */
    let plain: boolean = true;
    for (let i: number = 0; i < n; i++) {
        const c: number = str.charCodeAt(i);
        if (c === SPACE) {
            if (prevSpace || i === 0 || i === (n - 1)) {
                needsSpace = true;
            }
            prevSpace = true;
            continue;
        }
        prevSpace = false;
        if (c > 0x7E) {
            plain = false;
            if (c === 0x85) { // NEL maps to SPACE, not to nothing
                continue;
            } else if (c === 0xFFFD) {
                return undefined; // 7.4: Prohibit
            } else if (c >= 0xD800 && c <= 0xDFFF) {
                // A high surrogate must be immediately followed by a low
                // surrogate. A low surrogate cannot appear on its own.
                if (c >= 0xDC00 || i + 1 >= n) {
                    return undefined;
                }
                const low = str.charCodeAt(i + 1);
                if (low < 0xDC00 || low > 0xDFFF) {
                    return undefined;
                }
                i++;
                // Supplementary code points can also be mapped to nothing.
                maybeMappedToNothing = true;
            } else {
                maybeMappedToNothing = true;
            }
            continue;
        }
        if (c < SPACE) {
            plain = false;
            // TAB, LF, VT, FF, CR map to SPACE. Other C0 controls are deleted.
            if (c < 0x09 || c > 0x0D) {
                maybeMappedToNothing = true;
            }
        }
    }
    if (plain) {
        const mapped: string = caseFold ? str.toLowerCase() : str;
        if (!needsSpace) {
            return mapped.length === 0 ? undefined : mapped;
        }
        return removeInsignificantSpaces(mapped);
    }
    let mapped: string = str.replace(mappedToSpace, " ");
    if (maybeMappedToNothing) {
        mapped = mapped.replace(mappedToNothing, "");
    }
    if (caseFold) {
        mapped = foldCase(mapped);
    }
    // Comment by Jonathan M. Wilbur (not AI):
    // I checked: there are only control characters above ASCII (>0x7F)
    // to the first Unicode code point that needs normalization (0x0A).
    // It is safe to say that normalization will virtually always be needed if
    // the input isn't plain ASCII.
    mapped = normalizeUnicode32(mapped);
    if (mapped.length === 0 || leadingCombiningCharacter.test(mapped)) {
        return undefined;
    }
    return removeInsignificantSpaces(mapped);
}

/**
 * @summary Prepare a string for matching, per ITU Recommendation X.520, Section 7.
 * @description
 *
 * This function normalizes an input string for comparison in X.500 matching
 * rules according to the procedures defined in
 * [ITU Recommendation X.520 (2019)](https://www.itu.int/rec/T-REC-X.520/en),
 * Section 7.
 *
 * The input string is already expected to be transcoded, thereby satisfying
 * the procedures defined in section 7.1. There is nothing to be done relating
 * to section 7.5. NumericString and TelephoneNumber insignificant-character
 * removal (7.6.2 / 8.2.8) belong in those matching rules, not here:
 * NumericString is only digits and SPACE, so Map and case-folding are no-ops.
 *
 * @param {string} str The string to be normalized.
 * @param {PrepStringOptions} [options] `caseFold` applies RFC 3454 B.2 during Map;
 *  `isPrintable` records a printable-ASCII guarantee but currently has no effect.
 * @returns {string | undefined} The normalized string, or `undefined` if there
 *  was a prohibited character or the mapped string was empty.
 *
 * @function
 */
export
function prepString (str: string, options?: PrepStringOptions): string | undefined {
    if (str.length === 0) return undefined;
    const caseFold: boolean = options?.caseFold === true;
    /*
     * Intentionally disabled: benchmarks did not establish significant
     * end-to-end gains for typical short directory strings on V8. The general
     * path already skips Unicode mapping and normalization for printable ASCII;
     * extra string scans and any caller-side validation can offset the savings.
     * Retain the shortcut as a reference for other runtimes or languages.
     *
     * if (options?.isPrintable === true) {
     *     const trimmed = str.trim();
     *     if (trimmed.length === 0) return " ";
     *     const compacted = trimmed.includes("  ")
     *         ? trimmed.replace(insignificantSpaces, " ")
     *         : trimmed;
     *     return caseFold ? compacted.toLowerCase() : compacted;
     * }
     */
    if (prohibitedCharacters.test(str)) {
        return undefined;
    }
    // Long strings that are not printable ASCII stay on the regexp
    // path. Short strings and ASCII strings are scanned. See
    // `packages/dn/bench/prepString.mjs`.
    if (str.length > SCAN_LIMIT && notPlainAscii.test(str)) {
        return prepStringGeneral(str, caseFold);
    }
    return prepStringShortOrAscii(str, caseFold);
}

const highSurrogate: RegExp = /[\uD800-\uDBFF]/;

/**
 * Unicode code-point collation used by X.520 clause 8.1.2 ordering
 * matching rules. Negative if `a` precedes `b`. Unpaired surrogates
 * are compared by their code-unit values.
 */
export
function compareCodePoints (a: string, b: string): number {
    if (a === b) return 0;
    let i = 0;
    let j = 0;
    while (i < a.length && j < b.length) {
        let ac = a.charCodeAt(i);
        let bc = b.charCodeAt(j);
        // Most characters fit in one code unit. Decode high surrogates
        // before comparison: a pair's scalar value follows every BMP value,
        // even though its first UTF-16 unit precedes some BMP characters.
        if (ac >= 0xD800 && ac <= 0xDBFF) ac = a.codePointAt(i)!;
        if (bc >= 0xD800 && bc <= 0xDBFF) bc = b.codePointAt(j)!;
        if (ac !== bc) return ac < bc ? -1 : 1;
        i += ac > 0xFFFF ? 2 : 1;
        j += bc > 0xFFFF ? 2 : 1;
        // After a long common prefix, native comparison is much faster for
        // strings with no high surrogates (and thus no supplementary pairs).
        if (i === 32 && !highSurrogate.test(a) && !highSurrogate.test(b)) {
            return a < b ? -1 : 1;
        }
    }
    return i < a.length ? 1 : j < b.length ? -1 : 0;
}
