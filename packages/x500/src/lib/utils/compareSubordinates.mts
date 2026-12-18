import type { ASN1Element, OBJECT_IDENTIFIER } from "@wildboar/asn1";
import type { SortKey } from "../modules/DirectoryAbstractService/SortKey.ta.mjs";
import type { Matcher } from "../types/matching.mjs";
import { compareOrderingValues } from "./compareOrderingValues.mjs";
import type {
    ListResultData_listInfo_subordinates_Item as ListItem,
} from "../modules/DirectoryAbstractService/ListResultData-listInfo-subordinates-Item.ta.mjs";

/** Just as denial-of-service protection. This is way more than enough sort keys. */
const MAX_SORT_KEYS: number = 100;
const A_COMES_FIRST: number = -1;
const B_COMES_FIRST: number = 1;
const A_AND_B_EQUAL: number = 0;

/**
 * @summary Sorts two list subordinates
 * @description
 *
 * This function orders two `list` operation subordinates / results by returning
 * an integer that indicates which is "greater," if they are unequal, or `0` if
 * they are equal. This logic was purposefully chosen so that this function
 * could be used as a predicate in the `Array.sort()` method.
 * An unavailable ordering rule is ignored; if both subordinates lack a sort
 * value, the next key is considered. At most the first 100 keys are used.
 * A missing value sorts after a present value in both forward and reverse
 * order, as specified by X.511 (2019), clause 7.9.
 *
 * @param getMatcher Lookup of an ordering matcher by type or rule OID
 * @param a One subordinate
 * @param b The other subordinate
 * @param sortKeys The sort keys from the paging request
 * @param reverse Whether the search should be reversed
 * @returns A number indicating whether `a` should appear before, `b`, or vice
 *  versa, or `0` if they are equal, according to the semantics of the predicate
 *  used in `Array.sort()`.
 *
 * @function
 */
export function compareSubordinates (
    getMatcher: (attrTypeOrMatchingRuleOid: OBJECT_IDENTIFIER) => Matcher | undefined,
    a: ListItem,
    b: ListItem,
    sortKeys: SortKey[],
    reverse: boolean = false,
): number {
    const sortKey: SortKey | undefined = sortKeys[0];
    if (!sortKey) {
        return A_AND_B_EQUAL;
    }
    const matcher = getMatcher(sortKey.orderingRule ?? sortKey.type_);
    if (!matcher || matcher.assertionSyntaxDiffersFromValueSyntax) {
        return compareSubordinates(getMatcher, a, b, sortKeys.slice(1, MAX_SORT_KEYS), reverse);
    }
    const aValue: ASN1Element | undefined = a.rdn.find((atav) => atav.type_.isEqualTo(sortKey.type_))?.value;
    const bValue: ASN1Element | undefined = b.rdn.find((atav) => atav.type_.isEqualTo(sortKey.type_))?.value;
    if (!aValue && !bValue) {
        return compareSubordinates(getMatcher, a, b, sortKeys.slice(1, MAX_SORT_KEYS), reverse);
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
        return compareSubordinates(getMatcher, a, b, sortKeys.slice(1, MAX_SORT_KEYS), reverse);
    }
    if (aValue) {
        return A_COMES_FIRST;
    }
    if (!bValue) {
        throw new Error(`assertion failure: bValue not defined in ${compareSubordinates.name}.`);
    }
    return B_COMES_FIRST;
}

export default compareSubordinates;
