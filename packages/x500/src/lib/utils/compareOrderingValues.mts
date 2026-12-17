import type { ASN1Element, OBJECT_IDENTIFIER } from "@wildboar/asn1";
import { AttributeTypeAndValue } from "../modules/InformationFramework/AttributeTypeAndValue.ta.mjs";
import { MATCH_FLAG_ORDERING_GREATER, type Matcher } from "../types/matching.mjs";

/**
 * Compare two values using an ordering matcher. An indeterminate match
 * yields `undefined`; malformed assertions may throw. Marked heterogeneous
 * matchers are not used. An unmarked matcher is assumed to accept values as
 * assertions for the fallback comparison.
 * @internal
 */
export function compareOrderingValues(
    matcher: Matcher,
    type: OBJECT_IDENTIFIER,
    a: ASN1Element,
    b: ASN1Element,
): number | undefined {
    if (matcher.assertionSyntaxDiffersFromValueSyntax) {
        return undefined;
    }
    if (matcher.sorter) {
        return matcher.sorter(a, b);
    }
    const stored = new AttributeTypeAndValue(type, a);
    const less = matcher(b, stored);
    if (less === undefined) {
        return undefined;
    }
    if (less) {
        return -1;
    }
    const greater = matcher(b, stored, undefined, MATCH_FLAG_ORDERING_GREATER);
    if (greater === undefined) {
        return undefined;
    }
    return greater ? 1 : 0;
}
