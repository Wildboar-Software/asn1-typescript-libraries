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
 * @returns The parser state.
 * @function
 */
export
function parseFilter (state: ParserState, recursionTTL: number = DEFAULT_RECURSION_TTL): ParserState {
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
            s.index++;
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
            s.index++;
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
            result.index++;
            return {
                ...result,
                filter: {
                    not: result.filter,
                },
            };
        }
        default: {
            const nextEquals = state.input.indexOf("=", state.index);
            if (nextEquals === -1) {
                throw new Error();
            }
            const lhs = state.input.slice(state.index, nextEquals);
            state.index += (lhs.length + 1);
            const nextClosingParen = state.input.indexOf(")", state.index);
            if (nextClosingParen === -1) {
                throw new Error();
            }
            const rhs = state.input.slice(state.index, nextClosingParen);
            state.index += (rhs.length + 1);
            const lhsComponents = lhs.split(":");
            if (lhsComponents.length === 1) {
                const attr = lhsComponents[0];
                if (rhs === "*") {
                    return {
                        ...state,
                        filter: {
                            present: Buffer.from(attr, "utf-8"),
                        },
                    };
                }
                if (rhs.indexOf("*") > -1) {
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
                if (attr.endsWith("~")) {
                    return {
                        ...state,
                        filter: {
                            approxMatch: new AttributeValueAssertion(
                                Buffer.from(attr.slice(0, -1), "utf-8"),
                                decodeAssertionValue(rhs),
                            ),
                        },
                    };
                } else if (attr.endsWith(">")) {
                    return {
                        ...state,
                        filter: {
                            greaterOrEqual: new AttributeValueAssertion(
                                Buffer.from(attr.slice(0, -1), "utf-8"),
                                decodeAssertionValue(rhs),
                            ),
                        },
                    };
                } else if (attr.endsWith("<")) {
                    return {
                        ...state,
                        filter: {
                            lessOrEqual: new AttributeValueAssertion(
                                Buffer.from(attr.slice(0, -1), "utf-8"),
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
