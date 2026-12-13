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
import { smtpUTF8MailboxMatchesRfc822 } from "./smtpUTF8MailboxMatching.mjs";
import {
    comparePermanentIdentifier,
    PERMANENT_IDENTIFIER_OID,
    type PermanentIdentifierComparisonOptions,
} from "./permanentIdentifierMatching.mjs";

/** Additional certificate context for GeneralName comparison. */
export type GeneralNameComparisonOptions = {
    permanentIdentifier?: PermanentIdentifierComparisonOptions | undefined;
    /**
     * Opt in to SmtpUTF8Mailbox/rfc822Name comparison. Use the corresponding
     * key option for cross-form keys; this does not implement name constraints.
     */
    matchSmtpUTF8MailboxToRfc822Name?: boolean | undefined;
};

/**
 * @summary Compare two `GeneralName`s, one to one
 * @description
 *
 * Different CHOICE alternatives do not match, except when the optional
 * SmtpUTF8Mailbox/rfc822Name comparison is enabled.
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
 * approximation, not full XMPP address preparation. SRVName values use
 * ASCII case-insensitive exact matching; service-only and domain-only
 * constraint forms are also accepted. This is equality, not name-constraint
 * membership or certificate-profile validation. PermanentIdentifier follows
 * RFC 4043, using certificate context when either field is absent.
 * Missing or ambiguous context and differing assigner-presence cases yield false.
 * When one identifier is explicit and the other comes from a subject serial,
 * the values compare exactly; RFC 4043 does not specify this mixed case.
 * Issuer names use `compareName` and its matcher or heuristic fallback. Matching
 * issuer DNs alone does not establish that two issuers are the same CA.
 * NAIRealm values compare as decoded text, treating `*` literally. Callers
 * must validate UTF-8 and realm syntax separately.
 * Two valid UTF-8 SmtpUTF8Mailbox values compare octet for octet; malformed
 * UTF-8 can be replaced by the decoder. The optional cross-form
 * comparison uses guarded runtime IDNA conversion for DNS domains; it applies
 * mappings and is not a complete IDNA2008 validator. Address literals are
 * unsupported. It does not perform certificate-profile validation or
 * evaluate name constraints. Cross-form matches are not reflected by
 * `generalNameToKey` unless its corresponding option is enabled. Even then,
 * keys can merge distinct same-form mailbox values with equivalent domains.
 * AcpNodeName compares address, routing subdomain and domain case-insensitively,
 * and extensions exactly. This is not an ACP domain-membership check.
 * BundleEID uses approximate URI normalization and recognizes equivalent
 * `ipn` forms; this is not node-ID validation or certificate authentication.
 * UPN compares as decoded strings exactly.
 * HardwareModuleName, SIM and MACAddress compare their constituent values.
 * SIM equality does not verify a protected identity; MACAddress equality does
 * not implement name constraints.
 * X.402 mta-name comparison normalizes its domain and compares the MTA name
 * exactly; this is a partial policy, not a complete standardized matching rule.
 * Other otherName types continue to use opaque ASN.1 element comparison.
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
 * An XmppAddr with an incomplete structure, an unsafe or unconvertible domain
 * or an unpreparable localpart or resourcepart does not match. Callers must
 * validate UTF-8 separately; the decoder may replace malformed input.
 * An SRVName with malformed IA5 encoding or invalid name syntax does not match.
 *
 * @param a One general name
 * @param b The other general name
 * @param getMatcherOrOptions Optional directory-attribute matcher lookup, or comparison options
 * @param options Comparison options when a matcher lookup or `undefined` is supplied third
 * @returns `true` if the names match
 * @throws {ASN1Error} If an underlying ASN.1 decoder fails.
 * @function
 */
export function compareGeneralName(
    a: GeneralName,
    b: GeneralName,
    getMatcherOrOptions?: GetDistinguishedValueMatcher | GeneralNameComparisonOptions,
    options?: GeneralNameComparisonOptions,
): boolean {
    const getMatcher = typeof getMatcherOrOptions === "function" ? getMatcherOrOptions : undefined;
    const comparisonOptions = typeof getMatcherOrOptions === "function"
        ? options : getMatcherOrOptions ?? options;
    if (comparisonOptions?.matchSmtpUTF8MailboxToRfc822Name) {
        if ("otherName" in a && "rfc822Name" in b) {
            return smtpUTF8MailboxMatchesRfc822(a.otherName, b.rfc822Name);
        }
        if ("rfc822Name" in a && "otherName" in b) {
            return smtpUTF8MailboxMatchesRfc822(b.otherName, a.rfc822Name);
        }
    }
    if ("otherName" in a) {
        return ("otherName" in b) && otherNameEqual(
            a.otherName, b.otherName, getMatcher, comparisonOptions,
        );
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
        return orAddressesMatch(a.x400Address, b.x400Address) === true
            && orAddressesMatch(b.x400Address, a.x400Address) === true;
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

function otherNameEqual(
    a: External,
    b: External,
    getMatcher?: GetDistinguishedValueMatcher,
    options?: GeneralNameComparisonOptions,
): boolean {
    if (!isValidOtherName(a) || !isValidOtherName(b)
        || !a.directReference.isEqualTo(b.directReference)) return false;
    const typeId = a.directReference.toString();
    if (typeId === PERMANENT_IDENTIFIER_OID) {
        return comparePermanentIdentifier(a.encoding, b.encoding, options?.permanentIdentifier, getMatcher);
    }
    const normalize = otherNameNormalizer(typeId);
    if (!normalize) return compareElements(a.encoding, b.encoding);
    const left = normalize(a.encoding);
    return left !== undefined && left === normalize(b.encoding);
}

export default compareGeneralName;
