import {
    ASN1Error,
    type External,
} from "@wildboar/asn1";
import {
    compareBytes,
    compareName,
    type GetDistinguishedValueMatcher,
} from "@wildboar/dn";
import { orAddressesMatch } from "@wildboar/or-address";
import { compareElements } from "./compareElements.mjs";
import type { GeneralName } from "./GeneralName.ta.mjs";
import { validateKnownIA5Element } from "./ia5.mjs";
import { dnsEqual, rfc822Equal, uriEqual } from "./stringMatch.mjs";
import { isValidOtherName } from "./otherNameValidation.mjs";
import { otherNameNormalizer } from "./otherNameMatching.mjs";

/**
 * @summary Compare two `GeneralName`s, one to one
 * @description
 *
 * Returns `false` as soon as the two values use different CHOICE alternatives.
 * `rfc822Name` and `dNSName` use case folding; URI comparison uses a shared
 * normalization form. `iPAddress` is a byte loop. `directoryName` uses
 * `compareName`.
 *
 * The domain of an email address is case-insensitive and the local-part is
 * not; a DNS name is case-insensitive; URIs use WHATWG URL to approximate
 * RFC 5280 section 7.4 normalization; an EDI party name uses case-ignore
 * directory-string matching. URI comparison uses WHATWG URL semantics, which
 * can merge distinct inputs (including numeric hosts or empty credentials)
 * and may not match all equivalent URIs. Inputs URL cannot parse compare
 * exactly; this is not URI validation.
 *
 * `XmppAddr` otherName values use X.520 string preparation with case folding
 * for the localpart, guarded IDNA conversion for the domainpart, and X.520
 * string preparation without case folding for the resourcepart. This is an
 * approximation, not full XMPP address preparation. Other otherName types
 * continue to use opaque ASN.1 element comparison.
 *
 * `x400Address` uses the O/R-address matching rules in `@wildboar/or-address`.
 * Both directions must match, so presentation-address subset matching does not
 * make this comparison asymmetric. An empty or unsupported X.400 address is
 * treated as not equal; malformed extension decoding errors propagate.
 * Matching alternative repertoires can be
 * non-transitive; {@link generalNameToKey} cannot represent this comparison.
 *
 * `getMatcher` is only used for distinguished values inside a
 * `directoryName`. The default directory-name key is heuristic and need not
 * agree with this comparator, even without a matcher. Supplying a matcher can
 * also make two names compare equal when their default keys differ.
 * This boolean API treats an indeterminate directory-name comparison as
 * not equal; use `compareName` when the distinction is needed.
 * An IA5 alternative containing a non-IA5 character is also not equal,
 * including to itself.
 * An `otherName` with an invalid INSTANCE OF structure is not equal,
 * including to itself.
 * An XmppAddr with malformed UTF-8, an incomplete structure, an unsafe or
 * unconvertible domain or an unpreparable localpart or resourcepart does not match.
 *
 * @param a One general name
 * @param b The other general name
 * @param getMatcher Optional equality matcher for attribute types inside a directory name
 * @returns `true` if the names match
 * @function
 */
export function compareGeneralName(
    a: GeneralName,
    b: GeneralName,
    getMatcher?: GetDistinguishedValueMatcher,
): boolean {
    if ("otherName" in a) {
        return ("otherName" in b) && otherNameEqual(a.otherName, b.otherName);
    }
    if ("rfc822Name" in a) {
        return ("rfc822Name" in b) && rfc822Equal(a.rfc822Name, b.rfc822Name);
    }
    if ("dNSName" in a) {
        return ("dNSName" in b) && dnsEqual(a.dNSName, b.dNSName);
    }
    if ("x400Address" in a) {
        if (!("x400Address" in b)) {
            return false;
        }
        return orAddressesMatch(a.x400Address, b.x400Address) ?? false;
    }
    if ("directoryName" in a) {
        return ("directoryName" in b)
            && compareName(a.directoryName, b.directoryName, getMatcher) === true;
    }
    if ("ediPartyName" in a) {
        return ("ediPartyName" in b) && a.ediPartyName.isEqualTo(b.ediPartyName);
    }
    if ("uniformResourceIdentifier" in a) {
        return ("uniformResourceIdentifier" in b)
            && uriEqual(a.uniformResourceIdentifier, b.uniformResourceIdentifier);
    }
    if ("iPAddress" in a) {
        return ("iPAddress" in b) && compareBytes(a.iPAddress, b.iPAddress) === 0;
    }
    if ("registeredID" in a) {
        return ("registeredID" in b) && a.registeredID.isEqualTo(b.registeredID);
    }
    if ("otherName" in b || "rfc822Name" in b || "dNSName" in b
        || "x400Address" in b || "directoryName" in b || "ediPartyName" in b
        || "uniformResourceIdentifier" in b || "iPAddress" in b || "registeredID" in b) {
        return false;
    }
    // All recognized alternatives have been handled, leaving raw elements.
    try {
        validateKnownIA5Element(a);
        validateKnownIA5Element(b);
    } catch (error) {
        if (error instanceof ASN1Error) {
            return false;
        }
        throw error;
    }
    return compareElements(a, b);
}

function otherNameEqual(a: External, b: External): boolean {
    if (!isValidOtherName(a) || !isValidOtherName(b)
        || !a.directReference.isEqualTo(b.directReference)) return false;
    const normalize = otherNameNormalizer(a.directReference.toString());
    if (!normalize) return compareElements(a.encoding, b.encoding);
    const left = normalize(a.encoding);
    return left !== undefined && left === normalize(b.encoding);
}

export default compareGeneralName;
