/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    UniversalOrBMPString,
    _decode_UniversalOrBMPString,
    _encode_UniversalOrBMPString,
} from "../PkiPmiExternalDataTypes/UniversalOrBMPString.ta.mjs";
import { escape_oraddress_attribute_value } from "../../utils.mjs";
import { validateUniversalString } from "../../universalString.mjs";
import { type DomainDefinedAttributeJSON } from "../../types.mjs";
import { ub_domain_defined_attribute_type_length } from "./ub-domain-defined-attribute-type-length.va.mjs";
import { ub_domain_defined_attribute_value_length } from "./ub-domain-defined-attribute-value-length.va.mjs";
import { universalDomainDefinedAttributeFromString } from "../../parse.mjs";

/**
 * @summary UniversalDomainDefinedAttribute
 * @description
 *
 * Defined in ITU-T X.402 (1999) (§18).
 * The ASN.1 decoder validates field lengths in Unicode scalar values; the constructor
 * does not validate them.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * UniversalDomainDefinedAttribute ::= SEQUENCE {
 *   type   UniversalOrBMPString{ub-domain-defined-attribute-type-length},
 *   value  UniversalOrBMPString{ub-domain-defined-attribute-value-length} }
 * ```
 *
 */
export class UniversalDomainDefinedAttribute {
    /**
     * @summary `type_`.
     * @public
     * @readonly
     */
    public readonly type_: UniversalOrBMPString;
    /**
     * @summary `value`.
     * @public
     * @readonly
     */
    public readonly value: UniversalOrBMPString;

    constructor(
        type_: UniversalOrBMPString,
        value: UniversalOrBMPString
    ) {
        this.type_ = type_;
        this.value = value;
    }

    /**
     * @summary Restructures an object into a UniversalDomainDefinedAttribute
     * @description
     *
     * This takes an `object` and converts it to a `UniversalDomainDefinedAttribute`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `UniversalDomainDefinedAttribute`.
     * @returns {UniversalDomainDefinedAttribute}
     */
    public static _from_object(
        _o: {
            type_: UniversalOrBMPString;
            value: UniversalOrBMPString;
        }
    ): UniversalDomainDefinedAttribute {
        return new UniversalDomainDefinedAttribute(_o.type_, _o.value);
    }


    /**
     * Convert to a string representation based on
     * [IETF RFC 1685](https://www.rfc-editor.org/info/rfc1685/).
     * 
     * This assumes the semicolon (`;`) as the delimiter and escapes it
     * accordingly.
     * 
     * Example output:
     * 
     * ```
     * DDA:RFC-822=fred(a)widget.co.uk
     * ```
     * 
     * @returns The IETF RFC 1685 string representation.
     * @public
     * @function
     */
    public toString(): string {
        const type_ = this.type_.toString();
        const value = this.value.toString();
        return `DDA:${type_.replaceAll("=", "==")}=${escape_oraddress_attribute_value(value, ';'.charCodeAt(0))}`;
    }

    /**
     * Convert to a JSON representation.
     * @returns The JSON representation of this `TeletexDomainDefinedAttribute`.
     * @public
     * @function
     */
    public toJSON(): DomainDefinedAttributeJSON {
        return {
            type: this.type_.toString(),
            value: this.value.toString(),
        };
    }

    /**
     * Convert from a JSON representation.
     * @param json The JSON representation of this `UniversalDomainDefinedAttribute`.
     * @returns The `UniversalDomainDefinedAttribute` represented by the JSON.
     * @public
     * @static
     * @function
     */
    public static fromJSON(json: DomainDefinedAttributeJSON): UniversalDomainDefinedAttribute {
        return new UniversalDomainDefinedAttribute(
            new UniversalOrBMPString({ four_octets: json.type }),
            new UniversalOrBMPString({ four_octets: json.value }),
        );
    }

