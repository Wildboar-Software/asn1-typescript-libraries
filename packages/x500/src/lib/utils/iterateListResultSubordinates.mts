import type { ListResult } from "../modules/DirectoryAbstractService/ListResult.ta.mjs";
import type { ListResultData_listInfo_subordinates_Item } from "../modules/DirectoryAbstractService/ListResultData-listInfo-subordinates-Item.ta.mjs";
import { getOptionallyProtectedValue } from "./getOptionallyProtectedValue.mjs";
import { iterateListResults } from "./iterateListResults.mjs";

/**
 * @summary Yield subordinate entries from a `ListResult`
 * @description
 *
 * Yields each `listInfo.subordinates` item. When the result is
 * `uncorrelatedListInfo` (a `SET OF ListResult` from DSAs whose results
 * were not merged), each contained `ListResult` is walked the same way,
 * depth-first, in array order. Signed and unsigned results are both
 * unwrapped.
 *
 * An unrecognized `ListResultData` alternative yields nothing. A
 * `ListResult` already on the current path is skipped, so a cyclic
 * in-memory graph ends. The same object reached by two different paths
 * is yielded again.
 *
 * Nesting is capped at 100 `ListResult`s on one path, counting the
 * outermost result. Entries at that depth are still yielded. A deeper
 * contained result is not entered, which keeps a long chain from
 * exhausting the call stack.
 *
 * `subordinates` is a `SET OF`. Order is insignificant unless the list
 * was paged or sorted; this generator keeps the array order it was given.
 *
 * @param {ListResult} result The list result to walk.
 * @returns {Generator} Subordinate entries from this result and from
 *  contained results.
 * @generator
 */
export
function* iterateListResultSubordinates (
    result: ListResult,
): Generator<ListResultData_listInfo_subordinates_Item, void, undefined> {
    for (const current of iterateListResults(result)) {
        const data = getOptionallyProtectedValue(current);
        if ("listInfo" in data) {
            yield* data.listInfo.subordinates;
        }
    }
}

export default iterateListResultSubordinates;
