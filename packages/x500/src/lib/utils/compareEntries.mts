import type { ASN1Element, OBJECT_IDENTIFIER } from "@wildboar/asn1";
import type { EntryInformation_information_Item } from "../modules/DirectoryAbstractService/EntryInformation-information-Item.ta.mjs";
import type { EntryInformation } from "../modules/DirectoryAbstractService/EntryInformation.ta.mjs";
import type { SortKey } from "../modules/DirectoryAbstractService/SortKey.ta.mjs";
import type { Matcher } from "../types/matching.mjs";
import { compareOrderingValues } from "./compareOrderingValues.mjs";

/** Just as denial-of-service protection. This is way more than enough sort keys. */
const MAX_SORT_KEYS: number = 100;
const A_COMES_FIRST: number = -1;
const B_COMES_FIRST: number = 1;
const A_AND_B_EQUAL: number = 0;

/**
 * @summary Sorts two search results
 * @description
 *
 * This function orders two `search` operation result entries by returning
 * an integer that indicates which is "greater," if they are unequal, or `0` if
 * they are equal. This logic was purposefully chosen so that this function
 * could be used as a predicate in the `Array.sort()` method.
 * An unavailable ordering rule is ignored; if both entries lack a sort
 * value, the next key is considered. At most the first 100 keys are used.
 * X.511 specifies a distinguished-name fallback, but its meaning is unclear.
 * This function treats the entries as equal when no sort keys remain.
 *
 * @param getMatcher Lookup of an ordering matcher by type or rule OID
 * @param a One entry
 * @param b The other entry
 * @param sortKeys The sort keys from the paging request
 * @param reverse Whether the search should be reversed
 * @returns A number indicating whether `a` should appear before, `b`, or vice
 *  versa, or `0` if they are equal, according to the semantics of the predicate
 *  used in `Array.sort()`.
 *
 * @function
 */
export function compareEntries (
    getMatcher: (attrTypeOrMatchingRuleOid: OBJECT_IDENTIFIER) => Matcher | undefined,
    a: EntryInformation,
    b: EntryInformation,
    sortKeys: SortKey[],
    reverse: boolean = false,
    isLDAP: boolean = false,
): number {
    const sortKey: SortKey | undefined = sortKeys[0];
    if (!sortKey) {
        return A_AND_B_EQUAL;
    }
    const getApplicableValues = (info: EntryInformation_information_Item): ASN1Element[] => {
        return (("attribute" in info) && info.attribute.type_.isEqualTo(sortKey.type_))
            ? [
                ...info.attribute.values,
                ...(info.attribute.valuesWithContext?.map((vwc) => vwc.value) ?? []),
            ]
            : [];
    };
    const matcher = getMatcher(sortKey.orderingRule ?? sortKey.type_);
    if (!matcher || matcher.assertionSyntaxDiffersFromValueSyntax) {
        return compareEntries(getMatcher, a, b, sortKeys.slice(1, MAX_SORT_KEYS), reverse, isLDAP);
    }
    const sortValues = (a: ASN1Element, b: ASN1Element): number => {
        try {
            return (compareOrderingValues(matcher, sortKey.type_, a, b) ?? 0) * (reverse ? -1 : 1);
        } catch {
            return A_AND_B_EQUAL;
        }
    };
    const aValue: ASN1Element | undefined = a.information
        ?.flatMap(getApplicableValues)
        .sort(sortValues)?.[0];
    const bValue: ASN1Element | undefined = b.information
        ?.flatMap(getApplicableValues)
        .sort(sortValues)?.[0];
    if (!aValue && !bValue) {
        return compareEntries(getMatcher, a, b, sortKeys.slice(1, MAX_SORT_KEYS), reverse, isLDAP);
    }
    if (aValue && bValue) {
        try {
            const result: number = (compareOrderingValues(matcher, sortKey.type_, aValue, bValue) ?? 0) * (reverse ? -1 : 1);
            if (result !== 0) {
                return result;
            }
        } catch {
            return A_AND_B_EQUAL;
        }
        return compareEntries(getMatcher, a, b, sortKeys.slice(1, MAX_SORT_KEYS), reverse, isLDAP);
    }
    if (aValue) {
        return A_COMES_FIRST * ((reverse && isLDAP) ? -1 : 1);
    }
    if (!bValue) {
        throw new Error(`bValue not defined in ${compareEntries.name}.`);
    }
    return B_COMES_FIRST * ((reverse && isLDAP) ? -1 : 1);
}

export default compareEntries;
