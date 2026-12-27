import type { ASN1Element, OBJECT_IDENTIFIER } from "@wildboar/asn1";
import { createEqualityMatcher, type Matcher } from "@wildboar/x500";
import type { RecipientSpecifier } from "../../modules/IPMSInformationObjects/RecipientSpecifier.ta.mjs";
import { oRDescriptorElementsMatchTyped } from "./oRDescriptorElementsMatch.mjs";
import { normalizePreparedORDescriptor } from "./oRDescriptorMatch.mjs";
import { MATCH_FLAG_ELEMENTS_MATCH } from "./oRNameMatch.mjs";
import {
    decodePreparedRecipientSpecifierAssertion,
    findRecipientElement,
    recipientSpecifierValueMatcher,
} from "./recipientSpecifierMatch.mjs";

export
function recipientSpecifierElementsMatchTyped (
    assertion: RecipientSpecifier,
    value: ASN1Element,
    getEqualityMatcher?: (attributeType: OBJECT_IDENTIFIER) => Matcher | undefined,
    flags: number = 0,
): boolean | undefined {
    const recipient = findRecipientElement(value, flags);
    if (!recipient) {
        return undefined;
    }
    return oRDescriptorElementsMatchTyped(
        assertion.recipient,
        recipient,
        getEqualityMatcher,
        flags,
    );
}

export
const recipientSpecifierElementsMatch: Matcher = createEqualityMatcher(
    decodePreparedRecipientSpecifierAssertion("recipientSpecifierElementsMatch"),
    recipientSpecifierValueMatcher(MATCH_FLAG_ELEMENTS_MATCH),
    undefined,
    false,
    normalizePreparedORDescriptor,
);

export default recipientSpecifierElementsMatch;
