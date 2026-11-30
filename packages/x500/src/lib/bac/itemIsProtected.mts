import {
    ASN1TagClass,
    ASN1UniversalType,
} from "@wildboar/asn1";
import type {
    ProtectedItems,
} from "../modules/BasicAccessControl/ProtectedItems.ta.mjs";
import objectClassesWithinRefinement from "../utils/objectClassesWithinRefinement.mjs";
import type ProtectedItem from "../types/ProtectedItem.mjs";
import {
    NameAndOptionalUID,
    _decode_NameAndOptionalUID,
} from "../modules/SelectedAttributeTypes/NameAndOptionalUID.ta.mjs";
import {
    type DistinguishedName,
    _decode_DistinguishedName,
} from "../modules/InformationFramework/DistinguishedName.ta.mjs";
import { compareRDNSequence } from "@wildboar/dn";
import { valueEqualityMatcher } from "../matching/valueEqualityMatcher.mjs";
import {
    evaluateFilter,
    sanitizeFilterMatchFlags,
    warnIfDisallowedMatchFlags,
    type EvaluateFilterSettings,
} from "../utils/evaluateFilter.mjs";
import {
    MATCH_FLAG_CONSTANT_TIME,
    MATCH_FLAG_DEBUG,
} from "../types/matching.mjs";
import {
    EntryInformation,
} from "../modules/DirectoryAbstractService/EntryInformation.ta.mjs";
import {
    Attribute,
} from "../modules/InformationFramework/Attribute.ta.mjs";
import compareElements from "../comparators/compareElements.mjs";

/**
 * @summary Whether the requested item is protected by the `ProtectedItems`.
 * @description
 *
 * This function determines whether the requested item is targeted by the
 * `ProtectedItems`.
 *
 * @param {object} request The aspect of the entry to which authorization is
 *  being requested.
 * @param {ProtectedItems} protectedItems The data structure that defines what
 *  is protected by the ACI item.
 * @param {function} getEqualityMatcher A function that takes an object
 *  identifier and returns another function (if one can be found) that can be
 *  used to compare two values of the same attribute type.
 * @returns `true` if the requested item is protected by the `ProtectedItems`,
 *  `false` if it is not, or `undefined` if the class refinement cannot be
 *  determined (for example, because its recursion budget is exhausted).
 * @function
 */
export
function itemIsProtected (
    request: ProtectedItem,
    protectedItems: ProtectedItems,
    requester: NameAndOptionalUID | undefined | null,
    settings: EvaluateFilterSettings,
): boolean | undefined {
    if ("entry" in request) {
        if (protectedItems.classes) {
            return objectClassesWithinRefinement(request.entry, protectedItems.classes);
        } else if (protectedItems.entry === null) {
            return true;
        } else {
            return false;
        }
    } else if ("attributeType" in request) {
        if (
            (protectedItems.allUserAttributeTypes === null)
            && !request.operational
        ) {
            return true;
        }
        if (
            (protectedItems.allUserAttributeTypesAndValues === null)
            && !request.operational
        ) {
            return true;
        }
        const attributeTypes = protectedItems.attributeType ?? [];
        const typeCount = attributeTypes.length;
        for (let i = 0; i < typeCount; i++) {
            if (request.attributeType.isEqualTo(attributeTypes[i])) {
                return true;
            }
        }
        return false;
    } else if ("value" in request) {
        const baseFlags = sanitizeFilterMatchFlags(settings.matchFlags);
        const constantTime = Boolean(baseFlags & MATCH_FLAG_CONSTANT_TIME);
        const debug = Boolean(baseFlags & MATCH_FLAG_DEBUG);
        warnIfDisallowedMatchFlags(settings.matchFlags, baseFlags, "itemIsProtected");
        if (
            (protectedItems.allUserAttributeTypesAndValues === null)
            && !request.operational
        ) {
            return true;
        }
        const allAttributeValues = protectedItems.allAttributeValues ?? [];
        const allValueCount = allAttributeValues.length;
        for (let i = 0; i < allValueCount; i++) {
            if (request.value.type_.isEqualTo(allAttributeValues[i])) {
                return true;
            }
        }
        let matched = false;
        const attributeValues = protectedItems.attributeValue ?? [];
        const valueCount = attributeValues.length;
        for (let i = 0; i < valueCount; i++) {
            const av = attributeValues[i];
            if (!request.value.type_.isEqualTo(av.type_)) {
                continue;
            }
            const matcher = settings.getEqualityMatcher(av.type_);
            if (
                matcher
                    ? matcher(av.value, request.value, settings.getEqualityMatcher, baseFlags) === true
                    : compareElements(av.value, request.value.value)
            ) {
                matched = true;
                if (!constantTime) {
                    return true;
                }
            }
        }
        const selfValue = protectedItems.selfValue ?? [];
        if (requester) {
            const selfCount = selfValue.length;
            let typeMatches = false;
            for (let i = 0; i < selfCount; i++) {
                if (selfValue[i].isEqualTo(request.value.type_)) {
                    typeMatches = true;
                    break;
                }
            }
            if (typeMatches) {
                try {
                    const elements = request.value.value.sequence;
                    const valueIsNameAndOptionalUID: boolean = (
                        (elements.length >= 1)
                        && (elements[0].tagClass === ASN1TagClass.universal)
                        && (elements[0].tagNumber === ASN1UniversalType.sequence)
                    );
                    const dn: DistinguishedName = valueIsNameAndOptionalUID
                        ? _decode_NameAndOptionalUID(request.value.value).dn
                        : _decode_DistinguishedName(request.value.value);
                    if (compareRDNSequence(
                        dn,
                        requester.dn,
                        valueEqualityMatcher(settings.getEqualityMatcher, baseFlags),
                    )) {
                        matched = true;
                        if (!constantTime) {
                            return true;
                        }
                    }
                } catch (e) {
                    if (debug) {
                        console.error(
                            `@wildboar/x500: debug: itemIsProtected: selfValue decode/comparison failed for attribute type ${request.value.type_.toString()}: ${e}`,
                        );
                    }
                    // Not a name, so selfValue does not match. Other selectors may.
                }
            }
        }
        if (protectedItems.rangeOfValues) {
            const rangeSettings = (settings.matchFlags === undefined || settings.matchFlags === baseFlags)
                ? settings
                : { ...settings, matchFlags: baseFlags };
            const rangeMatched = Boolean(evaluateFilter(
                protectedItems.rangeOfValues,
                [
                    new EntryInformation(
                        {
                            rdnSequence: [],
                        },
                        undefined,
                        [
                            {
                                attribute: new Attribute(
                                    request.value.type_,
                                    [ request.value.value ],
                                    undefined,
                                ),
                            },
                        ],
                    ),
                ],
                rangeSettings,
            )?.matched);
            if (rangeMatched) {
                matched = true;
            }
        }
        /*
        restrictedBy is supported, but not in this function: to clarify, this
        field is not used in determining whether the item is protected. ITU-T
        Recommendation X.501 (2019), Section 18.4.2.4, states that:

        "This is only relevant when the permission sought is add, and all
        context assertions shall be satisfied. It does not provide for
        general use of contexts to differentiate protected items for other
        permissions."
        */
        return matched;
    } else {
        return false; // For lack of knowing what to do.
    }
}

export default itemIsProtected;
