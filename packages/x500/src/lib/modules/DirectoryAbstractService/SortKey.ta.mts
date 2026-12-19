/* eslint-disable */
import {
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type OBJECT_IDENTIFIER,
    type OPTIONAL,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type AttributeType,
    _decode_AttributeType,
    _encode_AttributeType,
} from "../InformationFramework/AttributeType.ta.mjs";
/**
 * @summary SortKey
 * @description
 *
 * Use `orderingRule` if present, else the attr's ordering MR; ignore the
 * key if none. Multi-valued: least value (greatest if reverse). Missing
 * attr: greater than all (less than all if reverse).
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * SortKey ::= SEQUENCE {
 *   type          AttributeType,
 *   orderingRule  MATCHING-RULE.&id OPTIONAL,
 *   ... }
 * ```
 *
 */
export class SortKey {
    /**
     * @summary `type_`.
     * @description
     *
     * List: only attrs in the RDN. Search: only attrs actually returned
     * (selection+ACI); fallback sort by DN.
     *
     * @public
     * @readonly
     */
    public readonly type_: AttributeType;
    /**
     * @summary `orderingRule`.
     * @description
     *
     * If present, use this matching rule; else the attr's ordering MR.
     * Ignore the key if neither is available.
     *
     * @public
     * @readonly
     */
    public readonly orderingRule?: OPTIONAL<OBJECT_IDENTIFIER>;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        type_: AttributeType,
        orderingRule?: OPTIONAL<OBJECT_IDENTIFIER>,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.type_ = type_;
        this.orderingRule = orderingRule;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a SortKey
     * @description
     *
     * This takes an `object` and converts it to a `SortKey`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `SortKey`.
     * @returns {SortKey}
     */
    public static _from_object(
        _o: { [_K in keyof SortKey]: SortKey[_K] }
    ): SortKey {
        return new SortKey(
            _o.type_,
            _o.orderingRule,
            _o._unrecognizedExtensionsList
        );
    }
}

/**
 * @summary The Leading Root Component Types of SortKey
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_SortKey: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "type",
        false,
        $.hasTag(_TagClass.universal, 6)
    ),
    new $.ComponentSpec(
        "orderingRule",
        true,
        $.hasTag(_TagClass.universal, 6)
    ),
];

/**
 * @summary The Trailing Root Component Types of SortKey
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_SortKey: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of SortKey
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_SortKey: $.ComponentSpec[] = [];

let _cached_decoder_for_SortKey: $.ASN1Decoder<SortKey> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) SortKey
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {SortKey} The decoded data structure.
 */
export function _decode_SortKey(el: _Element): SortKey {
    if (!_cached_decoder_for_SortKey) {
        _cached_decoder_for_SortKey = function (el: _Element): SortKey {
            let type_!: AttributeType;
            let orderingRule: OPTIONAL<OBJECT_IDENTIFIER>;
            let _unrecognizedExtensionsList: _Element[] = [];
            const callbacks: $.DecodingMap = {
                type: (_el: _Element): void => {
                    type_ = _decode_AttributeType(_el);
                },
                orderingRule: (_el: _Element): void => {
                    orderingRule = $._decodeObjectIdentifier(_el);
                },
            };
            $._parse_sequence(
                el,
                callbacks,
                _root_component_type_list_1_spec_for_SortKey,
                _extension_additions_list_spec_for_SortKey,
                _root_component_type_list_2_spec_for_SortKey,
                (ext: _Element): void => {
                    _unrecognizedExtensionsList.push(ext);
                }
            );
            return new SortKey(
                type_,
                orderingRule,
                _unrecognizedExtensionsList
            );
        };
    }
    return _cached_decoder_for_SortKey(el);
}

let _cached_encoder_for_SortKey: $.ASN1Encoder<SortKey> | null = null;

/**
 * @summary Encodes a(n) SortKey into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The SortKey, encoded as an ASN.1 Element.
 */
export function _encode_SortKey(
    value: SortKey,
    elGetter: $.ASN1Encoder<SortKey>
): _Element {
    if (!_cached_encoder_for_SortKey) {
        _cached_encoder_for_SortKey = function (
            value: SortKey        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = _encode_AttributeType(
                value.type_,
                $.BER
            );
            /* IF_ABSENT  */ if (value.orderingRule !== undefined) {
                components[componentIndex++] = $._encodeObjectIdentifier(
                    value.orderingRule,
                    $.BER
                );
            }
            if (unrecognizedExtensions) {
                for (let extensionIndex = 0; extensionIndex < unrecognizedExtensions.length; extensionIndex++) {
                    components[componentIndex++] = unrecognizedExtensions[extensionIndex];
                }
            }
            components.length = componentIndex;
            return $._encodeSequence(components, $.BER);
        };
    }
    return _cached_encoder_for_SortKey(value, elGetter);
}


/* eslint-enable */
