import type { Filter } from "./modules/Lightweight-Directory-Access-Protocol-V3/Filter.ta.mjs";
import { AttributeValueAssertion } from "./modules/Lightweight-Directory-Access-Protocol-V3/AttributeValueAssertion.ta.mjs";
import { MatchingRuleAssertion } from "./modules/Lightweight-Directory-Access-Protocol-V3/MatchingRuleAssertion.ta.mjs";
import { SubstringFilter } from "./modules/Lightweight-Directory-Access-Protocol-V3/SubstringFilter.ta.mjs";
import { Buffer } from "node:buffer";

interface ParserState {
    readonly input: string;
    index: number;
    filter: Filter;
}

const DEFAULT_RECURSION_TTL: number = 20;

// RFC 4512 descriptions and OIDs, used by the RFC 4515 filter grammar.
const OID_PATTERN = "(?:[a-zA-Z][a-zA-Z0-9-]*|(?:0|1|2)(?:\\.(?:0|[1-9][0-9]*))+)";
const ATTRIBUTE_DESCRIPTION_PATTERN = `${OID_PATTERN}(?:;[a-zA-Z0-9-]+)*`;
// Unlike $, this also rejects a final line terminator.
const END_OF_INPUT = "(?![\\s\\S])";
const ATTRIBUTE_DESCRIPTION = new RegExp(`^${ATTRIBUTE_DESCRIPTION_PATTERN}${END_OF_INPUT}`);
const EXTENSIBLE_LHS = new RegExp(
    `^(?:${ATTRIBUTE_DESCRIPTION_PATTERN}(?::dn)?(?::${OID_PATTERN})?|(?::dn)?:${OID_PATTERN}):${END_OF_INPUT}`,
    "i",
);

function 
consumeClosingParenthesis(state: ParserState): void {
    if (state.input[state.index] !== ")") {
        throw new Error("Expected a closing parenthesis in LDAP filter.");
    }
    state.index++;
}

/** Decode RFC 4515 escapes and UTF-8 text into assertion octets. */
function decodeAssertionValue(value: string): Buffer {
    let escapeAt = value.indexOf("\\");
    if (escapeAt === -1) {
        return Buffer.from(value, "utf-8");
    }

    const encoder = new TextEncoder();
    // Keep each octet as one Latin-1 code unit until the final Buffer conversion.
    let octets = "";
    let start = 0;
    while (true) {
        const end = escapeAt === -1 ? value.length : escapeAt;
        if (start < end) {
            for (const byte of encoder.encode(value.slice(start, end))) {
                octets += String.fromCharCode(byte);
            }
        }
        if (escapeAt === -1) {
            break;
        }
        const hex = value.slice(escapeAt + 1, escapeAt + 3);
        if (!/^[0-9a-f]{2}$/i.test(hex)) {
            throw new Error("Invalid LDAP filter assertion escape.");
        }
        octets += String.fromCharCode(parseInt(hex, 16));
        start = escapeAt + 3;
        escapeAt = value.indexOf("\\", start);
    }
    return Buffer.from(octets, "latin1");
}

/**
 * @summary Parse an LDAP Filter from a string according to RFC 4515.
 * @description
 *
 * This function parses an LDAP Filter from a string, according to
 * [IETF RFC 4515](https://www.rfc-editor.org/rfc/rfc4515).
 *
 * @param state The parser state.
 * @param recursionTTL Maximum nesting depth for composite filters. Defaults to 20.
 * @returns The parser state, positioned immediately after the parsed filter.
 * @function
 */
