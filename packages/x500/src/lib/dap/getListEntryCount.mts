import type { ListResult } from "../modules/DirectoryAbstractService/ListResult.ta.mjs";
import getOptionallyProtectedValue from "../utils/getOptionallyProtectedValue.mjs";

/**
 * @summary Count the number of results in a `ListResult`
 * @description
 *
 * This function counts the number of results in a `ListResult`, recursing into
 * uncorrelated result sets, if they are present.
 *
 * @param lr The `ListResult` whose entries are to be counted
 * @returns The number of entries in the `ListResult`
 *
 * @function
 */
export function getListEntryCount (lr: ListResult): number {
    const data = getOptionallyProtectedValue(lr);
    if ("listInfo" in data) {
        return data.listInfo.subordinates.length;
    } else if ("uncorrelatedListInfo" in data) {
        return data.uncorrelatedListInfo
            .map(getListEntryCount)
            .reduce((a, c) => (a + c), 0);
    } else {
        return 0;
    }
}

export default getListEntryCount;
