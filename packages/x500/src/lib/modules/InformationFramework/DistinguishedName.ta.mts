import type { ASN1Element as _Element } from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type RDNSequence,
    _decode_RDNSequence,
    _encode_RDNSequence,
} from "./RDNSequence.ta.mjs";

/**
 * @summary DistinguishedName
 * @description
 *
 * The unique name of an entry: an {@link RDNSequence} from the DIT root
 * toward the leaf (opposite of LDAP string order). Empty sequence is
 * the root. Compare with `distinguishedNameMatch`, not string equality.
 * An alias has a DN, but that DN does not name the object.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * DistinguishedName ::= RDNSequence
 * ```
 */
export type DistinguishedName = RDNSequence;

/**
 * @summary Decodes an ASN.1 element into a(n) DistinguishedName
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {DistinguishedName} The decoded data structure.
 */
export
function _decode_DistinguishedName (el: _Element): DistinguishedName {
    return _decode_RDNSequence(el);
}

/**
 * @summary Encodes a(n) DistinguishedName into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The DistinguishedName, encoded as an ASN.1 Element.
 */
export
function _encode_DistinguishedName (
    value: DistinguishedName,
    elGetter: $.ASN1Encoder<any> = $.BER,
): _Element {
    return _encode_RDNSequence(value, elGetter);
}
