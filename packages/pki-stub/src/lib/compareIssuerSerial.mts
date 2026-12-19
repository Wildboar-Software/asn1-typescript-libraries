import { compareBitStrings } from "@wildboar/asn1";
import type { GetDistinguishedValueMatcher } from "@wildboar/dn";
import type {
    IssuerSerial,
} from "./modules/PKI-Stub/IssuerSerial.ta.mjs";
import { compareGeneralNames } from "@wildboar/gn";
import { Buffer } from "node:buffer";

/**
 * @summary Compare two `IssuerSerial` values
 * @description
 *
 * Rec. ITU-T X.509 (10/2019), clause 19.3.2 requires `baseCertificateID`
 * to be equal to the stored `IssuerSerial`. That is identical `serial`
 * octets, identical optional `issuerUID` bits, and unordered multiset
 * equality of `issuer` `GeneralNames`. A proper subset of issuer names
 * is not a match. Subset-style matching in that clause applies to
 * assertion `holderName` / `issuer`, not to `IssuerSerial`.
 *
 * @param a One value
 * @param b The other
 * @param getEqualityMatcher A function that takes an attribute type and
 *  returns a function that can equality-match two values of that type
 * @returns {boolean} `true` if they match; `false` otherwise
 * @function
 */
export
function compareIssuerSerial (
    a: IssuerSerial,
    b: IssuerSerial,
    getEqualityMatcher?: GetDistinguishedValueMatcher,
): boolean {
    if (Boolean(a.issuerUID) !== Boolean(b.issuerUID)) {
        return false;
    }
    if (a.issuerUID && b.issuerUID && !compareBitStrings(a.issuerUID, b.issuerUID)) {
        return false;
    }
    if (Buffer.compare(a.serial, b.serial)) {
        return false;
    }
    return compareGeneralNames(a.issuer, b.issuer, getEqualityMatcher);
}

export default compareIssuerSerial;
