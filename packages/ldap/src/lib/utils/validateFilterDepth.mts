import { ASN1ConstructionError } from "@wildboar/asn1";
import type { Filter } from "../modules/Lightweight-Directory-Access-Protocol-V3/Filter.ta.mjs";

/** Match the BER decoder's maximum number of filters on a path. */
export const MAX_FILTER_DEPTH: number = 20;

/** Reject cycles and excessive depth without recursively traversing the input. */
export function validateFilterDepth(filter: Filter): void {
    type Frame = { filter: Filter; children?: readonly Filter[]; next: number };
    const stack: Frame[] = [{ filter, next: 0 }];
    const active = new WeakSet<object>();
    while (stack.length) {
        const frame = stack[stack.length - 1];
        if (!frame.children) {
            if (active.has(frame.filter)) {
                throw new ASN1ConstructionError("Cyclic LDAP filter.");
            }
            if (stack.length > MAX_FILTER_DEPTH) {
                throw new ASN1ConstructionError("Filter nesting too deep.");
            }
            active.add(frame.filter);
            frame.children = "and" in frame.filter ? frame.filter.and
                : "or" in frame.filter ? frame.filter.or
                : "not" in frame.filter ? [frame.filter.not]
                : [];
        }
        if (frame.next < frame.children.length) {
            stack.push({ filter: frame.children[frame.next++], next: 0 });
        } else {
            active.delete(frame.filter);
            stack.pop();
        }
    }
}
