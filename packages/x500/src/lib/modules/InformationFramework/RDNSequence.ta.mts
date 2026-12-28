import type { ASN1Element as _Element } from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    asDITDescending,
    type RDNSequenceDescending,
    _decode_RDNSequence as _decode_unbranded_RDNSequence,
    _encode_RDNSequence as _encode_unbranded_RDNSequence,
} from "@wildboar/dn";

/**
 * @summary RDNSequence
 * @description
 *
 * An X.500 `RDNSequence` in DIT-descending order: the first RDN is
 * immediately subordinate to the root, and the last RDN is that of
 * the entry named. This is {@link RDNSequenceDescending} from
 * `@wildboar/dn`. Brand a sequence that is already in that order with
 * `asDITDescending`. The empty sequence is the root.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * RDNSequence  ::=  SEQUENCE OF RelativeDistinguishedName
 * ```
 */
export type RDNSequence = RDNSequenceDescending;

/**
 * @summary Decodes an ASN.1 element into a(n) RDNSequence
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {RDNSequence} The decoded data structure, in DIT-descending order.
 */
export
function _decode_RDNSequence (el: _Element): RDNSequence {
    return asDITDescending(_decode_unbranded_RDNSequence(el));
}

/**
 * @summary Encodes a(n) RDNSequence into an ASN.1 Element.
 * @function
 * @param value The sequence to encode, in DIT-descending order.
 * @param elGetter A function that creates ASN.1 elements; defaults to BER.
 * @returns {_Element} The RDNSequence, encoded as an ASN.1 Element.
 */
export
function _encode_RDNSequence (
    value: RDNSequence,
    elGetter: $.ASN1Encoder<any> = $.BER,
): _Element {
    return _encode_unbranded_RDNSequence(value, elGetter);
}
