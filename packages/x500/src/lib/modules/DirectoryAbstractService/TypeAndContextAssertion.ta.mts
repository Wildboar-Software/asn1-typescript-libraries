/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type TypeAndContextAssertion_contextAssertions,
    _decode_TypeAndContextAssertion_contextAssertions,
    _encode_TypeAndContextAssertion_contextAssertions,
} from "../DirectoryAbstractService/TypeAndContextAssertion-contextAssertions.ta.mjs";
import {
    type AttributeType,
    _decode_AttributeType,
    _encode_AttributeType,
} from "../InformationFramework/AttributeType.ta.mjs";
/**
 * @summary TypeAndContextAssertion
 * @description
 *
 * `preference` SEQUENCE: order matters (first TRUE wins; later ignored;
 * fallback only after the whole SEQUENCE). `all` SET OF: every assertion
 * TRUE; order irrelevant. Type `id-oa-allAttributeTypes` forces eval
 * against every attr type. A TACA for a different type is TRUE (does not
 * eliminate the value).
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * TypeAndContextAssertion ::= SEQUENCE {
 *   type               AttributeType,
 *   contextAssertions  CHOICE {
 *     preference         SEQUENCE OF ContextAssertion,
 *     all                SET OF ContextAssertion,
 *     ...},
 *   ... }
 * ```
 *
 */
export class TypeAndContextAssertion {
    /**
     * @summary `type_`.
     * @description
     *
     * `id-oa-allAttributeTypes` forces evaluation against every attr
     * type. A TACA whose type is neither the value's type nor a
     * supertype (nor allAttributeTypes) is TRUE (does not eliminate).
     *
     * @public
     * @readonly
     */
    public readonly type_: AttributeType;
    /**
     * @summary `contextAssertions`.
     * @description
     *
     * `preference` SEQUENCE: order matters. `all` SET OF: every
     * assertion TRUE; order irrelevant.
     *
     * @public
     * @readonly
     */
    public readonly contextAssertions: TypeAndContextAssertion_contextAssertions;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        type_: AttributeType,
        contextAssertions: TypeAndContextAssertion_contextAssertions,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.type_ = type_;
        this.contextAssertions = contextAssertions;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a TypeAndContextAssertion
     * @description
     *
     * This takes an `object` and converts it to a `TypeAndContextAssertion`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `TypeAndContextAssertion`.
     * @returns {TypeAndContextAssertion}
     */
    public static _from_object(
        _o:
            {
                [_K in keyof TypeAndContextAssertion]: TypeAndContextAssertion[_K];
            }
    ): TypeAndContextAssertion {
        return new TypeAndContextAssertion(
            _o.type_,
            _o.contextAssertions,
            _o._unrecognizedExtensionsList
        );
    }
}

/**
 * @summary The Leading Root Component Types of TypeAndContextAssertion
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_TypeAndContextAssertion: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "type",
        false,
        $.hasTag(_TagClass.universal, 6)
    ),
    new $.ComponentSpec(
        "contextAssertions",
        false,
        $.hasAnyTag
    ),
];

/**
 * @summary The Trailing Root Component Types of TypeAndContextAssertion
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_TypeAndContextAssertion: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of TypeAndContextAssertion
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_TypeAndContextAssertion: $.ComponentSpec[] = [];

let _cached_decoder_for_TypeAndContextAssertion: $.ASN1Decoder<TypeAndContextAssertion> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) TypeAndContextAssertion
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {TypeAndContextAssertion} The decoded data structure.
 */
export function _decode_TypeAndContextAssertion(el: _Element): TypeAndContextAssertion {
    if (!_cached_decoder_for_TypeAndContextAssertion) {
        _cached_decoder_for_TypeAndContextAssertion = function (
            el: _Element
        ): TypeAndContextAssertion {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 2) {
                throw new _ConstructionError(
                    "TypeAndContextAssertion contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "type";
            sequence[1].name = "contextAssertions";
            let type_!: AttributeType;
            let contextAssertions!: TypeAndContextAssertion_contextAssertions;
            type_ = _decode_AttributeType(sequence[0]);
            contextAssertions = _decode_TypeAndContextAssertion_contextAssertions(
                sequence[1]
            );
            return new TypeAndContextAssertion(
                type_,
                contextAssertions,
                sequence.slice(2)
            );
        };
    }
    return _cached_decoder_for_TypeAndContextAssertion(el);
}

let _cached_encoder_for_TypeAndContextAssertion: $.ASN1Encoder<TypeAndContextAssertion> | null = null;

/**
 * @summary Encodes a(n) TypeAndContextAssertion into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The TypeAndContextAssertion, encoded as an ASN.1 Element.
 */
export function _encode_TypeAndContextAssertion(
    value: TypeAndContextAssertion,
    elGetter: $.ASN1Encoder<TypeAndContextAssertion>
): _Element {
    if (!_cached_encoder_for_TypeAndContextAssertion) {
        _cached_encoder_for_TypeAndContextAssertion = function (
            value: TypeAndContextAssertion        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = _encode_AttributeType(
                value.type_,
                $.BER
            );
            /* REQUIRED   */ components[componentIndex++] = _encode_TypeAndContextAssertion_contextAssertions(
                value.contextAssertions,
                $.BER
            );
            if (unrecognizedExtensions) {
                for (let extensionIndex = 0; extensionIndex < unrecognizedExtensions.length; extensionIndex++) {
                    components[componentIndex++] = unrecognizedExtensions[extensionIndex];
                }
            }
            components.length = componentIndex;
            return $._encodeSequence(components, $.BER);
        };
    }
    return _cached_encoder_for_TypeAndContextAssertion(value, elGetter);
}


/* eslint-enable */
