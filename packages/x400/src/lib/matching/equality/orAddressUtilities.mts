import {
    ASN1ConstructionError,
    ASN1TagClass,
    ASN1UniversalType,
    type ASN1Element,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    _decode_UniversalOrBMPString,
    compareORAddressInfoFast,
    normalizeMSString,
    orAddressToInfo,
    teletexBytesToString,
    type ORAddress,
    type ORAddressCompareMode,
    type ORAddressInfo,
} from "@wildboar/or-address";
import {
    MATCH_FLAG_ASSERTION_NORMALIZED,
    MATCH_FLAG_CONSTANT_TIME,
    MATCH_FLAG_VALUE_NORMALIZED,
} from "@wildboar/x500";
import type { MSString } from "../../modules/MSMatchingRules/MSString.ta.mjs";
import { compareORAddressInfoConstantTime } from "./orAddressConstantTime.mjs";

// Preserve the X.400 utility exports while sharing their implementation.
export {
    normalizeCountryChoice,
    normalizeCountryString,
    normalizeMSString,
    normalizeNumericOnly,
    normalizeNumericOrPrintable,
    normalizeORAddressInfo,
    orAddressToInfo,
    teletexBytesToString,
    univOrBmpToString,
} from "@wildboar/or-address";
export type { ORAddressCompareMode, ORAddressInfo } from "@wildboar/or-address";
export { matchMSSubstring } from "./orAddressConstantTime.mjs";

export function prepareMSStringValue(
    raw: string,
    caseFold: boolean = true,
    flags: number = 0,
): string {
    return (flags & MATCH_FLAG_VALUE_NORMALIZED) ? raw : normalizeMSString(raw, caseFold);
}

export function compareORAddressInfo(
    aInfo: ORAddressInfo,
    bInfo: ORAddressInfo,
    mode: ORAddressCompareMode,
    flags: number = 0,
): boolean {
    return (flags & MATCH_FLAG_CONSTANT_TIME)
        ? compareORAddressInfoConstantTime(aInfo, bInfo, mode, flags)
        : compareORAddressInfoFast(aInfo, bInfo, mode);
}

export function orAddressesMatch(a: ORAddress, b: ORAddress, flags: number = 0): boolean | undefined {
    if (a.isEmptyOrAddress() || b.isEmptyOrAddress()) return undefined;
    const aInfo = orAddressToInfo(a, !(flags & MATCH_FLAG_ASSERTION_NORMALIZED));
    const bInfo = orAddressToInfo(b, !(flags & MATCH_FLAG_VALUE_NORMALIZED));
    if (!aInfo || !bInfo) return undefined;
    return compareORAddressInfo(aInfo, bInfo, "exact", flags);
}

export function msStringToString(ms: MSString): string {
    if ("printable" in ms) {
        return ms.printable;
    } else if ("teletex" in ms) {
        return teletexBytesToString(ms.teletex);
    } else if ("general" in ms) {
        return ms.general;
    } else if ("universal" in ms) {
        return ms.universal;
    } else if ("bmp" in ms) {
        return ms.bmp;
    } else {
        return "?";
    }
}

/**
 * Decode an ASN.1 MSString or another string syntax accepted by the X.400
 * message-store string matching rules.
 */
export function decodeMSStringElement(el: ASN1Element): string {
    if (el.tagClass !== ASN1TagClass.universal) {
        throw new ASN1ConstructionError(
            `Expected UNIVERSAL string or UniversalOrBMPString SET, got tag class ${el.tagClass}`,
            el,
        );
    }
    switch (el.tagNumber) {
        case ASN1UniversalType.printableString:
            return $._decodePrintableString(el);
        case ASN1UniversalType.teletexString:
            return teletexBytesToString($._decodeTeletexString(el));
        case ASN1UniversalType.generalString:
            return $._decodeGeneralString(el);
        case ASN1UniversalType.universalString:
            return $._decodeUniversalString(el);
        case ASN1UniversalType.bmpString:
            return $._decodeBMPString(el);
        case ASN1UniversalType.set:
            return _decode_UniversalOrBMPString(el).toString();
        case ASN1UniversalType.numericString:
            return $._decodeNumericString(el);
        case ASN1UniversalType.ia5String:
            return $._decodeIA5String(el);
        case ASN1UniversalType.utf8String:
            return $._decodeUTF8String(el);
        default:
            throw new ASN1ConstructionError(
                `Unsupported MSString element tag [UNIVERSAL ${el.tagNumber}]`,
                el,
            );
    }
}
