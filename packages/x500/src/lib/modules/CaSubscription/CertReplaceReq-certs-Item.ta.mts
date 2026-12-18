/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type Certificate,
    _decode_Certificate,
    _encode_Certificate,
} from "@wildboar/pki-stub";
import {
    type CertificateSerialNumber,
    _decode_CertificateSerialNumber,
    _encode_CertificateSerialNumber,
} from "@wildboar/pki-stub";
/**
 * @summary CertReplaceReq_certs_Item
 * @description
 *
 * One replacement. `old` is the serial of the cert to replace; `new_` is the
 * replacement Certificate (ASN.1 `new`).
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * CertReplaceReq-certs-Item ::= SEQUENCE { -- REMOVED_FROM_UNNESTING -- }
 * ```
 *
 */
export class CertReplaceReq_certs_Item {
    /**
     * @summary `old`.
     * @description
     *
     * Serial of the cert to replace.
     * @public
     * @readonly
     */
    public readonly old: CertificateSerialNumber;
    /**
     * @summary `new_`.
     * @description
     *
     * Replacement Certificate (ASN.1 `new`).
     * @public
     * @readonly
     */
    public readonly new_: Certificate;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        old: CertificateSerialNumber,
        new_: Certificate,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.old = old;
        this.new_ = new_;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a CertReplaceReq_certs_Item
     * @description
     *
     * This takes an `object` and converts it to a `CertReplaceReq_certs_Item`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `CertReplaceReq_certs_Item`.
     * @returns {CertReplaceReq_certs_Item}
     */
    public static _from_object(
        _o: {
                [_K in keyof CertReplaceReq_certs_Item]: CertReplaceReq_certs_Item[_K];
            }
    ): CertReplaceReq_certs_Item {
        return new CertReplaceReq_certs_Item(
            _o.old,
            _o.new_,
            _o._unrecognizedExtensionsList
        );
    }
}

/**
 * @summary The Leading Root Component Types of CertReplaceReq_certs_Item
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_CertReplaceReq_certs_Item: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "old",
        false,
        $.hasTag(_TagClass.universal, 2)
    ),
    new $.ComponentSpec(
        "new",
        false,
        $.hasTag(_TagClass.universal, 16)
    ),
];

/**
 * @summary The Trailing Root Component Types of CertReplaceReq_certs_Item
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_CertReplaceReq_certs_Item: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of CertReplaceReq_certs_Item
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_CertReplaceReq_certs_Item: $.ComponentSpec[] = [];

let _cached_decoder_for_CertReplaceReq_certs_Item: $.ASN1Decoder<CertReplaceReq_certs_Item> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) CertReplaceReq_certs_Item
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {CertReplaceReq_certs_Item} The decoded data structure.
 */
export function _decode_CertReplaceReq_certs_Item(el: _Element): CertReplaceReq_certs_Item {
    if (!_cached_decoder_for_CertReplaceReq_certs_Item) {
        _cached_decoder_for_CertReplaceReq_certs_Item = function (
            el: _Element
        ): CertReplaceReq_certs_Item {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 2) {
                throw new _ConstructionError(
                    "CertReplaceReq-certs-Item contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "old";
            sequence[1].name = "new";
            let old!: CertificateSerialNumber;
            let new_!: Certificate;
            old = _decode_CertificateSerialNumber(sequence[0]);
            new_ = _decode_Certificate(sequence[1]);
            return new CertReplaceReq_certs_Item(old, new_, sequence.slice(2));
        };
    }
    return _cached_decoder_for_CertReplaceReq_certs_Item(el);
}

let _cached_encoder_for_CertReplaceReq_certs_Item: $.ASN1Encoder<CertReplaceReq_certs_Item> | null = null;

/**
 * @summary Encodes a(n) CertReplaceReq_certs_Item into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The CertReplaceReq_certs_Item, encoded as an ASN.1 Element.
 */
export function _encode_CertReplaceReq_certs_Item(
    value: CertReplaceReq_certs_Item,
    elGetter: $.ASN1Encoder<CertReplaceReq_certs_Item>
): _Element {
    if (!_cached_encoder_for_CertReplaceReq_certs_Item) {
        _cached_encoder_for_CertReplaceReq_certs_Item = function (
            value: CertReplaceReq_certs_Item        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = _encode_CertificateSerialNumber(
                value.old,
                $.DER
            );
            /* REQUIRED   */ components[componentIndex++] = _encode_Certificate(
                value.new_,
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
    return _cached_encoder_for_CertReplaceReq_certs_Item(value, elGetter);
}


/* eslint-enable */
