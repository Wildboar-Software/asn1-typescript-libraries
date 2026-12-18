/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type AVMP_error,
    _decode_AVMP_error,
    _encode_AVMP_error,
    _enum_for_AVMP_error,
} from "../AVL-management/AVMP-error.ta.mjs";
/**
 * @summary DelAvlErr
 * @description
 *
 * Delete failure. Carried as `DeleteAvlRsp.result.failure` in `DataTransferServer`. Typical `notOK` is `unknownAVL`.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * DelAvlErr ::= SEQUENCE {
 *   notOK  AVMP-error,
 *   ... }
 * ```
 *
 */
export class DelAvlErr {
    /**
     * @summary `notOK`.
     * @description
     *
     * Why the delete failed (often `unknownAVL` if `avl-Id` did not identify a local AVL).
     *
     * @public
     * @readonly
     */
    public readonly notOK: AVMP_error;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        notOK: AVMP_error,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.notOK = notOK;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a DelAvlErr
     * @description
     *
     * This takes an `object` and converts it to a `DelAvlErr`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `DelAvlErr`.
     * @returns {DelAvlErr}
     */
    public static _from_object(
        _o: { [_K in keyof DelAvlErr]: DelAvlErr[_K] }
    ): DelAvlErr {
        return new DelAvlErr(_o.notOK, _o._unrecognizedExtensionsList);
    }

    /**
     * @summary The enum used as the type of the component `notOK`
     * @public
     * @static
     */

    public static _enum_for_notOK: typeof _enum_for_AVMP_error = _enum_for_AVMP_error;
}

/**
 * @summary The Leading Root Component Types of DelAvlErr
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_DelAvlErr: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "notOK",
        false,
        $.hasTag(_TagClass.universal, 10)
    ),
];

/**
 * @summary The Trailing Root Component Types of DelAvlErr
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_DelAvlErr: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of DelAvlErr
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_DelAvlErr: $.ComponentSpec[] = [];

let _cached_decoder_for_DelAvlErr: $.ASN1Decoder<DelAvlErr> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) DelAvlErr
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {DelAvlErr} The decoded data structure.
 */
export function _decode_DelAvlErr(el: _Element): DelAvlErr {
    if (!_cached_decoder_for_DelAvlErr) {
        _cached_decoder_for_DelAvlErr = function (el: _Element): DelAvlErr {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 1) {
                throw new _ConstructionError(
                    "DelAvlErr contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "notOK";
            let notOK!: AVMP_error;
            notOK = _decode_AVMP_error(sequence[0]);
            return new DelAvlErr(notOK, sequence.slice(1));
        };
    }
    return _cached_decoder_for_DelAvlErr(el);
}

let _cached_encoder_for_DelAvlErr: $.ASN1Encoder<DelAvlErr> | null = null;

/**
 * @summary Encodes a(n) DelAvlErr into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The DelAvlErr, encoded as an ASN.1 Element.
 */
export function _encode_DelAvlErr(
    value: DelAvlErr,
    elGetter: $.ASN1Encoder<DelAvlErr>
): _Element {
    if (!_cached_encoder_for_DelAvlErr) {
        _cached_encoder_for_DelAvlErr = function (
            value: DelAvlErr        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                1 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = _encode_AVMP_error(
                value.notOK,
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
    return _cached_encoder_for_DelAvlErr(value, elGetter);
}


/* eslint-enable */
