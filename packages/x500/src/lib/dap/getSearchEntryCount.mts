import type { SearchResult } from "../modules/DirectoryAbstractService/SearchResult.ta.mjs";
import getOptionallyProtectedValue from "../utils/getOptionallyProtectedValue.mjs";

/**
 * @summary Count the number of results in a `SearchResult`
 * @description
 *
 * This function counts the number of results in a `SearchResult`, recursing
 * into uncorrelated result sets, if they are present.
 *
 * @param sr The `SearchResult` whose entries are to be counted
 * @returns The number of entries in the `SearchResult`
 *
 * @function
 */
export function getSearchEntryCount (sr: SearchResult): number {
    const data = getOptionallyProtectedValue(sr);
    if ("searchInfo" in data) {
        return data.searchInfo.entries.length;
    } else if ("uncorrelatedSearchInfo" in data) {
        return data.uncorrelatedSearchInfo
            .map(getSearchEntryCount)
            .reduce((a, c) => (a + c), 0);
    } else {
        return 0;
    }
}

export default getSearchEntryCount;
