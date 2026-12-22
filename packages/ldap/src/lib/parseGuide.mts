import { MAX_FILTER_DEPTH } from "./utils/validateFilterDepth.mjs";

/**
 * RFC 4517 `<match-type>` keywords. Each index is the context-specific tag
 * number of the corresponding `CriteriaItem` alternative in ITU-T X.520.
 */
export const GUIDE_MATCH_TYPES: readonly string[] = ["EQ", "SUBSTR", "GE", "LE", "APPROX"];

/**
 * RFC 4517 `<subset>` keywords. Each index is the corresponding value of
 * `EnhancedGuide.subset` in ITU-T X.520.
 */
export const GUIDE_SUBSETS: readonly string[] = ["baseobject", "oneLevel", "wholeSubtree"];

/** The value of `EnhancedGuide.subset` that is implied by its absence. */
export const DEFAULT_GUIDE_SUBSET: number = 1;

/**
 * Criteria suggest how to build a filter, so nesting any deeper than what this
 * package permits in a filter would be useless.
 */
export const MAX_CRITERIA_DEPTH: number = MAX_FILTER_DEPTH;

/** A `<descr>` or `<numericoid>` that has not been validated or resolved. */
type UnresolvedOID = string;

export type ParsedCriteria =
    | { attributeType: UnresolvedOID, matchTypeIndex: number }
    | { and: ParsedCriteria[] }
    | { or: ParsedCriteria[] }
    | { not: ParsedCriteria }
    ;

export interface ParsedGuide {
    objectClass?: UnresolvedOID;
    criteria: ParsedCriteria;
}

export interface ParsedEnhancedGuide {
    objectClass: UnresolvedOID;
    criteria: ParsedCriteria;
    subset: number;
}

interface ParserState {
    readonly text: string;
    index: number;
}

const CRITERIA_ITEM = /([A-Za-z0-9.-]+)\$([A-Za-z]+)/y;
const CRITERIA_CONSTANT = /\?([A-Za-z]+)/y;
const ASCII_LETTERS_ONLY = /^[A-Za-z]+$/;

/** Find a keyword case-insensitively, as is required of ABNF literals. */
function indexOfKeyword(keywords: readonly string[], text: string): number {
    // Some non-ASCII characters have ASCII lowercase forms, such as U+212A.
    if (!ASCII_LETTERS_ONLY.test(text)) {
        return -1;
    }
    const lowercased = text.toLowerCase();
    return keywords.findIndex((k) => (k.toLowerCase() === lowercased));
}

/** Trim `<WSP>`, which only permits U+0020, unlike `String.prototype.trim()`. */
function trimSpaces(text: string): string {
    let start = 0;
    let end = text.length;
    while ((start < end) && (text[start] === " ")) {
        start++;
    }
    while ((end > start) && (text[end - 1] === " ")) {
        end--;
    }
    return text.slice(start, end);
}

function matchAtIndex(state: ParserState, pattern: RegExp): RegExpExecArray | null {
    pattern.lastIndex = state.index;
    const match = pattern.exec(state.text);
    if (match) {
        state.index = pattern.lastIndex;
    }
    return match;
}

function parseTerm(state: ParserState, depth: number): ParsedCriteria {
    if (depth > MAX_CRITERIA_DEPTH) {
        throw new Error("guide criteria nesting too deep");
    }
    switch (state.text[state.index]) {
        case "!": {
            state.index++;
            return { not: parseTerm(state, depth + 1) };
        }
        case "(": {
            state.index++;
            const criteria = parseOrExpression(state, depth + 1);
            if (state.text[state.index] !== ")") {
                throw new Error("expected a closing parenthesis in guide criteria");
            }
            state.index++;
            return criteria;
        }
        case "?": {
            const constant = matchAtIndex(state, CRITERIA_CONSTANT)?.[1].toLowerCase();
            if (constant === "true") {
                return { and: [] };
            }
            if (constant === "false") {
                return { or: [] };
            }
            throw new Error("invalid constant in guide criteria");
        }
        default: {
            const match = matchAtIndex(state, CRITERIA_ITEM);
            if (!match) {
                throw new Error("invalid term in guide criteria");
            }
            const [, attributeType, matchType] = match;
            const matchTypeIndex = indexOfKeyword(GUIDE_MATCH_TYPES, matchType);
            if (matchTypeIndex === -1) {
                throw new Error("invalid match type in guide criteria");
            }
            return { attributeType, matchTypeIndex };
        }
    }
}

function parseAndExpression(state: ParserState, depth: number): ParsedCriteria {
    const terms = [parseTerm(state, depth)];
    while (state.text[state.index] === "&") {
        state.index++;
        terms.push(parseTerm(state, depth));
    }
    return (terms.length === 1)
        ? terms[0]
        : { and: terms }
        ;
}

function parseOrExpression(state: ParserState, depth: number): ParsedCriteria {
    const terms = [parseAndExpression(state, depth)];
    while (state.text[state.index] === "|") {
        state.index++;
        terms.push(parseAndExpression(state, depth));
    }
    return (terms.length === 1)
        ? terms[0]
        : { or: terms }
        ;
}

function parseCriteria(text: string): ParsedCriteria {
    const state: ParserState = { text, index: 0 };
    const criteria = parseOrExpression(state, 1);
    if (state.index !== text.length) {
        throw new Error("trailing data in guide criteria");
    }
    return criteria;
}

/** Parse the `<Guide>` rule from IETF RFC 4517, Section 3.3.14. */
export function parseGuide(text: string): ParsedGuide {
    // <criteria> cannot contain "#", so there is no need to parse it to find one.
    const sharpIndex = text.indexOf("#");
    if (sharpIndex === -1) {
        return { criteria: parseCriteria(text) };
    }
    return {
        objectClass: trimSpaces(text.slice(0, sharpIndex)),
        criteria: parseCriteria(text.slice(sharpIndex + 1)),
    };
}

/** Parse the `<EnhancedGuide>` rule from IETF RFC 4517, Section 3.3.10. */
export function parseEnhancedGuide(text: string): ParsedEnhancedGuide {
    const parts = text.split("#", 4);
    if (parts.length !== 3) {
        throw new Error("an enhanced guide must have three parts separated by \"#\"");
    }
    const [objectClass, criteria, subset] = parts;
    // The grammar permits spaces before <subset>, but not after it.
    const subsetValue = indexOfKeyword(GUIDE_SUBSETS, subset.replace(/^ +/, ""));
    if (subsetValue === -1) {
        throw new Error("invalid enhanced guide subset");
    }
    return {
        objectClass: trimSpaces(objectClass),
        criteria: parseCriteria(trimSpaces(criteria)),
        subset: subsetValue,
    };
}
