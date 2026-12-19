/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type INTEGER,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type AttributeType,
    _decode_AttributeType,
    _encode_AttributeType,
} from "../InformationFramework/AttributeType.ta.mjs";
import { integerToJSON, integerToString } from "../../json.mjs";

/**
 * JSON Encoding Rules encoding of {@link MaxValueCount}.
 */
export type MaxValueCountJSON = {
    type: string;
    maxCount: number | string;
};
/**
 * @summary MaxValueCount
 * @description
 *
 * SEQUENCE: attribute `type` then `maxCount`. Examined on **add** of a value
 * of `type`. Values are counted without regard to context or ACI, as if the
 * add succeeded. If the count would exceed `maxCount` (including 0), the ACI
 * is treated as not granting add. Order is significant.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * MaxValueCount ::= SEQUENCE {
 *   type      AttributeType,
 *   maxCount  INTEGER,
 *   ... }
 * ```
 *
 */
export class MaxValueCount {
    /**
     * @summary `type_`.
     * @public
     * @readonly
     */
    public readonly type_: AttributeType;
    /**
     * @summary `maxCount`.
     * @public
     * @readonly
     */
    public readonly maxCount: INTEGER;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        type_: AttributeType,
        maxCount: INTEGER,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.type_ = type_;
        this.maxCount = maxCount;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a MaxValueCount
     * @description
     *
     * This takes an `object` and converts it to a `MaxValueCount`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `MaxValueCount`.
     * @returns {MaxValueCount}
     */
    public static _from_object(
        _o: { [_K in keyof MaxValueCount]: MaxValueCount[_K] }
    ): MaxValueCount {
        return new MaxValueCount(
            _o.type_,
            _o.maxCount,
            _o._unrecognizedExtensionsList
        );
    }

    /**
     * @summary ASN.1 value notation for this maximum value count
     * @description
     *
     * `type` is a dotted decimal. Unrecognized extensions are omitted.
     *
     * @returns `{ type 2.5.4.3, maxCount 2 }`
     * @function
     * @public
     */
    public toString(): string {
        return `{ type ${this.type_.toString()}, maxCount ${integerToString(this.maxCount)} }`;
    }

    /**
     * @summary Convert this value to a JSON encoding loosely following ITU-T X.697 (JER)
     * @description
     *
     * `type` is a dotted decimal. INTEGER `maxCount` is a JSON number,
     * or a decimal string when it is not JSON-safe. Unrecognized
     * extensions are not represented.
     *
     * @returns The JSON Encoding Rules encoding of this value
     * @function
     * @public
     */
    public toJSON(): MaxValueCountJSON {
        return {
            type: this.type_.toString(),
            maxCount: integerToJSON(this.maxCount),
        };
    }
}

/**
 * @summary The Leading Root Component Types of MaxValueCount
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_MaxValueCount: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "type",
        false,
        $.hasTag(_TagClass.universal, 6)
    ),
    new $.ComponentSpec(
        "maxCount",
        false,
        $.hasTag(_TagClass.universal, 2)
    ),
];

/**
 * @summary The Trailing Root Component Types of MaxValueCount
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_MaxValueCount: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of MaxValueCount
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_MaxValueCount: $.ComponentSpec[] = [];

let _cached_decoder_for_MaxValueCount: $.ASN1Decoder<MaxValueCount> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) MaxValueCount
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {MaxValueCount} The decoded data structure.
 */
export function _decode_MaxValueCount(el: _Element): MaxValueCount {
    if (!_cached_decoder_for_MaxValueCount) {
        _cached_decoder_for_MaxValueCount = function (
            el: _Element
        ): MaxValueCount {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 2) {
                throw new _ConstructionError(
                    "MaxValueCount contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "type";
            sequence[1].name = "maxCount";
            let type_!: AttributeType;
            let maxCount!: INTEGER;
            type_ = _decode_AttributeType(sequence[0]);
            maxCount = $._decodeInteger(sequence[1]);
            return new MaxValueCount(type_, maxCount, sequence.slice(2));
        };
    }
    return _cached_decoder_for_MaxValueCount(el);
}

let _cached_encoder_for_MaxValueCount: $.ASN1Encoder<MaxValueCount> | null = null;

/**
 * @summary Encodes a(n) MaxValueCount into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The MaxValueCount, encoded as an ASN.1 Element.
 */
export function _encode_MaxValueCount(
    value: MaxValueCount,
    elGetter: $.ASN1Encoder<MaxValueCount>
): _Element {
    if (!_cached_encoder_for_MaxValueCount) {
        _cached_encoder_for_MaxValueCount = function (
            value: MaxValueCount        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = _encode_AttributeType(
                value.type_,
                $.DER
            );
            /* REQUIRED   */ components[componentIndex++] = $._encodeInteger(
                value.maxCount,
                $.DER
            );
            if (unrecognizedExtensions) {
                for (let extensionIndex = 0; extensionIndex < unrecognizedExtensions.length; extensionIndex++) {
                    components[componentIndex++] = unrecognizedExtensions[extensionIndex];
                }
            }
            components.length = componentIndex;
            return $._encodeSequence(components, $.DER);
        };
    }
    return _cached_encoder_for_MaxValueCount(value, elGetter);
}


/* eslint-enable */