export
function parseFilter (state: ParserState, recursionTTL: number = DEFAULT_RECURSION_TTL): ParserState {
    if (state.input[state.index] !== "(") {
        throw new Error("Expected an opening parenthesis in LDAP filter.");
    }
    state.index++;
    let char = state.input[state.index];
    switch (char) {
        case ("&"): {
            if (recursionTTL <= 0) {
                throw new Error("Filter string nesting too deep.");
            }
            state.index++;
            char = state.input[state.index];
            const subs: Filter[] = [];
            let s = state;
            while (char === "(") {
                s = parseFilter(s, recursionTTL - 1);
                subs.push(s.filter);
                char = s.input[s.index];
            }
            if (subs.length === 0) {
                throw new Error("An AND filter requires at least one child.");
            }
            consumeClosingParenthesis(s);
            return {
                ...s,
                filter: {
                    and: subs,
                },
            };
        }
        case ("|"): {
            if (recursionTTL <= 0) {
                throw new Error("Filter string nesting too deep.");
            }
            state.index++;
            char = state.input[state.index];
            const subs: Filter[] = [];
            let s = state;
            while (char === "(") {
                s = parseFilter(s, recursionTTL - 1);
                subs.push(s.filter);
                char = s.input[s.index];
            }
            if (subs.length === 0) {
                throw new Error("An OR filter requires at least one child.");
            }
            consumeClosingParenthesis(s);
            return {
                ...s,
                filter: {
                    or: subs,
                },
            };
        }
        case ("!"): {
            if (recursionTTL <= 0) {
                throw new Error("Filter string nesting too deep.");
            }
            state.index++;
            const result = parseFilter(state, recursionTTL - 1);
            consumeClosingParenthesis(result);
            return {
                ...result,
                filter: {
                    not: result.filter,
                },
            };
        }
        default: {
            const nextEquals = state.input.indexOf("=", state.index);
            const nextClosingParen = state.input.indexOf(")", state.index);
            if (nextEquals === -1 || nextClosingParen === -1 || nextEquals >= nextClosingParen) {
                throw new Error("Invalid LDAP filter item.");
            }
            const lhs = state.input.slice(state.index, nextEquals);
            const rhs = state.input.slice(nextEquals + 1, nextClosingParen);
            if (rhs.includes("(") || rhs.includes("\0")) {
                throw new Error("Invalid unescaped character in LDAP filter assertion.");
            }
            state.index = nextClosingParen + 1;
            if (!lhs.includes(":")) {
                const simpleLhs = lhs;
                const lastChar = simpleLhs.slice(-1);
                const operator = (lastChar === "~" || lastChar === ">" || lastChar === "<")
                    ? lastChar
                    : "";
                const attr = operator ? simpleLhs.slice(0, -1) : simpleLhs;
                if (!ATTRIBUTE_DESCRIPTION.test(attr) || (operator && rhs.includes("*"))) {
                    throw new Error("Invalid LDAP filter attribute or operator.");
                }
                if (!operator && rhs === "*") {
                    return {
                        ...state,
                        filter: {
                            present: Buffer.from(attr, "utf-8"),
                        },
                    };
                }
                if (!operator && rhs.indexOf("*") > -1) {
                    const subs = rhs.split("*");
                    const initial = (rhs.startsWith("*"))
                        ? undefined
                        : subs[0];
                    const final = (rhs.endsWith("*"))
                        ? undefined
                        : subs[subs.length - 1];
                    const anys = subs.slice(initial ? 1 : 0, final ? -1 : undefined);
                    return {
                        ...state,
                        filter: {
                            substrings: new SubstringFilter(
                                Buffer.from(lhs, "utf-8"),
                                [
                                    initial
                                        ? {
                                            initial: decodeAssertionValue(initial),
                                        }
                                        : undefined,
                                    final
                                        ? {
                                            final: decodeAssertionValue(final),
                                        }
                                        : undefined,
                                    ...anys.map((a) => ({
                                        any_: decodeAssertionValue(a),
                                    })),
                                ].filter((s): s is NonNullable<typeof s> => !!s),
                            ),
                        },
                    };
                }
                if (operator === "~") {
                    return {
                        ...state,
                        filter: {
                            approxMatch: new AttributeValueAssertion(
                                Buffer.from(attr, "utf-8"),
                                decodeAssertionValue(rhs),
                            ),
                        },
                    };
                } else if (operator === ">") {
                    return {
                        ...state,
                        filter: {
                            greaterOrEqual: new AttributeValueAssertion(
                                Buffer.from(attr, "utf-8"),
                                decodeAssertionValue(rhs),
                            ),
                        },
                    };
                } else if (operator === "<") {
                    return {
                        ...state,
                        filter: {
                            lessOrEqual: new AttributeValueAssertion(
                                Buffer.from(attr, "utf-8"),
                                decodeAssertionValue(rhs),
                            ),
                        },
                    };
                } else {
                    return {
                        ...state,
                        filter: {
                            equalityMatch: new AttributeValueAssertion(
                                Buffer.from(attr, "utf-8"),
                                decodeAssertionValue(rhs),
                            ),
                        },
                    };
                }
            } else { // Extensible.
                if (!EXTENSIBLE_LHS.test(lhs) || rhs.includes("*")) {
                    throw new Error("Invalid LDAP extensible filter.");
                }
                const lhsComponents = lhs.split(":");
                const attr = (lhs.startsWith(":"))
                    ? undefined
                    : lhsComponents.shift();
                const dn = (lhsComponents[0] === "dn");
                if (dn) {
                    lhsComponents.shift();
                }
                const mr = (lhsComponents.length > 0)
                    ? lhsComponents.shift()
                    : undefined;
                return {
                    ...state,
                    filter: {
                        extensibleMatch: new MatchingRuleAssertion(
                            mr
                                ? Buffer.from(mr, "utf-8")
                                : undefined,
                            attr
                                ? Buffer.from(attr, "utf-8")
                                : undefined,
                            decodeAssertionValue(rhs),
                            dn,
                        ),
                    },
                };
            }
        }
    }
}

export default parseFilter;
