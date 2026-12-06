import type { INTEGER } from "@wildboar/asn1";
import { ub_extension_attributes } from "./modules/PkiPmiExternalDataTypes/ub-extension-attributes.va.mjs";

/** Convert a valid extension identifier to a number; invalid values return `undefined`. */
export function extensionAttributeId(value: INTEGER): number | undefined {
    if (value < 0 || value > ub_extension_attributes) {
        return undefined;
    }
    const id = Number(value);
    return Number.isInteger(id) ? id : undefined;
}
