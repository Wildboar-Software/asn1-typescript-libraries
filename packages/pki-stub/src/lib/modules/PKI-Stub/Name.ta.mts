import type { ASN1Element as _Element } from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    asDITDescending,
    type Name as UnbrandedName,
    _decode_Name as _decode_unbranded_Name,
    _encode_Name as _encode_unbranded_Name,
} from "@wildboar/dn";
import type { RDNSequence } from "./RDNSequence.ta.mjs";

/**
 * @summary Name
 * @description
 *
 * A directory name. Currently the only alternative is `rdnSequence`, an
 * {@link RDNSequence} in DIT-descending order. A name is unambiguous
 * (denotes one object) but need not be unique (the same object may have
 * alias names in addition to its distinguished name).
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * Name  ::=  CHOICE { -- only one possibility for now -- rdnSequence  RDNSequence }
 * ```
 */
export type Name = { rdnSequence: RDNSequence };

/**
 * @summary Decodes an ASN.1 element into a(n) Name
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {Name} The decoded data structure.
 */
export
function _decode_Name (el: _Element): Name {
    const name: UnbrandedName = _decode_unbranded_Name(el);
    return { rdnSequence: asDITDescending(name.rdnSequence) };
}

/**
 * @summary Encodes a(n) Name into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that creates ASN.1 elements; defaults to BER.
 * @returns {_Element} The Name, encoded as an ASN.1 Element.
 */
export
function _encode_Name (
    value: Name,
    elGetter: $.ASN1Encoder<any> = $.BER,
): _Element {
    return _encode_unbranded_Name(value, elGetter);
}
