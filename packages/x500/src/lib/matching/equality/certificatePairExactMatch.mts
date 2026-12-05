import type { ASN1Element } from "@wildboar/asn1";
import type { AttributeType } from "../../modules/InformationFramework/index.mjs";
import { valueEqualityMatcher } from "../valueEqualityMatcher.mjs";
import { compareName, type GetDistinguishedValueMatcher } from "@wildboar/dn";
import { bytesEqual, ctBytesEqual } from "../constantTime.mjs";
import {
    createEqualityMatcher,
    MATCH_FLAG_CONSTANT_TIME,
    MATCH_FLAG_DEBUG,
    type Matcher,
    type TypedEquationFunction,
} from "../../types/matching.mjs";
import { readDecoded } from "../readValue.mjs";
import {
    CertificatePairExactAssertion,
    _decode_CertificatePairExactAssertion,
} from "../../modules/CertificateExtensions/CertificatePairExactAssertion.ta.mjs";
import {
    CertificatePair,
    _decode_CertificatePair,
} from "../../modules/AuthenticationFramework/CertificatePair.ta.mjs";

type GetValueMatcher = GetDistinguishedValueMatcher | undefined;

function matchCertificatePairFast (
    a: CertificatePairExactAssertion,
    v: CertificatePair,
    getEqualityMatcher: GetValueMatcher,
): boolean | undefined {
    const issuedTo = a.issuedToThisCAAssertion;
    const issuedBy = a.issuedByThisCAAssertion;
    let unknown = false;
    if (issuedTo) {
        const cert = v.issuedToThisCA;
        if (!cert) {
            return false;
        }
        if (!bytesEqual(issuedTo.serialNumber, cert.toBeSigned.serialNumber, false)) {
            return false;
        }
        const issuer = compareName(cert.toBeSigned.issuer, issuedTo.issuer, getEqualityMatcher);
        if (issuer === false) return false;
        if (issuer === undefined) unknown = true;
    }
    if (issuedBy) {
        const cert = v.issuedByThisCA;
        if (!cert) {
            return false;
        }
        if (!bytesEqual(issuedBy.serialNumber, cert.toBeSigned.serialNumber, false)) {
            return false;
        }
        const issuer = compareName(cert.toBeSigned.issuer, issuedBy.issuer, getEqualityMatcher);
        if (issuer === false) return false;
        if (issuer === undefined) unknown = true;
    }
    return unknown ? undefined : true;
}

function matchCertificatePairConstantTime (
    a: CertificatePairExactAssertion,
    v: CertificatePair,
    getEqualityMatcher: GetValueMatcher,
): boolean | undefined {
    const issuedTo = a.issuedToThisCAAssertion;
    const issuedBy = a.issuedByThisCAAssertion;
    let matched = true;
    let unknown = false;
    if (issuedTo) {
        const cert = v.issuedToThisCA;
        if (!cert) {
            matched = false;
        } else {
            const serialOk = ctBytesEqual(issuedTo.serialNumber, cert.toBeSigned.serialNumber);
            const issuerOk = compareName(cert.toBeSigned.issuer, issuedTo.issuer, getEqualityMatcher);
            if (!serialOk || issuerOk === false) {
                matched = false;
            }
            if (issuerOk === undefined) unknown = true;
        }
    }
    if (issuedBy) {
        const cert = v.issuedByThisCA;
        if (!cert) {
            matched = false;
        } else {
            const serialOk = ctBytesEqual(issuedBy.serialNumber, cert.toBeSigned.serialNumber);
            const issuerOk = compareName(cert.toBeSigned.issuer, issuedBy.issuer, getEqualityMatcher);
            if (!serialOk || issuerOk === false) {
                matched = false;
            }
            if (issuerOk === undefined) unknown = true;
        }
    }
    return !matched ? false : unknown ? undefined : true;
}

/**
 * Rec. ITU-T X.509 (10/2019), clause 13.3.3
 * `certificatePairExactMatch`.
 *
 * Uniquely selects a single `CertificatePair`. Present
 * `issuedToThisCAAssertion` / `issuedByThisCAAssertion` components
 * must match the corresponding certificates as for
 * `certificateExactMatch`. At least one of those components must
 * be present. A stored pair with neither `issuedToThisCA` nor
 * `issuedByThisCA` does not match. `MATCH_FLAG_DEBUG` logs either
 * empty case.
 */
/**
 * `certificatePairExactMatch` on decoded values.
 *
 * @param a Presented exact assertion.
 * @param value Stored certificate pair, or that pair already decoded.
 * @param getMatcher Equality rule lookup for naming attributes.
 * @param flags `MATCH_FLAG_DEBUG` and `MATCH_FLAG_CONSTANT_TIME`.
 * @returns `true` when every present component matches.
 */
export
function certificatePairExactMatchTyped (
    a: CertificatePairExactAssertion,
    value: CertificatePair | ASN1Element,
    getMatcher?: (attributeType: AttributeType) => Matcher | undefined,
    flags: number = 0,
): boolean | undefined {
    const v = readDecoded(value, _decode_CertificatePair);
    const getEqualityMatcher = valueEqualityMatcher(getMatcher, flags, true);
    const assertionEmpty = !a.issuedToThisCAAssertion && !a.issuedByThisCAAssertion;
    const valueEmpty = v.isEmpty();
    if (flags & MATCH_FLAG_DEBUG) {
        if (assertionEmpty) {
            console.error(
                "@wildboar/x500: debug: certificatePairExactMatch: assertion has neither issuedToThisCAAssertion nor issuedByThisCAAssertion",
            );
        }
        if (valueEmpty) {
            console.error(
                "@wildboar/x500: debug: certificatePairExactMatch: value has neither issuedToThisCA nor issuedByThisCA",
            );
        }
    }
    if (assertionEmpty || valueEmpty) {
        return false;
    }
    if (flags & MATCH_FLAG_CONSTANT_TIME) {
        return matchCertificatePairConstantTime(a, v, getEqualityMatcher);
    }
    return matchCertificatePairFast(a, v, getEqualityMatcher);
}

certificatePairExactMatchTyped satisfies TypedEquationFunction<CertificatePairExactAssertion>;

/**
 * `certificatePairExactMatch` as a `Matcher`.
 */
export
const certificatePairExactMatch: Matcher = createEqualityMatcher(
    _decode_CertificatePairExactAssertion,
    certificatePairExactMatchTyped,
    undefined,
    true,
);

export default certificatePairExactMatch;
