import type { OBJECT_IDENTIFIER } from "@wildboar/asn1";
import type { Matcher } from "../types/matching.mjs";
import { valueEqualityMatcher } from "../matching/valueEqualityMatcher.mjs";
import type { GeneralName } from "../modules/CertificateExtensions/index.mjs";
import { GeneralSubtree } from "../modules/CertificateExtensions/GeneralSubtree.ta.mjs";
import {
    type Target,
} from "../modules/AttributeCertificateDefinitions/index.mjs";
import { compareGeneralName } from "@wildboar/gn";
import { compareIssuerSerial } from "@wildboar/pki-stub";
import { gnWithinGeneralSubtree } from "../utils/gnWithinGeneralSubtree.mjs";

/**
 * @summary Compare two `Target` values
 * @param a One value
 * @param b The other
 * @param getEqualityMatcher A function that takes an attribute type and
 *  returns a function that can equality-match two values of that type
 * @returns `true` if they match, `false` if they do not, or `undefined` if a
 *  required subtree comparison is indeterminate
 * @function
 */
export function compareTarget(
    a: Target,
    b: Target,
    getEqualityMatcher?: (attributeType: OBJECT_IDENTIFIER) => Matcher | undefined,
): boolean | undefined {
    if (("targetCert" in a) && ("targetCert" in b)) {
        const namingMatcher = valueEqualityMatcher(getEqualityMatcher);
        // Names can refer to several certificates, and digests can use different
        // algorithms. The issuer-serial identifier determines certificate identity.
        return compareIssuerSerial(
            a.targetCert.targetCertificate,
            b.targetCert.targetCertificate,
            namingMatcher,
        );
    }
    const aname: GeneralName | false | undefined =
        (("targetName" in a) && a.targetName)
        || (("targetCert" in a) && a.targetCert.targetName);
    const bname: GeneralName | false | undefined =
        (("targetName" in b) && b.targetName)
        || (("targetCert" in b) && b.targetCert.targetName);
    // For our purposes, we match targetName and targetGroup the same.
    if (aname && bname) {
        return compareGeneralName(aname, bname, valueEqualityMatcher(getEqualityMatcher));
    } else if (("targetGroup" in a) && ("targetGroup" in b)) {
        return compareGeneralName(a.targetGroup, b.targetGroup, valueEqualityMatcher(getEqualityMatcher));
    } else if (("targetGroup" in a) && ("targetName" in b)) {
        // If one is a group and one is a name, we do a simple prefix check.
        const group = new GeneralSubtree(a.targetGroup);
        const name = b.targetName;
        return gnWithinGeneralSubtree(name, group, getEqualityMatcher);
    } else if (("targetName" in a) && ("targetGroup" in b)) {
        // If one is a group and one is a name, we do a simple prefix check.
        const group = new GeneralSubtree(b.targetGroup);
        const name = a.targetName;
        return gnWithinGeneralSubtree(name, group, getEqualityMatcher);
    } else {
        // Any other combination is unrecognized.
        return false;
    }
}
