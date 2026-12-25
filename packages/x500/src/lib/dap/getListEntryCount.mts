import type { ListResult } from "../modules/DirectoryAbstractService/ListResult.ta.mjs";
import getOptionallyProtectedValue from "../utils/getOptionallyProtectedValue.mjs";

/**
 * Maximum `ListResult`s on one path, including the outermost result.
 * Matches `iterateListResults`.
 */
const MAX_RECURSION: number = 100;

/**
 * @summary Out-parameter set when a recursion budget is exhausted
 * @description
 *
 * `recursionLimited` is set to `true` if a nested uncorrelated result was not
 * entered because the remaining depth reached zero. The associated count is
 * then only a lower bound.
 */
export type RecursionLimitOut = {
    recursionLimited?: boolean;
};

/**
 * @summary Count the number of results in a `ListResult`
 * @description
 *
 * This function counts the number of results in a `ListResult`, recursing into
 * uncorrelated result sets, if they are present.
 *
 * Nesting is capped by `recursionTTL` `ListResult`s on one path, counting the
 * outermost result (default 100, matching `iterateListResults`). Entries at
 * that depth are still counted. A deeper contained result is not entered,
 * which keeps a long chain from exhausting the call stack.
 *
 * If `out` is supplied and the budget is exhausted, `out.recursionLimited` is
 * set to `true` so the caller can treat the returned count as a minimum.
 * Without `out`, truncated subtrees still contribute `0`.
 *
 * @param lr The `ListResult` whose entries are to be counted
 * @param recursionTTL Remaining nesting depth permitted, including this result.
 *  Defaults to 100.
 * @param out Optional out-parameter updated when the recursion limit is hit
 * @returns The number of entries in the `ListResult`
 *
 * @function
 */
export function getListEntryCount (
    lr: ListResult,
    recursionTTL: number = MAX_RECURSION,
    out?: RecursionLimitOut,
): number {
    if (recursionTTL <= 0) {
        if (out) {
            out.recursionLimited = true;
        }
        return 0;
    }
    const data = getOptionallyProtectedValue(lr);
    if ("listInfo" in data) {
        return data.listInfo.subordinates.length;
    } else if ("uncorrelatedListInfo" in data) {
        let total = 0;
        const uncorrelated = data.uncorrelatedListInfo;
        const count = uncorrelated.length;
        for (let i = 0; i < count; i++) {
            total += getListEntryCount(uncorrelated[i], recursionTTL - 1, out);
        }
        return total;
    } else {
        return 0;
    }
}

export default getListEntryCount;
