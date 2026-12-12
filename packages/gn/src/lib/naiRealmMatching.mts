import {
    ASN1TagClass,
    ASN1UniversalType,
    type ASN1Element,
} from "@wildboar/asn1";
import { _decodeUTF8String } from "@wildboar/asn1/functional";

/** @internal */
export const NAI_REALM_OID: string = "1.3.6.1.5.5.7.8.8";

/** @internal Decode NAIRealm without normalizing or validating its text. */
export function naiRealmKey(value: ASN1Element): string | undefined {
    if (
        value.tagClass !== ASN1TagClass.universal
        || value.tagNumber !== ASN1UniversalType.utf8String
    ) {
        return undefined;
    }
    return _decodeUTF8String(value);
}
