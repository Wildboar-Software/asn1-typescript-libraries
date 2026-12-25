import type { SearchResult } from "../modules/DirectoryAbstractService/SearchResult.ta.mjs";
import getOptionallyProtectedValue from "../utils/getOptionallyProtectedValue.mjs";
import type { RecursionLimitOut } from "./getListEntryCount.mjs";

/**
 * Maximum `SearchResult`s on one path, including the outermost result.
 * Matches `iterateSearchResults`.
 */
const MAX_RECURSION: number = 100;

/**
 * @summary Count the number of results in a `SearchResult`
 * @description
 *
 * This function counts the number of results in a `SearchResult`, recursing
 * into uncorrelated result sets, if they are present.
 *
 * Nesting is capped by `recursionTTL` `SearchResult`s on one path, counting
 * the outermost result (default 100, matching `iterateSearchResults`).
 * Entries at that depth are still counted. A deeper contained result is not
 * entered, which keeps a long chain from exhausting the call stack.
 *
 * If `out` is supplied and the budget is exhausted, `out.recursionLimited` is
 * set to `true` so the caller can treat the returned count as a minimum.
 * Without `out`, truncated subtrees still contribute `0`.
 *
 * @param sr The `SearchResult` whose entries are to be counted
 * @param recursionTTL Remaining nesting depth permitted, including this result.
 *  Defaults to 100.
 * @param out Optional out-parameter updated when the recursion limit is hit
 * @returns The number of entries in the `SearchResult`
 *
 * @function
 */
export function getSearchEntryCount (
    sr: SearchResult,
    recursionTTL: number = MAX_RECURSION,
    out?: RecursionLimitOut,
): number {
    if (recursionTTL <= 0) {
        if (out) {
            out.recursionLimited = true;
        }
        return 0;
    }
    const data = getOptionallyProtectedValue(sr);
    if ("searchInfo" in data) {
        return data.searchInfo.entries.length;
    } else if ("uncorrelatedSearchInfo" in data) {
        let total = 0;
        const uncorrelated = data.uncorrelatedSearchInfo;
        const count = uncorrelated.length;
        for (let i = 0; i < count; i++) {
            total += getSearchEntryCount(uncorrelated[i], recursionTTL - 1, out);
        }
        return total;
    } else {
        return 0;
    }
}

export default getSearchEntryCount;
