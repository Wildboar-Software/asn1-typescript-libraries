/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type OBJECT_IDENTIFIER,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
/**
 * @summary SecurityCategory
 * @description
 *
 * SEQUENCE: [0] type OID then [1] EXPLICIT value. Open type identified by
 * {@link SECURITY_CATEGORY}; `value` encoding depends on `type`.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * SecurityCategory ::= SEQUENCE {
 *   type   [0]  SECURITY-CATEGORY.&id({SecurityCategoriesTable}),
 *   value  [1]  EXPLICIT SECURITY-CATEGORY.&Type({SecurityCategoriesTable}{@type}),
 *   ... }
 * ```
 *
 */
export class SecurityCategory {
    /**
     * @summary `type_`.
     * @public
     * @readonly
     */
    public readonly type_: OBJECT_IDENTIFIER;
    /**
     * @summary `value`.
     * @public
     * @readonly
     */
    public readonly value: _Element;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        type_: OBJECT_IDENTIFIER,
        value: _Element,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.type_ = type_;
        this.value = value;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a SecurityCategory
     * @description
     *
     * This takes an `object` and converts it to a `SecurityCategory`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `SecurityCategory`.
     * @returns {SecurityCategory}
     */
    public static _from_object(
        _o: { [_K in keyof SecurityCategory]: SecurityCategory[_K] }
    ): SecurityCategory {
        return new SecurityCategory(
            _o.type_,
            _o.value,
            _o._unrecognizedExtensionsList
        );
    }
}

/**
 * @summary The Leading Root Component Types of SecurityCategory
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_SecurityCategory: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "type",
        false,
        $.hasTag(_TagClass.context, 0)
    ),
    new $.ComponentSpec(
        "value",
        false,
        $.hasTag(_TagClass.context, 1)
    ),
];

/**
 * @summary The Trailing Root Component Types of SecurityCategory
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_SecurityCategory: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of SecurityCategory
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_SecurityCategory: $.ComponentSpec[] = [];

let _cached_decoder_for_SecurityCategory: $.ASN1Decoder<SecurityCategory> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) SecurityCategory
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {SecurityCategory} The decoded data structure.
 */
export function _decode_SecurityCategory(el: _Element): SecurityCategory {
    if (!_cached_decoder_for_SecurityCategory) {
        _cached_decoder_for_SecurityCategory = function (
            el: _Element
        ): SecurityCategory {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 2) {
                throw new _ConstructionError(
                    "SecurityCategory contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "type";
            sequence[1].name = "value";
            let type_!: OBJECT_IDENTIFIER;
            let value!: _Element;
            type_ = $._decode_implicit<OBJECT_IDENTIFIER>(
                () => $._decodeObjectIdentifier
            )(sequence[0]);
            value = $._decode_explicit<_Element>(() => $._decodeAny)(
                sequence[1]
            );
            return new SecurityCategory(type_, value, sequence.slice(2));
        };
    }
    return _cached_decoder_for_SecurityCategory(el);
}

let _cached_encoder_for_SecurityCategory: $.ASN1Encoder<SecurityCategory> | null = null;

/**
 * @summary Encodes a(n) SecurityCategory into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The SecurityCategory, encoded as an ASN.1 Element.
 */
export function _encode_SecurityCategory(
    value: SecurityCategory,
    elGetter: $.ASN1Encoder<SecurityCategory>
): _Element {
    if (!_cached_encoder_for_SecurityCategory) {
        _cached_encoder_for_SecurityCategory = function (
            value: SecurityCategory        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = $._encode_implicit(
                _TagClass.context,
                0,
                () => $._encodeObjectIdentifier,
                $.DER
            )(value.type_, $.DER);
            /* REQUIRED   */ components[componentIndex++] = $._encode_explicit(
                _TagClass.context,
                1,
                () => $._encodeAny,
                $.DER
            )(value.value, $.DER);
            if (unrecognizedExtensions) {
                for (let extensionIndex = 0; extensionIndex < unrecognizedExtensions.length; extensionIndex++) {
                    components[componentIndex++] = unrecognizedExtensions[extensionIndex];
                }
            }
            components.length = componentIndex;
            return $._encodeSequence(components, $.DER);
        };
    }
    return _cached_encoder_for_SecurityCategory(value, elGetter);
}


/* eslint-enable */
