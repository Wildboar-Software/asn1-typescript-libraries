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
 * related entry or alias, so those entries are stored under a decimal index
 * instead. `nameToKey` always returns a key beginning with `rdnSequence:`,
 * so an index cannot collide with a directory name.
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
    const map: Map<string, EntryInformation> = new Map();

    // Same code in both branches: the array case is just an optimization by
    // using the much faster indexed loop.
    if (Array.isArray(entries)) {
        for (let i = 0; i < entries.length; i++) {
            const entry = entries[i];
            if (refs.has(entry)) {
                continue;
            }
            // Joined entries may share a name. A decimal index cannot be a
            // nameToKey result, which always begins with "rdnSequence:".
            const dn = entry.derivedEntry
                ? i.toString()
                : nameToKey(entry.name, stringifyAtav);
            const incumbent = map.get(dn);
            if (incumbent) {
                map.set(dn, chooseEntry(incumbent, entry));
            } else {
                map.set(dn, entry);
            }
            refs.add(entry);
        }
    } else {
        let i: number = 0;
        for (const entry of entries) {
            if (refs.has(entry)) {
                i++;
                continue;
            }
            const dn = entry.derivedEntry
                ? i.toString()
                : nameToKey(entry.name, stringifyAtav);
            const incumbent = map.get(dn);
            if (incumbent) {
                map.set(dn, chooseEntry(incumbent, entry));
            } else {
                map.set(dn, entry);
            }
            refs.add(entry);
            i++;
        }
    }

    return map.values();
}

export default dedupeEntries;
