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
 * Entries with `derivedEntry` `TRUE` are not counted as duplicate just for
 * having the same name as other entries; this is expected when an entry is
 * derived from one or more others.
 *
 * If a name cannot be converted to a key, that entry is stored under its
 * input index instead, so one malformed name does not abort the merge.
 * `nameToKey` results begin with `rdnSequence:`, so an index cannot collide
 * with a successfully keyed name.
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
            // Derived entries may share a name. A decimal index cannot be a
            // nameToKey result, which always begins with "rdnSequence:", so we
            // use the entry index to ensure that these derived entries always
            // get returned (unless they are duplicate by reference).
            let dn: string;
            if (entry.derivedEntry) {
                dn = i.toString();
            } else {
                try {
                    dn = nameToKey(entry.name, stringifyAtav);
                } catch {
                    // A malformed or unsupported name cannot be keyed. Keep
                    // the entry under its index so the rest of the merge
                    // can continue.
                    dn = i.toString();
                }
            }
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
            // See comment above for the rationale.
            let dn: string;
            if (entry.derivedEntry) {
                dn = i.toString();
            } else {
                try {
                    dn = nameToKey(entry.name, stringifyAtav);
                } catch {
                    // A malformed or unsupported name cannot be keyed. Keep
                    // the entry under its index so the rest of the merge
                    // can continue.
                    dn = i.toString();
                }
            }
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
