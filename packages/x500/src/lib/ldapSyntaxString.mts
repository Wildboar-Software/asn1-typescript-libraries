import type { ASN1Element } from "@wildboar/asn1";
import type {
    DescInfo,
    LDAPSyntaxDecoder,
    LDAPSyntaxDecoderOptions,
    LDAPSyntaxEncoder,
    LDAPSyntaxEncoderOptions,
} from "@wildboar/ldap";
import { Buffer } from "node:buffer";

const EMPTY_DESC: DescInfo = {};

/**
 * @summary Convert an ASN.1 value to its LDAP syntax string.
 * @description
 *
 * The LDAP syntax encoder returns octets. Text syntaxes are UTF-8.
 *
 * @param encoder The LDAP syntax encoder for this value.
 * @param value The ASN.1 encoding of the value.
 * @param options Optional schema lookups used by the encoder.
 * @returns The LDAP syntax string.
 * @function
 */
export
function ldapSyntaxValueToString (
    encoder: LDAPSyntaxEncoder,
    value: ASN1Element,
    options?: LDAPSyntaxEncoderOptions,
): string {
    return Buffer.from(encoder(EMPTY_DESC, value, options)).toString("utf8");
}

/**
 * @summary Decode an LDAP syntax string to an ASN.1 element.
 *
 * @param decoder The LDAP syntax decoder for this value.
 * @param value The LDAP syntax string.
 * @param options Optional schema lookups used by the decoder.
 * @returns The decoded ASN.1 element.
 * @function
 */
export
function ldapSyntaxStringToElement (
    decoder: LDAPSyntaxDecoder,
    value: string,
    options?: LDAPSyntaxDecoderOptions,
): ASN1Element {
    return decoder(EMPTY_DESC, value, options);
}
