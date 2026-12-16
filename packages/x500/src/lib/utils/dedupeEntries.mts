import type { EntryInformation } from "../modules/DirectoryAbstractService/EntryInformation.ta.mjs";
import { _encode_DistinguishedName } from "../modules/InformationFramework/DistinguishedName.ta.mjs";
import { chooseEntry } from "./chooseEntry.mjs";
import { nameToKey, type StringifyAttributeTypeAndValue } from "@wildboar/dn";

/**
 * @summary Deduplicate entries
 * @description
 * 
 * Removes duplicate search result entries from `entries`. The exact procedures
 * for doing this are not specified in ITU-T Recommendation X.518 (2019),
 * Section 21, but since directory names are supposed to be globally unique,
 * we simply deduplicate by name; to do this, directory names are converted to
 * strings and added to a `Map` to deduplicate them, which is liable to being
 * imperfect.
 * 
 * @param entries The entries to be deduplicated
 * @param stringifyAtav A function that converts an attribute type and value to
 *  a comparable string.
 * @returns The de-duplicated entries
 * @function
 */
function dedupeEntries (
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
            const dn = nameToKey(entry.name, stringifyAtav);
            const incumbent = map.get(dn);
            if (incumbent) {
                map.set(dn, chooseEntry(incumbent, entry));
            } else {
                map.set(dn, entry);
            }
            refs.add(entry);
        }
    } else {
        for (const entry of entries) {
            if (refs.has(entry)) {
                continue;
            }
            const dn = nameToKey(entry.name, stringifyAtav);
            const incumbent = map.get(dn);
            if (incumbent) {
                map.set(dn, chooseEntry(incumbent, entry));
            } else {
                map.set(dn, entry);
            }
            refs.add(entry);
        }
    }

    return map.values();
}

export default dedupeEntries;
