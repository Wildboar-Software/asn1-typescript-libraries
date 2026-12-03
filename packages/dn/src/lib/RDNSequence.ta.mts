/* eslint-disable */
import { ASN1Element as _Element, ASN1TagClass as _TagClass, ASN1UniversalType as _UniversalType } from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type RelativeDistinguishedName,
    _decode_RelativeDistinguishedName,
    _encode_RelativeDistinguishedName,
    relativeDistinguishedNameToKey,
} from "./RelativeDistinguishedName.ta.mjs";
import type { StringifyAttributeTypeAndValue } from "./atav/tostr.mjs";
/**
 * @summary RDNSequence
 * @description
 *
 * In X.500, an `RDNSequence` descends from the root of the DIT. It need not be
 * a complete `DistinguishedName`; it may also be a relative name.
 *
 * This TypeScript array type does not enforce an order. The parsing, printing,
 * and ASN.1 encoding functions preserve the order supplied by the caller.
 * For example, parsing an LDAP string yields the RDNs in LDAP's leaf-first
 * order; it does not automatically convert them to X.500's root-first order.
 * Use {@link toDITDescending} or {@link toDITAscending} when an explicit
 * conversion is needed. The caller is responsible for choosing the order
 * appropriate to the context.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * RDNSequence  ::=  SEQUENCE OF RelativeDistinguishedName
 * ```
 */
export type RDNSequence = RelativeDistinguishedName[]; // SequenceOfType

export {
    compareLdapRDNSequence,
    compareRDNSequence,
    compareRDNSequenceReverse,
    compareX500RDNSequence,
} from "./rdnseq/compare.mjs";

/**
 * @summary Convert an `RDNSequence` to a comparison key
 * @description
 *
 * Produces a string such that two RDN sequences that would match (probably)
 * produce identical keys, so they can be compared byte-for-byte or used as map
 * keys. Each RDN is converted with {@link relativeDistinguishedNameToKey},
 * which escapes the distinguished values as in IETF RFC 4514, and the results
 * are joined with `,`.
 *
 * RDNs stay in the order supplied, regardless of their DIT order. When the
 * input is root-first, the key of a non-root superior entry followed by `,`
 * is a prefix of the keys of its subordinates. The key is not meant to be
 * displayed.
 *
 * @param rdns The RDN sequence
 * @param stringifyAtav Optional function that replaces conversion of each
 *  attribute type and value to a key. Return `undefined` to use the built-in
 *  key for that pair.
 * @returns A string of the form `rdnkey,rdnkey...`
 * @function
 */
export function rdnSequenceToKey(
    rdns: RDNSequence,
    stringifyAtav?: StringifyAttributeTypeAndValue,
): string {
    return rdns
        .map((rdn) => relativeDistinguishedNameToKey(rdn, stringifyAtav))
        .join(",");
}

/**
 * @summary Decodes an ASN.1 element into a(n) RDNSequence
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {RDNSequence} The decoded data structure, in the encoded order.
 */
export const _decode_RDNSequence: $.ASN1Decoder<RDNSequence> = $._decodeSequenceOf<RelativeDistinguishedName>(
    () => _decode_RelativeDistinguishedName
);

/**
 * @summary Encodes a(n) RDNSequence into an ASN.1 Element.
 * @description
 *
 * The requested element getter is passed to each RDN. DER and CER sort the
 * attributes within each RDN, but never reorder the RDNs themselves. Open
 * attribute values and extensions must already conform to the requested rules.
 * @function
 * @param value The sequence to encode. Its RDNs are encoded in the order
 *  supplied; the caller must supply X.500 order when encoding an X.500 name.
 * @param elGetter A function that creates ASN.1 elements; defaults to BER.
 * @returns {_Element} The RDNSequence, encoded as an ASN.1 Element.
 */
export function _encode_RDNSequence(
    value: RDNSequence,
    elGetter: $.ASN1Encoder<any> = $.BER,
): _Element {
    const element = elGetter(value, elGetter);
    element.sequence = value.map((rdn) => _encode_RelativeDistinguishedName(rdn, elGetter));
    element.tagClass = _TagClass.universal;
    element.tagNumber = _UniversalType.sequence;
    return element;
}

/* eslint-enable */
