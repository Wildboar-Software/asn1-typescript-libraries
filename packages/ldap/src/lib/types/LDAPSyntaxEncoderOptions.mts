import type { OBJECT_IDENTIFIER } from "@wildboar/asn1";
import type { DescInfo } from "./DescInfo.mjs";
import type { LDAPSyntaxEncoder } from "./LDAPSyntaxEncoder.mjs";

/** Schema lookups available to LDAP syntax encoders. */
export interface LDAPSyntaxEncoderOptions {
    nameOID?: (oid: OBJECT_IDENTIFIER) => string | undefined;
    nameNumber?: (typeName: string, num: number) => string | undefined;
    getAttributeEncoder?: (attrDesc: DescInfo) => LDAPSyntaxEncoder | undefined;
}
