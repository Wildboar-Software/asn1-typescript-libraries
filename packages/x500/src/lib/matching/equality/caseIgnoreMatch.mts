import { ASN1CharactersError, type ASN1Element } from "@wildboar/asn1";
import type { AttributeType } from "../../modules/InformationFramework/index.mjs";
import { readDirectoryString, type DirectoryStringInput } from "../readValue.mjs";
import { approximatelyEqualStrings } from "../approximate.mjs";
import { stringsEqual } from "../constantTime.mjs";
import { matchPreparedPrintableValue } from "./printableStringMatch.mjs";
import {
    createEqualityMatcher,
    MATCH_FLAG_APPROXIMATE,
    MATCH_FLAG_ASSERTION_PRINTABLE,
    MATCH_FLAG_CONSTANT_TIME,
    MATCH_FLAG_DEBUG,
    MATCH_FLAG_VALUE_NORMALIZED,
    MATCH_FLAG_VALUE_PRINTABLE,
    type Matcher,
    type TypedEquationFunction,
} from "../../types/matching.mjs";

/**
 * Decode the presented directory string without preparing it.
 */
export
function decodeCaseIgnoreMatchAssertion (el: ASN1Element): string {
    return readDirectoryString(el);
}

/**
 * Prepare and case-fold the presented directory string once.
 * `prepString` returns `undefined` for a prohibited character or a
 * string that maps to empty. That is an assertion error, not UNDEFINED.
 */
export
function normalizeCaseIgnoreMatchAssertion (assertion: string, el?: ASN1Element): string {
    const prepared = readDirectoryString(el ?? assertion, { caseFold: true });
    if (prepared === undefined) {
        throw new ASN1CharactersError(
            "caseIgnoreMatch assertion failed string preparation",
            el,
        );
    }
    return prepared;
}

/**
 * Rec. ITU-T X.520 (10/2019), clause 8.1.1 `caseIgnoreMatch`.
 *
 * Equality of `UnboundedDirectoryString` / `DirectoryString` after
 * string preparation (clause 7). Case is ignored (upper-case folded
 * as in clause 7.2) and insignificant spaces are removed (clause 7.6).
 * Preparation failure of a stored value is UNDEFINED.
 *
 * @param assertion Presented string, already prepared and case-folded.
 * @param value Stored directory string, or that string already
 *  prepared. `MATCH_FLAG_VALUE_NORMALIZED` skips preparation.
 *  Printable ASCII string inputs can use `MATCH_FLAG_VALUE_PRINTABLE`;
 *  `MATCH_FLAG_ASSERTION_PRINTABLE` marks a printable assertion.
 */
export
function caseIgnoreMatchTyped (
    assertion: string,
    value: DirectoryStringInput,
    _getEqualityMatcher?: (attributeType: AttributeType) => Matcher | undefined,
    flags: number = 0,
): boolean | undefined {
    if (
        (flags & MATCH_FLAG_ASSERTION_PRINTABLE)
        && !(flags & (MATCH_FLAG_CONSTANT_TIME | MATCH_FLAG_APPROXIMATE | MATCH_FLAG_VALUE_NORMALIZED))
    ) {
        const result = matchPreparedPrintableValue(
            assertion,
            value,
            true,
            Boolean(flags & MATCH_FLAG_VALUE_PRINTABLE),
        );
        if (result !== undefined) {
            return result;
        }
    }
    const stored = (flags & MATCH_FLAG_VALUE_NORMALIZED)
        ? readDirectoryString(value)
        : readDirectoryString(value, { caseFold: true });
    if (stored === undefined) {
        if (flags & MATCH_FLAG_DEBUG) {
            console.error(
                "@wildboar/x500: debug: caseIgnoreMatch: stored value failed string preparation",
            );
        }
        return undefined;
    }
    if (flags & MATCH_FLAG_APPROXIMATE) {
        return approximatelyEqualStrings(assertion, stored);
    }
    return stringsEqual(assertion, stored, flags & MATCH_FLAG_CONSTANT_TIME);
}

caseIgnoreMatchTyped satisfies TypedEquationFunction<string>;

/**
 * `caseIgnoreMatch` as a `Matcher`. An assertion that cannot be
 * prepared throws `ASN1CharactersError`. `MATCH_FLAG_ASSERTION_NORMALIZED`
 * skips preparation of the assertion.
 */
export
const caseIgnoreMatch: Matcher = createEqualityMatcher(
    decodeCaseIgnoreMatchAssertion,
    caseIgnoreMatchTyped,
    undefined,
    false,
    normalizeCaseIgnoreMatchAssertion,
);

export default caseIgnoreMatch;
