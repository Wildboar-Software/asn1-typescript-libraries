import { TRUE } from "@wildboar/asn1";
import type {
    ListResultData_listInfo_subordinates_Item,
} from "../modules/DirectoryAbstractService/ListResultData-listInfo-subordinates-Item.ta.mjs";

/**
 * @summary Pick one subordinate entry to return / display, etc.
 * @description
 * 
 * This is specified (somewhat quietly) in ITU-T Recommendation X.518 (2019),
 * Section 21. Specifically, it says:
 * 
 * > The operation is a List operation. Remove all duplicates, giving preference
 * > to master information over shadow information.
 * 
 * This function does that: it picks which ever subordinate is not a shadow, and
 * gives preference to subordinate `a` if both are masters or shadows.
 * 
 * @param a One subordinate
 * @param b The other
 * @returns The chosen subordinate
 * @function
 */
export function chooseSubordinate (
    a: ListResultData_listInfo_subordinates_Item,
    b: ListResultData_listInfo_subordinates_Item,
): ListResultData_listInfo_subordinates_Item {
    const afe = a.fromEntry ?? TRUE;
    const bfe = b.fromEntry ?? TRUE;
    if (afe === bfe) {
        return a;
    }
    return afe ? a : b;
}

export default chooseSubordinate;
