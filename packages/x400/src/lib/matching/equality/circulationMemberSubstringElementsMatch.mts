import type { ASN1Element, OBJECT_IDENTIFIER } from "@wildboar/asn1";
import {
    createEqualityMatcher,
    type Matcher,
} from "@wildboar/x500";
import type { CirculationMember } from "../../modules/IPMSHeadingExtensions/CirculationMember.ta.mjs";
import { normalizePreparedORDescriptor } from "./oRDescriptorMatch.mjs";
import { oRDescriptorSubstringElementsMatchTyped } from "./oRDescriptorSubstringElementsMatch.mjs";
import { MATCH_FLAG_SUBSTRING_MATCH } from "./oRNameMatch.mjs";
import {
    circulationMemberValueMatcher,
    decodePreparedCirculationMemberAssertion,
    findCirculationRecipientElement,
} from "./circulationMemberMatch.mjs";

export
function circulationMemberSubstringElementsMatchTyped (
    assertion: CirculationMember,
    value: ASN1Element,
    getEqualityMatcher?: (attributeType: OBJECT_IDENTIFIER) => Matcher | undefined,
    flags: number = 0,
): boolean | undefined {
    const recipient = findCirculationRecipientElement(value, flags);
    if (!recipient) {
        return undefined;
    }
    return oRDescriptorSubstringElementsMatchTyped(
        assertion.circulation_recipient.recipient,
        recipient,
        getEqualityMatcher,
        flags,
    );
}

export
const circulationMemberSubstringElementsMatch: Matcher = createEqualityMatcher(
    decodePreparedCirculationMemberAssertion("circulationMemberSubstringElementsMatch", true),
    circulationMemberValueMatcher(MATCH_FLAG_SUBSTRING_MATCH),
    undefined,
    false,
    normalizePreparedORDescriptor,
);

export default circulationMemberSubstringElementsMatch;
