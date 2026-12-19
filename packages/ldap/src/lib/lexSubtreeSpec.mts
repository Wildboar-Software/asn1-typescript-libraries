const BASE_STRING: string = "base";
const SPEX_STRING: string = "specificExclusions";
const MIN_STRING: string = "minimum";
const MAX_STRING: string = "maximum";
const FILTER_STRING: string = "specificationFilter";
const CHOP_BEFORE: string = "chopBefore";
const CHOP_AFTER: string = "chopAfter";

export type ParsedSpecificExclusion =
    | { chopBefore: string }
    | { chopAfter: string }
    ;

export type ParsedRefinement =
    | { item: string }
    | { and: ParsedRefinement[] }
    | { or: ParsedRefinement[] }
    | { not: ParsedRefinement }
    ;

export
interface ParsedSubtreeSpecification {
    base?: string;
    specificExclusions?: ParsedSpecificExclusion[];
    /** Distances larger than `Number.MAX_SAFE_INTEGER` are represented as bigint. */
    minimum?: number | bigint,
    /** Distances larger than `Number.MAX_SAFE_INTEGER` are represented as bigint. */
    maximum?: number | bigint,
    specificationFilter?: ParsedRefinement,
}

interface RefinementLexingReturn {
    readonly refinement: ParsedRefinement;
    readonly charsRead: number;
}

function lexRefinement (input: string): RefinementLexingReturn {
    let index: number = 0;

    const skipOverWhitespace = () => {
        while (/\s/.test(input.charAt(index))) {
            index++;
        }
    };

    const skipRefinementSeparator = () => {
        skipOverWhitespace();
        if (input.charAt(index) === "}" || index >= input.length) return;
        if (input.charAt(index) !== ",") {
            throw new Error("malformed SubtreeSpecification ldap string: missing refinement comma");
        }
        index++;
        skipOverWhitespace();
        if (input.charAt(index) === "}") {
            throw new Error("malformed SubtreeSpecification ldap string: trailing refinement comma");
        }
    };

    if (input.startsWith("and", index)) {
        index += 3;
        skipOverWhitespace();
        if (input.charAt(index) !== ":") {
            throw new Error("d1daaa2c-ffea-40cb-913d-ea9f2e7e6482");
        }
        index++;
        skipOverWhitespace();
        if (input.charAt(index) !== "{") {
            throw new Error("25b66ea8-e65b-4b32-bb09-a16a3c0649b0");
        }
        index++;
        skipOverWhitespace();
        const subrefinements: ParsedRefinement[] = [];
        while ((input.charAt(index) !== "}") && (index < input.length)) {
            const sub = lexRefinement(input.slice(index));
            subrefinements.push(sub.refinement);
            index += sub.charsRead;
            skipRefinementSeparator();
        }
        if (input.charAt(index) !== "}") {
            throw new Error("malformed SubtreeSpecification ldap string: missing refinement closing brace");
        }
        index++;
        return {
            refinement: {
                and: subrefinements,
            },
            charsRead: index,
        };
    } else if (input.startsWith("or", index)) {
        index += 2;
        skipOverWhitespace();
        if (input.charAt(index) !== ":") {
            throw new Error("841ea31d-26ed-49b8-8a1f-f676b7adff68");
        }
        index++;
        skipOverWhitespace();
        if (input.charAt(index) !== "{") {
            throw new Error("05d5058f-f78c-4062-bc80-91665f376721");
        }
        index++;
        skipOverWhitespace();
        const subrefinements: ParsedRefinement[] = [];
        while ((input.charAt(index) !== "}") && (index < input.length)) {
            const sub = lexRefinement(input.slice(index));
            subrefinements.push(sub.refinement);
            index += sub.charsRead;
            skipRefinementSeparator();
        }
        if (input.charAt(index) !== "}") {
            throw new Error("malformed SubtreeSpecification ldap string: missing refinement closing brace");
        }
        index++;
        return {
            refinement: {
                or: subrefinements,
            },
            charsRead: index,
        };
    } else if (input.startsWith("not", index)) {
        index += 3;
        skipOverWhitespace();
        if (input.charAt(index) !== ":") {
            throw new Error("3caa9105-de88-4159-982b-b5077d42464a");
        }
        index++;
        skipOverWhitespace();
        const sub = lexRefinement(input.slice(index));
        return {
            refinement: {
                not: sub.refinement,
            },
            charsRead: (index + sub.charsRead),
        };
    } else if (input.startsWith("item", index)) {
        index += 4;
        skipOverWhitespace();
        if (input.charAt(index) !== ":") {
            throw new Error("4aa85dd0-b36d-48f2-bcbe-ba9518ce07a2");
        }
        index++;
        skipOverWhitespace();
        const oidStart: number = index;
        while (/[A-Za-z0-9.-]/.test(input.charAt(index))) {
            index++;
        }
        if (index === oidStart) {
            throw new Error("malformed SubtreeSpecification ldap string: empty refinement item");
        }
        const oidEnd: number = index;
        const descriptor: string = input.slice(oidStart, oidEnd);
        return {
            refinement: {
                item: descriptor,
            },
            charsRead: index,
        };
    } else {
        throw new Error("a8fd495f-ac10-4193-b3c7-f9b4aca9cb52"); // Not understood alternative.
    }
}

