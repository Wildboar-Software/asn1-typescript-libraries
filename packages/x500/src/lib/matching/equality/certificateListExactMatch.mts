import { readDecoded } from "../readValue.mjs";
import { ASN1Element } from "@wildboar/asn1";
import { readDERForMatch } from "../readDERForMatch.mjs";
import type { AttributeType } from "../../modules/InformationFramework/index.mjs";
import { valueEqualityMatcher } from "../valueEqualityMatcher.mjs";
import {
    createEqualityMatcher,
    MATCH_FLAG_APPROXIMATE,
    MATCH_FLAG_DEBUG,
    type Matcher,
    type TypedEquationFunction,
} from "../../types/matching.mjs";
import { compareName } from "@wildboar/dn";
import {
    CertificateListExactAssertion,
    _decode_CertificateListExactAssertion,
} from "../../modules/CertificateExtensions/CertificateListExactAssertion.ta.mjs";
import {
    type CertificateList,
    _decode_CertificateList,
} from "../../modules/AuthenticationFramework/CertificateList.ta.mjs";
import type {
    Extension,
} from "../../modules/AuthenticationFramework/Extension.ta.mjs";
import {
    id_ce_issuingDistributionPoint,
} from "../../modules/CertificateExtensions/id-ce-issuingDistributionPoint.va.mjs";
import {
    IssuingDistPointSyntax,
    _decode_IssuingDistPointSyntax,
} from "../../modules/CertificateExtensions/IssuingDistPointSyntax.ta.mjs";
import { generalNameToKey } from "@wildboar/gn";
import { compareRelativeDistinguishedName } from "@wildboar/dn";
import compareElements from "../../comparators/compareElements.mjs";
import { getDateFromTime } from "@wildboar/pki-stub";

/**
 * Rec. ITU-T X.509 (10/2019), clause 13.3.5
 * `certificateListExactMatch`.
 *
 * Uniquely selects a single CRL (`CertificateList`). TRUE iff
 * issuer `Name` and `thisUpdate` match. If `distributionPoint` is
 * presented, the CRL must have an issuing distribution point
 * extension whose name equals the assertion in at least one name
 * form.
 */
/**
 * `certificateListExactMatch` on a decoded assertion and CRL.
 *
 * @param a Presented exact assertion.
 * @param value Stored certificate list, or that list already decoded.
 * @param getMatcher Equality rule lookup for naming attributes.
 * @returns `true` when issuer, thisUpdate, and distribution point match.
 */
export
function certificateListExactMatchTyped (
    a: CertificateListExactAssertion,
    value: CertificateList | ASN1Element,
    getMatcher?: (attributeType: AttributeType) => Matcher | undefined,
    flags: number = 0,
): boolean | undefined {
    const v = readDecoded(value, _decode_CertificateList);
    const getEqualityMatcher = valueEqualityMatcher(getMatcher, flags, true);
    const issuerMatch = compareName(v.toBeSigned.issuer, a.issuer, getEqualityMatcher);
    if (issuerMatch === false) return false;
    let unknown = issuerMatch === undefined;
    const time = getDateFromTime(a.thisUpdate);
    const storedThisUpdate = getDateFromTime(v.toBeSigned.thisUpdate);
    if (flags & MATCH_FLAG_APPROXIMATE) {
        if (Math.abs(Math.floor(time.getTime() / 1000) - Math.floor(storedThisUpdate.getTime() / 1000)) > 1) {
            return false;
        }
    } else if (time.valueOf() !== storedThisUpdate.valueOf()) {
        return false;
    }
    if (a.distributionPoint) {
        const ext: Extension | undefined = v.toBeSigned.crlExtensions
            ?.find((ext: Extension): boolean => (ext.extnId.isEqualTo(id_ce_issuingDistributionPoint)));
        if (!ext) {
            return false;
        }
        const el = readDERForMatch(ext.extnValue, !getMatcher);
        const ips: IssuingDistPointSyntax = _decode_IssuingDistPointSyntax(el);
        const stored = ips.distributionPoint;
        if (!stored) {
            return false;
        }
        if ("fullName" in stored) {
            if (!("fullName" in a.distributionPoint)) {
                return false;
            }
            // X.509 13.3.5 requires equality in at least one name form, not
            // equality of the entire GeneralNames collection. As with other
            // unordered name comparisons, use built-in canonical keys rather
            // than custom matchers; intersection takes expected O(n + m) work.
            const storedNames = new Set(stored.fullName.map((name) => generalNameToKey(name)));
            if (!a.distributionPoint.fullName.some((name) => storedNames.has(generalNameToKey(name)))) {
                return false;
            }
        } else if ("nameRelativeToCRLIssuer" in stored) {
            if (!("nameRelativeToCRLIssuer" in a.distributionPoint)) {
                return false;
            }
            const distributionPointMatch = compareRelativeDistinguishedName(
                stored.nameRelativeToCRLIssuer,
                a.distributionPoint.nameRelativeToCRLIssuer,
                getEqualityMatcher,
            );
            if (distributionPointMatch === false) return false;
            if (distributionPointMatch === undefined) unknown = true;
        } else {
            if (flags & MATCH_FLAG_DEBUG) {
                console.error(
                    "@wildboar/x500: debug: certificateListExactMatch: unrecognized DistributionPointName alternative",
                );
            }
            if (!("tagClass" in a.distributionPoint)) {
                return false;
            }
            if (!compareElements(stored, a.distributionPoint)) {
                return false;
            }
        }
    }
    return unknown ? undefined : true;
}

certificateListExactMatchTyped satisfies TypedEquationFunction<CertificateListExactAssertion>;

/**
 * `certificateListExactMatch` as a `Matcher`.
 */
export
const certificateListExactMatch: Matcher = createEqualityMatcher(
    _decode_CertificateListExactAssertion,
    certificateListExactMatchTyped,
    undefined,
    true,
);

export default certificateListExactMatch;
