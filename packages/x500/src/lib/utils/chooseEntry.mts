import { TRUE } from "@wildboar/asn1";
import type { EntryInformation } from "../modules/DirectoryAbstractService/EntryInformation.ta.mjs";

/**
 * @summary Pick one entry to return / display, etc.
 * @description
 *
 * This is specified (somewhat quietly) in ITU-T Recommendation X.518 (2019),
 * Section 21. Specifically, it says:
 *
 * > The operation is a Search operation. Remove all duplicates, giving
 * > preference to master information over shadow information.
 *
 * This function does that: it picks which ever entry is not a shadow, if they
 * differ in this regard.
 *
 * If there is a tie in master-shadow status, this function prefers an entry
 * whose name was fully resolved (`partialName` false) over one whose name
 * was only partly resolved, then an entry that is complete relative to the
 * request (`incompleteEntry` false) over an incomplete one. Those flags
 * default to false when omitted (ITU-T Recommendation X.511). If those
 * flags also tie, this function prefers which ever entry has more attributes
 * or attribute types in the `information` field. These are arbitrary
 * tie-breaker behaviors not required in the X.500 specifications. Counting
 * which information items were full attributes (rather than attribute types)
 * and counting how many values or values with contexts were present was
 * considered, but this approach takes an indeterminate amount of time per
 * comparison, which is not acceptable for a highly performance-sensitive
 * ("hot path") function.
 *
 * @param a One subordinate
 * @param b The other
 * @returns The chosen subordinate
 * @function
 */
export function chooseEntry (a: EntryInformation, b: EntryInformation): EntryInformation {
    const afe = a.fromEntry ?? TRUE;
    const bfe = b.fromEntry ?? TRUE;
    if (afe !== bfe) {
        return afe ? a : b;
    }
    const apn = a.partialName ?? false;
    const bpn = b.partialName ?? false;
    if (apn !== bpn) {
        return apn ? b : a;
    }
    const aie = a.incompleteEntry ?? false;
    const bie = b.incompleteEntry ?? false;
    if (aie !== bie) {
        return aie ? b : a;
    }
    const ail = a.information?.length ?? 0;
    const bil = b.information?.length ?? 0;
    return (ail >= bil) ? a : b;
}

export default chooseEntry;