/**
 * @summary Lex an LDAP subtree specification
 * @description
 *
 * Returns names and object identifiers as strings for the caller to resolve.
 * Components and list entries must be separated by commas; trailing commas
 * are rejected. Distances above `Number.MAX_SAFE_INTEGER` are returned as
 * `bigint`; smaller distances are returned as `number`.
 *
 * @see https://datatracker.ietf.org/doc/html/rfc3672#appendix-A
 *
 * @param text The input text to parse
 * @returns The parsed components
 * @function
 */
export
function lexSubtreeSpec (text: string): ParsedSubtreeSpecification {
    if (!text || text.length === 0) {
        throw new Error("d5649477-ac9d-465e-8507-b9fb243efccc");
    }
    if (text.length < 2 || text.charAt(0) !== "{" || text.charAt(text.length - 1) !== "}") {
        throw new Error("malformed SubtreeSpecification ldap string: missing outer braces");
    }
    const toParse = text.slice(1, -1).trim();
    let index: number = 0;
    let base: string | undefined;
    const spex: string[] = [];
    let hasSpecificExclusions = false;
    let min: number | bigint | undefined;
    let max: number | bigint | undefined;
    let specificationFilter: ParsedRefinement | undefined;

    const skipOverWhitespace = () => {
        while (/\s/.test(toParse.charAt(index))) {
            index++;
        }
    };

    const skipComponentSeparator = () => {
        skipOverWhitespace();
        if (index >= toParse.length) return;
        if (toParse.charAt(index) !== ",") {
            throw new Error("malformed SubtreeSpecification ldap string: missing component comma");
        }
        index++;
        skipOverWhitespace();
        if (index >= toParse.length) {
            throw new Error("malformed SubtreeSpecification ldap string: trailing component comma");
        }
    };

    const readName = (): string => {
        let ret: string = "";
        while (index < toParse.length) {
            const char = toParse.charAt(index);
            if (char === "\"") {
                if (toParse.charAt(index + 1) === "\"") {
                    index++;
                    ret += '"';
                } else {
                    break;
                }
            } else {
                ret += char;
            }
            index++;
        }
        if (index >= toParse.length) {
            throw new Error("malformed SubtreeSpecification ldap string: missing closing quote");
        }
        return ret;
    };

    const readInteger = (): number | bigint => {
        const start = index;
        while (/\d/.test(toParse.charAt(index))) {
            index++;
        }
        const digits = toParse.slice(start, index);
        if (digits.length === 0) {
            throw new Error("malformed SubtreeSpecification ldap string: missing distance");
        }
        const value = Number.parseInt(digits, 10);
        if (Number.isSafeInteger(value)) {
            return value;
        }
        return BigInt(digits);
    };

    skipOverWhitespace();

    // base
    if (toParse.slice(index, BASE_STRING.length) === BASE_STRING) {
        index += BASE_STRING.length;
        skipOverWhitespace();
        if (toParse.charAt(index) !== "\"") {
            throw new Error(index.toString());
        }
        index++;
        base = readName();
        index++; // To skip past the closing quotation mark.
        skipComponentSeparator();
    }

    // specificExclusions
    if (toParse.slice(index, index + SPEX_STRING.length) === SPEX_STRING) {
        hasSpecificExclusions = true;
        index += SPEX_STRING.length;
        skipOverWhitespace();
        if (toParse.charAt(index) !== "{") {
            throw new Error(index.toString());
        }
        index++; // Skip over the bracket.
        while (index < toParse.length) {
            skipOverWhitespace();
            let exclusion: string = "";
            if (toParse.slice(index, index + CHOP_BEFORE.length) === CHOP_BEFORE) {
                index += CHOP_BEFORE.length;
                exclusion += CHOP_BEFORE + ":";
            } else if (toParse.slice(index, index + CHOP_AFTER.length) === CHOP_AFTER) {
                index += CHOP_AFTER.length;
                exclusion += CHOP_AFTER + ":";
            } else if (toParse.charAt(index) === "}") {
                break;
            } else {
                throw new Error(toParse.charAt(index));
            }
            skipOverWhitespace();
            if (toParse.charAt(index) !== ":") {
                throw new Error(index.toString());
            }
            index++;
            skipOverWhitespace();
            if (toParse.charAt(index) !== "\"") {
                throw new Error(index.toString());
            }
            index++;
            exclusion += readName();
            index++;
            spex.push(exclusion);
            skipOverWhitespace();
            if (toParse.charAt(index) !== "}" && index < toParse.length) {
                if (toParse.charAt(index) !== ",") {
                    throw new Error("malformed SubtreeSpecification ldap string: missing exclusion comma");
                }
                index++;
                skipOverWhitespace();
                if (toParse.charAt(index) === "}") {
                    throw new Error("malformed SubtreeSpecification ldap string: trailing exclusion comma");
                }
            }
        }
        if (toParse.charAt(index) !== "}") {
            throw new Error("malformed SubtreeSpecification ldap string: missing exclusions closing brace");
        }
        index++;
        skipComponentSeparator();
    }

    // minimum
    if (toParse.slice(index, index + MIN_STRING.length) === MIN_STRING) {
        index += MIN_STRING.length;
        skipOverWhitespace();
        min = readInteger();
        skipComponentSeparator();
    }

    // maximum
    if (toParse.slice(index, index + MAX_STRING.length) === MAX_STRING) {
        index += MAX_STRING.length;
        skipOverWhitespace();
        max = readInteger();
        skipComponentSeparator();
    }

    // specificationFilter
    if (toParse.slice(index, index + FILTER_STRING.length) === FILTER_STRING) {
        index += FILTER_STRING.length;
        skipOverWhitespace();
        const remaining = toParse.slice(index).trimEnd();
        const { refinement, charsRead } = lexRefinement(remaining);
        index += charsRead;
        specificationFilter = refinement;
    }

    if (index !== toParse.length) {
        throw new Error("malformed SubtreeSpecification ldap string: trailing data");
    }

    return {
        ...(base !== undefined && { base }),
        ...(specificationFilter !== undefined && { specificationFilter }),
        ...(min !== undefined && { minimum: min }),
        ...(max !== undefined && { maximum: max }),
        ...(hasSpecificExclusions && { specificExclusions:
            spex.map((s: string): ParsedSpecificExclusion => {
                const indexOfColon: number = s.indexOf(":");
                if (indexOfColon < 0) {
                    throw new Error("35483894-7f3a-41c0-b7ca-784b5f1da870");
                }
                const name: string = s.slice(indexOfColon + 1).trim();
                if (s.startsWith(CHOP_BEFORE)) {
                    return {
                        chopBefore: name,
                    };
                } else if (s.startsWith(CHOP_AFTER)) {
                    return {
                        chopAfter: name,
                    };
                } else {
                    throw new Error("a427ec8a-ef4a-4257-97ea-58a7b04ff538");
                }
            }) }),
    };
}
