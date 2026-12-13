import { normalizedURIKey } from "./uriNormalization.mjs";

/**
 * Key for BundleEID comparison. RFC 9174 uses URI comparison; RFC 9758
 * defines equivalent textual forms for ipn EIDs.
 * @internal
 */
export function bundleEIDKey(value: string): string {
    if (/^dtn:none$/i.test(value)) return JSON.stringify(["dtn", "none"]);

    const ipn = /^ipn:(?:(0|[1-9]\d*)\.)?(!|0|[1-9]\d*)\.(0|[1-9]\d*)$/i.exec(value);
    if (ipn) {
        const allocator = ipn[1] ?? "0";
        const node = ipn[2] === "!"
            ? "4294967295" // Established in https://www.rfc-editor.org/info/rfc9758/#section-4
            : ipn[2]!
            ;
        const service = ipn[3]!;
        if (
            Number(allocator) <= 0xFFFFFFFF
            && Number(node) <= 0xFFFFFFFF
            && (ipn[2] !== "!" || ipn[1] === undefined)
        ) {
            return JSON.stringify(["ipn", allocator, node, service]);
        }
    }

    // Avoid WHATWG URL's removal of whitespace from invalid input.
    if (/[^\x21-\x7E]/.test(value)) return JSON.stringify(["raw", value]);
    return normalizedURIKey(value);
}
