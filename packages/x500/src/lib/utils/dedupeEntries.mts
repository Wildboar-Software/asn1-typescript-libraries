import type { EntryInformation } from "../modules/DirectoryAbstractService/EntryInformation.ta.mjs";
import { chooseEntry } from "./chooseEntry.mjs";
import { nameToKey, type StringifyAttributeTypeAndValue } from "@wildboar/dn";

/**
 * @summary Deduplicate entries
 * @description
 *
 * Removes duplicate search result entries from `entries`. The exact procedures
 * for doing this are not specified in ITU-T Recommendation X.518 (2019),
 * Section 21, but since directory names are supposed to be globally unique,
 * non-derived entries are deduplicated by name; to do this, directory names
 * are converted to strings and added to a `Map` to deduplicate them, which is
 * liable to being imperfect.
 *
 * Entries with `derivedEntry` TRUE are joined results. ITU-T Recommendation
 * X.511 (2019), Section 7.7.1, allows `name` on such an entry to be any
 * related entry or alias, so those entries are not keyed by name. They are
 * kept unless the same object appears more than once.
 *
 * @param entries The entries to be deduplicated
 * @param stringifyAtav A function that converts an attribute type and value to
 *  a comparable string.
 * @returns The de-duplicated entries
 * @function
 */
export function dedupeEntries (
    entries: EntryInformation[] | IterableIterator<EntryInformation>,
    stringifyAtav?: StringifyAttributeTypeAndValue,
): IterableIterator<EntryInformation> {
    const refs: Set<EntryInformation> = new Set();
    const map: Map<string, number> = new Map();
    const result: EntryInformation[] = [];

    const consider = (entry: EntryInformation): void => {
        if (refs.has(entry)) {
            return;
        }
        refs.add(entry);
        // Joined entries may share a name, including with a non-derived entry.
        if (entry.derivedEntry) {
            result.push(entry);
            return;
        }
        const dn = nameToKey(entry.name, stringifyAtav);
        const index = map.get(dn);
        if (index !== undefined) {
            result[index] = chooseEntry(result[index], entry);
        } else {
            map.set(dn, result.length);
            result.push(entry);
        }
    };

    // Same code in both branches: the array case is just an optimization by
    // using the much faster indexed loop.
    if (Array.isArray(entries)) {
        for (let i = 0; i < entries.length; i++) {
            consider(entries[i]);
        }
    } else {
        for (const entry of entries) {
            consider(entry);
        }
    }

    return result.values();
}

export default dedupeEntries;
