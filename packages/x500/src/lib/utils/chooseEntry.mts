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
 * If there is a tie in master-shadow status, this function prefers which ever
 * entry has more attributes or attribute types in the `information` field. This
 * is an arbitrary tie-breaker behavior not required in the X.500
 * specifications. This was meant to be a heuristic for prefering entries that
 * have more information. Counting which information items were full attributes
 * (rather than attribute types) and counting how many values or values with
 * contexts were present was considered, but this approach takes an
 * indeterminate amount of time per comparison, which is not acceptable for a
 * highly performance-sensitive ("hot path") function.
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
    const ainfo = a.information ?? [];
    const binfo = b.information ?? [];
    const ail = ainfo.length ?? 0;
    const bil = binfo.length ?? 0;
    if (a.information?.length && !(b.information?.length)) {
        return a;
    }
    if (b.information?.length && !(a.information?.length)) {
        return b;
    }
    return (ail >= bil) ? a : b;
}

export default chooseEntry;