    /**
     * @summary Convert from a string representation based on
     * [IETF RFC 1685](https://www.rfc-editor.org/info/rfc1685/).
     * @description
     * 
     * This takes an IETF RFC 1685 string and converts it to a `UniversalDomainDefinedAttribute`.
     * 
     * Example input:
     * 
     * ```
     * DDA:RFC-822=fred(a)widget.co.uk
     * ```
     * 
     * @param s The string representation of this `UniversalDomainDefinedAttribute`.
     * @returns The `UniversalDomainDefinedAttribute` represented by the string.
     * @throws If the type or value exceeds its bound or contains invalid Unicode.
     */
    public static fromString(s: string): UniversalDomainDefinedAttribute | null {
        return universalDomainDefinedAttributeFromString(s);
    }
}

/**
 * @summary The Leading Root Component Types of UniversalDomainDefinedAttribute
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_UniversalDomainDefinedAttribute: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "type",
        false,
        $.hasTag(_TagClass.universal, 17)
    ),
    new $.ComponentSpec(
        "value",
        false,
        $.hasTag(_TagClass.universal, 17)
    ),
];

/**
 * @summary The Trailing Root Component Types of UniversalDomainDefinedAttribute
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_UniversalDomainDefinedAttribute: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of UniversalDomainDefinedAttribute
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_UniversalDomainDefinedAttribute: $.ComponentSpec[] = [];

let _cached_decoder_for_UniversalDomainDefinedAttribute: $.ASN1Decoder<UniversalDomainDefinedAttribute> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) UniversalDomainDefinedAttribute
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {UniversalDomainDefinedAttribute} The decoded data structure.
 * @throws If a field has an invalid size or Unicode encoding.
 */
export function _decode_UniversalDomainDefinedAttribute(el: _Element): UniversalDomainDefinedAttribute {
    if (!_cached_decoder_for_UniversalDomainDefinedAttribute) {
        _cached_decoder_for_UniversalDomainDefinedAttribute = function (
            el: _Element
        ): UniversalDomainDefinedAttribute {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 2) {
                throw new _ConstructionError(
                    "UniversalDomainDefinedAttribute contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "type";
            sequence[1].name = "value";
            let type_!: UniversalOrBMPString;
            let value!: UniversalOrBMPString;
            type_ = _decode_UniversalOrBMPString(sequence[0]);
            validateUniversalString(type_, ub_domain_defined_attribute_type_length, "UniversalDomainDefinedAttribute.type");
            value = _decode_UniversalOrBMPString(sequence[1]);
            validateUniversalString(value, ub_domain_defined_attribute_value_length, "UniversalDomainDefinedAttribute.value");
            return new UniversalDomainDefinedAttribute(type_, value);
        };
    }
    return _cached_decoder_for_UniversalDomainDefinedAttribute(el);
}

let _cached_encoder_for_UniversalDomainDefinedAttribute: $.ASN1Encoder<UniversalDomainDefinedAttribute> | null = null;

/**
 * @summary Encodes a(n) UniversalDomainDefinedAttribute into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The UniversalDomainDefinedAttribute, encoded as an ASN.1 Element.
 */
export function _encode_UniversalDomainDefinedAttribute(
    value: UniversalDomainDefinedAttribute,
    elGetter: $.ASN1Encoder<UniversalDomainDefinedAttribute>
): _Element {
    if (!_cached_encoder_for_UniversalDomainDefinedAttribute) {
        _cached_encoder_for_UniversalDomainDefinedAttribute = function (
            value: UniversalDomainDefinedAttribute        ): _Element {
            return $._encodeSequence(
                ([] as (_Element | undefined)[])
                    .concat([
                        /* REQUIRED   */ _encode_UniversalOrBMPString(
                            value.type_,
                            $.DER
                        ),
                        /* REQUIRED   */ _encode_UniversalOrBMPString(
                            value.value,
                            $.DER
                        ),
                    ])
                    .filter((c: _Element | undefined): c is _Element => !!c),
                $.DER
            );
        };
    }
    return _cached_encoder_for_UniversalDomainDefinedAttribute(value, elGetter);
}


/* eslint-enable */
