import type { OBJECT_IDENTIFIER } from "@wildboar/asn1";
import type { GetDistinguishedValueMatcher } from "@wildboar/dn";
import { AttributeTypeAndValue } from "../modules/InformationFramework/AttributeTypeAndValue.ta.mjs";
import {
    MATCH_FLAG_USED_FOR_NAME,
    type Matcher,
} from "../types/matching.mjs";

/**
 * Present a `Matcher` lookup as the single-value equality lookup used
 * when comparing distinguished names and other nested values.
 *
 * A `Matcher` compares an assertion with an attribute. Name comparison
 * has two encoded values, so the stored value is wrapped in an
 * `AttributeTypeAndValue` of the naming attribute's type. By default an
 * UNDEFINED value outcome does not match; `preserveUndefined` is for
 * three-valued matching-rule evaluation.
 */
export
function valueEqualityMatcher (
    getEqualityMatcher?: (attributeType: OBJECT_IDENTIFIER) => Matcher | undefined,
    flags: number = 0,
    preserveUndefined: boolean = false,
): GetDistinguishedValueMatcher | undefined {
    if (!getEqualityMatcher) {
        return undefined;
    }
    return (attributeType) => {
        const matcher = getEqualityMatcher(attributeType);
        if (!matcher) {
            return undefined;
        }
        return (assertion, value) => {
            const result = matcher(
                assertion,
                new AttributeTypeAndValue(attributeType, value),
                getEqualityMatcher,
                flags | MATCH_FLAG_USED_FOR_NAME,
            );
            return preserveUndefined ? result : result === true;
        };
    };
}
