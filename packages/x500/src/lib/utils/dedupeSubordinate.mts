import type {
    ListResultData_listInfo_subordinates_Item,
} from "../modules/DirectoryAbstractService/ListResultData-listInfo-subordinates-Item.ta.mjs";
import chooseSubordinate from "./chooseSubordinate.mjs";
import {
    relativeDistinguishedNameToKey,
    type StringifyAttributeTypeAndValue,
} from "@wildboar/dn";

export function dedupeSubordinates (
    subs: ListResultData_listInfo_subordinates_Item[] | IterableIterator<ListResultData_listInfo_subordinates_Item>,
    stringifyAtav?: StringifyAttributeTypeAndValue,
): IterableIterator<ListResultData_listInfo_subordinates_Item> {
    const refs: Set<ListResultData_listInfo_subordinates_Item> = new Set();
    const map: Map<string, ListResultData_listInfo_subordinates_Item> = new Map();

    // Same code in both branches: the array case is just an optimization by
    // using the much faster indexed loop.
    if (Array.isArray(subs)) {
        for (let i = 0; i < subs.length; i++) {
            const sub = subs[i];
            if (refs.has(sub)) {
                continue;
            }
            let key: string;
            try {
                key = relativeDistinguishedNameToKey(sub.rdn, stringifyAtav);
            } catch {
                // A malformed RDN cannot be keyed. Keep the subordinate
                // under its index so the rest of the merge can continue.
                // A successful RDN key contains "=", so an index cannot
                // collide with it.
                key = i.toString();
            }
            const incumbent = map.get(key);
            if (incumbent) {
                map.set(key, chooseSubordinate(incumbent, sub));
            } else {
                map.set(key, sub);
            }
            refs.add(sub);
        }
    } else {
        let i: number = 0;
        for (const sub of subs) {
            if (refs.has(sub)) {
                i++;
                continue;
            }
            let key: string;
            try {
                key = relativeDistinguishedNameToKey(sub.rdn, stringifyAtav);
            } catch {
                key = i.toString();
            }
            const incumbent = map.get(key);
            if (incumbent) {
                map.set(key, chooseSubordinate(incumbent, sub));
            } else {
                map.set(key, sub);
            }
            refs.add(sub);
            i++;
        }
    }

    return map.values();
}

export default dedupeSubordinates;
