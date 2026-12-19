import type { OBJECT_IDENTIFIER, DotDelimitedOidString } from "@wildboar/asn1";

/**
 * @summary Group items into a map by their OID
 * @description
 * 
 * I considered using `Map.groupBy()`, but benchmarks showed this to be slightly
 * slower.
 * 
 * @param {Array} items The items to be grouped
 * @param {Function} oidGetter A function that takes an item and obtains its object identifier
 * @returns {Map} A map of dot-delimited OID strings to values having those OIDs
 * @function
 */
export
function groupByOID <T>(
    items: T[] | IterableIterator<T>,
    oidGetter: (item: T) => OBJECT_IDENTIFIER | DotDelimitedOidString,
): Map<DotDelimitedOidString, T[]> {
    const result: Map<DotDelimitedOidString, T[]> = new Map();

    // Optimization: use indexed for loops if we have an array.
    if (Array.isArray(items)) {
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            const oid = oidGetter(item);
            const oidstr = (typeof oid === "object")
                ? oid.toString()
                : oid;
            let group = result.get(oidstr);
            if (!group) {
                group = [];
                result.set(oidstr, group);
            }
            group.push(item);
        }
    } else {
        for (const item of items) {
            const oid = oidGetter(item);
            const oidstr = (typeof oid === "object")
                ? oid.toString()
                : oid;
            let group = result.get(oidstr);
            if (!group) {
                group = [];
                result.set(oidstr, group);
            }
            group.push(item);
        }
    }

    return result;
};

export default groupByOID;
