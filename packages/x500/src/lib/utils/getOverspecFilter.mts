import type { Filter } from "../modules/DirectoryAbstractService/Filter.ta.mjs";

const MAX_FILTER_DEPTH = 128;

/**
 * @summary Construct an X.511 `overspecFilter` from a `Filter` and matched `Filter` node references
 * @description
 *
 * Prunes `filter` to preserve those elements present in `matchedFilters`
 * (matched by object reference, as populated by `evaluateFilter` via
 * `options.matchedFilters`), per ITU-T Recommendation X.511, Section 11.2.2
 * (`checkOverspecified` / `overspecFilter`).
 *
 * - An `item` node is retained iff `matchedFilters.has(filter)`.
 * - A `not` node is retained intact iff `matchedFilters.has(filter)`; if the
 *   negated filter never matched any entry, it is omitted (`undefined`).
 * - An `and` node retains its non-empty pruned children; if none remain, it is
 *   omitted (`undefined`); if one remains, that child is unwrapped directly.
 * - An `or` node that itself matched (`matchedFilters.has(filter)`) retains
 *   only branches that actually matched (`matchedFilters.has(subfilter)`),
 *   recursively pruning them (so an `and` branch whose leaves matched
 *   separately but whose conjunction never matched is omitted); if the `or`
 *   node never matched as a whole, its children are recursively pruned to
 *   preserve any nested elements that matched. Single remaining children are
 *   unwrapped directly.
 *
 * Returns `undefined` when no elements matched (or if `recursionTTL` is
 * exhausted or not a positive safe integer), indicating that no
 * `overspecFilter` should be returned in the `PartialOutcomeQualifier`.
 *
 * @param filter The original search `Filter`.
 * @param matchedFilters Set of `Filter` node references from `filter` that
 *  evaluated to `true` for at least one candidate entry.
 * @param recursionTTL Maximum filter nodes on a recursive path, including the
 *  root. Defaults to 128.
 * @returns The pruned `overspecFilter`, or `undefined` if no elements matched.
 * @function
 * @author Gemini 4 Neon
 */
export
function getOverspecFilter (
    filter: Filter,
    matchedFilters: ReadonlySet<Filter>,
    recursionTTL: number = MAX_FILTER_DEPTH,
): Filter | undefined {
    if (!Number.isSafeInteger(recursionTTL) || recursionTTL <= 0) {
        return undefined;
    }
    if (matchedFilters.size === 0) {
        return undefined;
    }
    return pruneOverspecFilter(filter, matchedFilters, recursionTTL);
}

function pruneOverspecFilter (
    filter: Filter,
    matchedFilters: ReadonlySet<Filter>,
    remainingDepth: number,
): Filter | undefined {
    if (remainingDepth <= 0) {
        return undefined;
    }
    if ("item" in filter) {
        return matchedFilters.has(filter) ? filter : undefined;
    } else if ("not" in filter) {
        return matchedFilters.has(filter) ? filter : undefined;
    } else if ("and" in filter) {
        const kept: Filter[] = [];
        for (const subfilter of filter.and) {
            const pruned = pruneOverspecFilter(subfilter, matchedFilters, remainingDepth - 1);
            if (pruned !== undefined) {
                kept.push(pruned);
            }
        }
        if (kept.length === 0) {
            return undefined;
        }
        if (kept.length === 1) {
            return kept[0];
        }
        return { and: kept };
    } else if ("or" in filter) {
        const orMatched = matchedFilters.has(filter);
        const kept: Filter[] = [];
        for (const subfilter of filter.or) {
            if (orMatched && !matchedFilters.has(subfilter)) {
                continue;
            }
            const pruned = pruneOverspecFilter(subfilter, matchedFilters, remainingDepth - 1);
            if (pruned !== undefined) {
                kept.push(pruned);
            }
        }
        if (kept.length === 0) {
            return undefined;
        }
        if (kept.length === 1) {
            return kept[0];
        }
        return { or: kept };
    } else {
        return undefined;
    }
}

export default getOverspecFilter;
