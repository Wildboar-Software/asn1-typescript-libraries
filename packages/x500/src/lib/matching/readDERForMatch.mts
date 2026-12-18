import { DERElement } from "@wildboar/asn1";

/**
 * Read an extension for a synchronous comparison. Only borrow single-threaded
 * input, and only if the decoded fields stay local: a custom matcher (including
 * a timing-safe equality callback) may retain or modify its arguments.
 * @internal
 */
export function readDERForMatch(bytes: Uint8Array, borrow: boolean): DERElement {
    const el = new DERElement();
    el.fromBytes(bytes, borrow && bytes.buffer instanceof ArrayBuffer);
    return el;
}
