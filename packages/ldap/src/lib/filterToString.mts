import type { Filter } from "./modules/Lightweight-Directory-Access-Protocol-V3/Filter.ta.mjs";
import {
    rfc4515Value,
} from "./textual.mjs";
import { attributeDescriptionText } from "./identifiers.mjs";
import { validateFilterDepth } from "./utils/validateFilterDepth.mjs";

/**
 * @summary Stringify a filter according to RFC 4515.
 * @description
 * 
 * This function stringifies a filter according to
 * [IETF RFC 4515](https://www.rfc-editor.org/rfc/rfc4515).
 * 
 * @param filter The filter to stringify.
 * @returns The stringified filter.
 * @throws If the filter cannot be represented, is cyclic, or is too deep.
 * @function
 */
export
function stringifyFilter (filter: Filter): string {
    validateFilterDepth(filter);
    return stringifyFilterInner(filter);
}

function stringifyFilterInner (filter: Filter): string {
    if ("and" in filter) {
        return `(&${filter.and.map(stringifyFilterInner).join("")})`;
    } else if ("or" in filter) {
        return `(|${filter.or.map(stringifyFilterInner).join("")})`;
    } else if ("not" in filter) {
        return `(!${stringifyFilterInner(filter.not)})`;
    } else if ("equalityMatch" in filter) {
        return `(${filter.equalityMatch.toString()})`;
    } else if ("substrings" in filter) {
        return filter.substrings.toString();
    } else if ("greaterOrEqual" in filter) {
        const normAttr = attributeDescriptionText(filter.greaterOrEqual.attributeDesc);
        const normValue = rfc4515Value(filter.greaterOrEqual.assertionValue);
        return `(${normAttr}>=${normValue})`;
    } else if ("lessOrEqual" in filter) {
        const normAttr = attributeDescriptionText(filter.lessOrEqual.attributeDesc);
        const normValue = rfc4515Value(filter.lessOrEqual.assertionValue);
        return `(${normAttr}<=${normValue})`;
    } else if ("present" in filter) {
        return `(${attributeDescriptionText(filter.present)}=*)`;
    } else if ("approxMatch" in filter) {
        const normAttr = attributeDescriptionText(filter.approxMatch.attributeDesc);
        const normValue = rfc4515Value(filter.approxMatch.assertionValue);
        return `(${normAttr}~=${normValue})`;
    } else if ("extensibleMatch" in filter) {
        return filter.extensibleMatch.toString();
    } else {
        throw new Error("Cannot stringify an unrecognized LDAP filter choice.");
    }
}

export default stringifyFilter;

