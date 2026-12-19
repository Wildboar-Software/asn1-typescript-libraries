/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type CASP_CertStatusCode,
    _decode_CASP_CertStatusCode,
    _encode_CASP_CertStatusCode,
    _enum_for_CASP_CertStatusCode,
} from "../PkiPMIProtocolSpecifications/CASP-CertStatusCode.ta.mjs";
/**
 * @summary CertUnsubscribeOK_Item_not_ok
 * @description
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * CertUnsubscribeOK-Item-not-ok ::= SEQUENCE { -- REMOVED_FROM_UNNESTING -- }
 * ```
 *
 */
export class CertUnsubscribeOK_Item_not_ok {
    /**
     * @summary `status`.
     * @public
     * @readonly
     */
    public readonly status: CASP_CertStatusCode;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        status: CASP_CertStatusCode,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.status = status;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a CertUnsubscribeOK_Item_not_ok
     * @description
     *
     * This takes an `object` and converts it to a `CertUnsubscribeOK_Item_not_ok`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `CertUnsubscribeOK_Item_not_ok`.
     * @returns {CertUnsubscribeOK_Item_not_ok}
     */
    public static _from_object(
        _o: {
                [_K in keyof CertUnsubscribeOK_Item_not_ok]: CertUnsubscribeOK_Item_not_ok[_K];
            }
    ): CertUnsubscribeOK_Item_not_ok {
        return new CertUnsubscribeOK_Item_not_ok(
            _o.status,
            _o._unrecognizedExtensionsList
        );
    }

    /**
     * @summary The enum used as the type of the component `status`
     * @public
     * @static
     */

    public static _enum_for_status: typeof _enum_for_CASP_CertStatusCode = _enum_for_CASP_CertStatusCode;
}

/**
 * @summary The Leading Root Component Types of CertUnsubscribeOK_Item_not_ok
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_CertUnsubscribeOK_Item_not_ok: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "status",
        false,
        $.hasTag(_TagClass.universal, 10)
    ),
];

/**
 * @summary The Trailing Root Component Types of CertUnsubscribeOK_Item_not_ok
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_CertUnsubscribeOK_Item_not_ok: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of CertUnsubscribeOK_Item_not_ok
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_CertUnsubscribeOK_Item_not_ok: $.ComponentSpec[] = [];

let _cached_decoder_for_CertUnsubscribeOK_Item_not_ok: $.ASN1Decoder<CertUnsubscribeOK_Item_not_ok> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) CertUnsubscribeOK_Item_not_ok
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {CertUnsubscribeOK_Item_not_ok} The decoded data structure.
 */
export function _decode_CertUnsubscribeOK_Item_not_ok(el: _Element): CertUnsubscribeOK_Item_not_ok {
    if (!_cached_decoder_for_CertUnsubscribeOK_Item_not_ok) {
        _cached_decoder_for_CertUnsubscribeOK_Item_not_ok = function (
            el: _Element
        ): CertUnsubscribeOK_Item_not_ok {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 1) {
                throw new _ConstructionError(
                    "CertUnsubscribeOK-Item-not-ok contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "status";
            let status!: CASP_CertStatusCode;
            status = _decode_CASP_CertStatusCode(sequence[0]);
            return new CertUnsubscribeOK_Item_not_ok(status, sequence.slice(1));
        };
    }
    return _cached_decoder_for_CertUnsubscribeOK_Item_not_ok(el);
}

let _cached_encoder_for_CertUnsubscribeOK_Item_not_ok: $.ASN1Encoder<CertUnsubscribeOK_Item_not_ok> | null = null;

/**
 * @summary Encodes a(n) CertUnsubscribeOK_Item_not_ok into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The CertUnsubscribeOK_Item_not_ok, encoded as an ASN.1 Element.
 */
export function _encode_CertUnsubscribeOK_Item_not_ok(
    value: CertUnsubscribeOK_Item_not_ok,
    elGetter: $.ASN1Encoder<CertUnsubscribeOK_Item_not_ok>
): _Element {
    if (!_cached_encoder_for_CertUnsubscribeOK_Item_not_ok) {
        _cached_encoder_for_CertUnsubscribeOK_Item_not_ok = function (
            value: CertUnsubscribeOK_Item_not_ok        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                1 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = _encode_CASP_CertStatusCode(
                value.status,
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
    return _cached_encoder_for_CertUnsubscribeOK_Item_not_ok(value, elGetter);
}


/* eslint-enable */
