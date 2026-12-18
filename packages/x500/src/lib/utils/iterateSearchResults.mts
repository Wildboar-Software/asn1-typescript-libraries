import type { SearchResult } from "../modules/DirectoryAbstractService/SearchResult.ta.mjs";
import { getOptionallyProtectedValue } from "./getOptionallyProtectedValue.mjs";

const MAX_RECURSION: number = 100;

/**
 * Yield the outer search result and its contained results, depth-first in
 * array order. Signed and unsigned wrappers, uncorrelated containers, and
 * unrecognized alternatives are yielded unchanged.
 *
 * A result already on the current path is skipped; shared results on
 * different paths are yielded again. At most 100 results on any path are
 * entered, including the outermost result.
 */
export function* iterateSearchResults(result: SearchResult): Generator<SearchResult, void, undefined> {
    yield* walk(result, new Set(), MAX_RECURSION);
}

function* walk(
    result: SearchResult,
    stack: Set<SearchResult>,
    remaining: number,
): Generator<SearchResult, void, undefined> {
    if (remaining <= 0 || stack.has(result)) return;
    stack.add(result);
    try {
        yield result;
        const data = getOptionallyProtectedValue(result);
        if ("uncorrelatedSearchInfo" in data) {
            for (const inner of data.uncorrelatedSearchInfo) {
                yield* walk(inner, stack, remaining - 1);
            }
        }
    } finally {
        stack.delete(result);
    }
}

export default iterateSearchResults;
