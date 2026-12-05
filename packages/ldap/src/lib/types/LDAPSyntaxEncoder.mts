import type { ASN1Element, OCTET_STRING } from "@wildboar/asn1";
import type { DescInfo } from "./DescInfo.mjs";
import type { LDAPSyntaxEncoderOptions } from "./LDAPSyntaxEncoderOptions.mjs";

/**
 * @summary A function that encodes an LDAP value according to a syntax.
 * @description
 * 
 * A function that encodes an ASN.1 presentation value according to a syntax
 * to an LDAP value.
 * 
 * @param desc The attribute type or matching rule being encoded.
 * @param value The value to encode.
 * @param options Optional schema lookups.
 */
export
type LDAPSyntaxEncoder = (
    desc: DescInfo,
    value: ASN1Element,
    options?: LDAPSyntaxEncoderOptions,
) => OCTET_STRING;

export type { LDAPSyntaxEncoder as default };
