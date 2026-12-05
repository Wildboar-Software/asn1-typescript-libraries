import type { ASN1Element, OCTET_STRING } from "@wildboar/asn1";
import type { DescInfo } from "./DescInfo.mjs";
import type { LDAPSyntaxDecoderOptions } from "./LDAPSyntaxDecoderOptions.mjs";

/**
 * @summary A function that decodes an LDAP value according to a syntax.
 * @description
 * 
 * A function that decodes an LDAP value according to a syntax to an ASN.1
 * presentation value.
 * 
 * @param desc The attribute type or matching rule being decoded.
 * @param value The LDAP value, as octets or a UTF-8 string.
 * @param options Optional schema lookups.
 * @returns The decoded value.
 */
export
type LDAPSyntaxDecoder = (
    desc: DescInfo,
    value: OCTET_STRING | string,
    options?: LDAPSyntaxDecoderOptions,
) => ASN1Element;

export type { LDAPSyntaxDecoder as default };
