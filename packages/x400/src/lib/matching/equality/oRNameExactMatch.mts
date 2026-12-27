import type { OBJECT_IDENTIFIER } from "@wildboar/asn1";
import { compareRDNSequence } from "@wildboar/dn";
import {
    createEqualityMatcher,
    MATCH_FLAG_CONSTANT_TIME,
    MATCH_FLAG_VALUE_NORMALIZED,
    type Matcher,
} from "@wildboar/x500";
import { type ORName, _decode_ORName } from "../../modules/MTSAbstractService/ORName.ta.mjs";
import {
    compareORAddressInfo,
    type ORAddressInfo,
    orAddressToInfo,
} from "./orAddressUtilities.mjs";
import { namingEqualityMatcher } from "../namingEqualityMatcher.mjs";
import {
    decodePreparedORNameAssertion,
    normalizePreparedORName,
    type PreparedORName,
} from "./oRNameMatch.mjs";

const DUMMY_OR_ADDRESS_INFO: ORAddressInfo = { countryName: "XX" };

function matchORNameExactFast (
    a: PreparedORName,
    v: ORName,
    getEqualityMatcher: ((attributeType: OBJECT_IDENTIFIER) => Matcher | undefined) | undefined,
    flags: number,
): boolean | undefined {
    // An empty rdnSequence is the Directory root and is present.
    // Only a missing directory-name component is absent.
    const directoryNameAsserted: boolean = a.directoryName !== undefined;
    const directoryNamePresent: boolean = v.directory_name !== undefined;
    if (directoryNameAsserted !== directoryNamePresent) {
        return false;
    }
    let namesMatch: boolean | undefined = true;
    if (directoryNameAsserted) {
        if (!v.directory_name || !a.directoryName) {
            return false;
        }
        namesMatch = compareRDNSequence(
            a.directoryName.rdnSequence,
            v.directory_name.rdnSequence,
            namingEqualityMatcher(getEqualityMatcher, flags),
        );
        if (namesMatch === false) {
            return false;
        }
    }
    const aHasAddr = a.addressInfo !== undefined;
    const vHasAddr = !v.isEmptyOrAddress();
    if (aHasAddr !== vHasAddr) {
        return false;
    }
    if (a.addressInfo === undefined) {
        return namesMatch;
    }
    if (!a.addressInfo) {
        return undefined;
    }
    const vInfo = orAddressToInfo(v, !(flags & MATCH_FLAG_VALUE_NORMALIZED));
    if (!vInfo) {
        return undefined;
    }
    const addressMatch = compareORAddressInfo(a.addressInfo, vInfo, "exact", flags);
    if (addressMatch === false) return false;
    return namesMatch === undefined || addressMatch === undefined ? undefined : true;
}

function matchORNameExactConstantTime (
    a: PreparedORName,
    v: ORName,
    getEqualityMatcher: ((attributeType: OBJECT_IDENTIFIER) => Matcher | undefined) | undefined,
    flags: number,
): boolean | undefined {
    const aHasDN = a.directoryName !== undefined;
    const vHasDN = v.directory_name !== undefined;
    const dnPresenceOk = aHasDN === vHasDN;
    let namesMatch: boolean | undefined = true;
    if (aHasDN && a.directoryName) {
        namesMatch = compareRDNSequence(
            a.directoryName.rdnSequence,
            v.directory_name?.rdnSequence ?? [],
            namingEqualityMatcher(getEqualityMatcher, flags),
        );
    }
    const aHasAddr = a.addressInfo !== undefined;
    const vHasAddr = !v.isEmptyOrAddress();
    const addrPresenceOk = aHasAddr === vHasAddr;
    let addrResult: boolean | undefined = true;
    if (aHasAddr) {
        if (!a.addressInfo) {
            addrResult = undefined;
        } else if (vHasAddr) {
            const vInfo = orAddressToInfo(v, !(flags & MATCH_FLAG_VALUE_NORMALIZED));
            addrResult = vInfo
                ? compareORAddressInfo(a.addressInfo, vInfo, "exact", flags)
                : undefined;
        } else {
            compareORAddressInfo(a.addressInfo, DUMMY_OR_ADDRESS_INFO, "exact", flags);
        }
    }
    if (!dnPresenceOk || !addrPresenceOk || namesMatch === false || addrResult === false) {
        return false;
    }
    return namesMatch === undefined || addrResult === undefined ? undefined : true;
}

export
const oRNameExactMatch: Matcher = createEqualityMatcher(
    decodePreparedORNameAssertion("oRNameExactMatch"),
    (
        assertion,
        value,
        getEqualityMatcher?: (attributeType: OBJECT_IDENTIFIER) => Matcher | undefined,
        flags: number = 0,
    ): boolean | undefined => {
        const v = _decode_ORName(value);
        if (v.isEmpty()) {
            return undefined;
        }
        return (flags & MATCH_FLAG_CONSTANT_TIME)
            ? matchORNameExactConstantTime(assertion, v, getEqualityMatcher, flags)
            : matchORNameExactFast(assertion, v, getEqualityMatcher, flags);
    },
    undefined,
    false,
    normalizePreparedORName,
);

export default oRNameExactMatch;
