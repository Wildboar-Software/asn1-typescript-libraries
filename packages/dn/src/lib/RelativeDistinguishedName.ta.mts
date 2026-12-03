/* eslint-disable */
import {
    ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    ASN1UniversalType as _UniversalType,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    AttributeTypeAndValue,
    _decode_AttributeTypeAndValue,
    _encode_AttributeTypeAndValue,
} from "./AttributeTypeAndValue.ta.mjs";
import {
    attributeTypeAndValueToKey,
    type StringifyAttributeTypeAndValue,
} from "./atav/tostr.mjs";
/**
 * @summary RelativeDistinguishedName
 * @description
 *
 * One RDN: a `SET SIZE (1..MAX)` of {@link AttributeTypeAndValue}. Order of
 * the attribute type-and-value pairs does not matter. A given attribute type
 * shall appear at most once. Each pair is a distinguished value of the named
 * entry (contexts on that value are not part of the RDN).
 *
 * Two RDNs match if, for every AVA in one, there is an AVA of the same type in
 * the other whose values match under that attribute type's equality matching
 * rule. Naming attributes use an assertion syntax identical to the attribute
 * syntax, and that equality rule is required to be commutative and transitive.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * RelativeDistinguishedName  ::=  SET SIZE (1..MAX) OF AttributeTypeAndValue
 * ```
 */
export type RelativeDistinguishedName = AttributeTypeAndValue[]; // SetOfType

export {
    compareRelativeDistinguishedName,
} from "./rdn/compare.mjs";

/**
 * @summary Convert a `RelativeDistinguishedName` to a comparison key
 * @description
 *
 * Produces a string such that two RDNs that would match (probably) produce
 * identical keys, so they can be compared byte-for-byte or used as map keys.
 * Each attribute type and value is converted as with
 * {@link AttributeTypeAndValue.toKey}. Since an RDN is a set, the keys are
 * sorted before being joined with `+`, so the order of the attribute type and
 * value pairs does not affect the result. The key is not meant to be
 * displayed.
 *
 * @param rdn The relative distinguished name
 * @param stringifyAtav Optional function that replaces conversion of each
 *  attribute type and value to a key. Return `undefined` to use the built-in
 *  key for that pair.
 * @returns A string of the form `numericoid=value+numericoid=value...`
 * @function
 */
export function relativeDistinguishedNameToKey(
    rdn: RelativeDistinguishedName,
    stringifyAtav?: StringifyAttributeTypeAndValue,
): string {
    return rdn
        .map((atav) => attributeTypeAndValueToKey(atav, stringifyAtav))
        .sort()
        .join("+");
}

/**
 * @summary Decodes an ASN.1 element into a(n) RelativeDistinguishedName
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {RelativeDistinguishedName} The decoded data structure.
 */
export const _decode_RelativeDistinguishedName: $.ASN1Decoder<RelativeDistinguishedName> = $._decodeSetOf<AttributeTypeAndValue>(
    () => _decode_AttributeTypeAndValue
);

/**
 * @summary Encodes a(n) RelativeDistinguishedName into an ASN.1 Element.
 * @description
 *
 * DER and CER sort the SET OF by the complete encoded components. BER
 * preserves their supplied order. Open values and extensions must already
 * conform to the requested encoding rules.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that creates ASN.1 elements; defaults to BER.
 * @returns {_Element} The RelativeDistinguishedName, encoded as an ASN.1 Element.
 */
export function _encode_RelativeDistinguishedName(
    value: RelativeDistinguishedName,
    elGetter: $.ASN1Encoder<any> = $.BER,
): _Element {
    const element = elGetter(value, elGetter);
    element.setOf = value.map((atav) => _encode_AttributeTypeAndValue(atav, elGetter));
    element.tagClass = _TagClass.universal;
    element.tagNumber = _UniversalType.set;
    return element;
}

/* eslint-enable */
