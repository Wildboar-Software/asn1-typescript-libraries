/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type CertificateSerialNumber,
    _decode_CertificateSerialNumber,
    _encode_CertificateSerialNumber,
} from "@wildboar/pki-stub";
import {
    type Name,
    _decode_Name,
    _encode_Name,
} from "../InformationFramework/Name.ta.mjs";
/**
 * @summary CertReplaceOK_Item_ok
 * @description
 *
 * Confirms a replacement. Identifies the cert by `issuer` and `serialNumber`
 * (14.12 prose says subject — use `issuer`).
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * CertReplaceOK-Item-ok ::= SEQUENCE { -- REMOVED_FROM_UNNESTING -- }
 * ```
 *
 */
export class CertReplaceOK_Item_ok {
    /**
     * @summary `issuer`.
     * @description
     *
     * Issuer name of the cert (not subject; 14.12 prose disagrees).
     * @public
     * @readonly
     */
    public readonly issuer: Name;
    /**
     * @summary `serialNumber`.
     * @description
     *
     * Serial of that cert.
     * @public
     * @readonly
     */
    public readonly serialNumber: CertificateSerialNumber;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        issuer: Name,
        serialNumber: CertificateSerialNumber,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.issuer = issuer;
        this.serialNumber = serialNumber;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a CertReplaceOK_Item_ok
     * @description
     *
     * This takes an `object` and converts it to a `CertReplaceOK_Item_ok`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `CertReplaceOK_Item_ok`.
     * @returns {CertReplaceOK_Item_ok}
     */
    public static _from_object(
        _o: { [_K in keyof CertReplaceOK_Item_ok]: CertReplaceOK_Item_ok[_K] }
    ): CertReplaceOK_Item_ok {
        return new CertReplaceOK_Item_ok(
            _o.issuer,
            _o.serialNumber,
            _o._unrecognizedExtensionsList
        );
    }
}

/**
 * @summary The Leading Root Component Types of CertReplaceOK_Item_ok
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_CertReplaceOK_Item_ok: $.ComponentSpec[] = [
    new $.ComponentSpec("issuer", false, $.hasAnyTag),
    new $.ComponentSpec(
        "serialNumber",
        false,
        $.hasTag(_TagClass.universal, 2)
    ),
];

/**
 * @summary The Trailing Root Component Types of CertReplaceOK_Item_ok
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_CertReplaceOK_Item_ok: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of CertReplaceOK_Item_ok
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_CertReplaceOK_Item_ok: $.ComponentSpec[] = [];

let _cached_decoder_for_CertReplaceOK_Item_ok: $.ASN1Decoder<CertReplaceOK_Item_ok> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) CertReplaceOK_Item_ok
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {CertReplaceOK_Item_ok} The decoded data structure.
 */
export function _decode_CertReplaceOK_Item_ok(el: _Element): CertReplaceOK_Item_ok {
    if (!_cached_decoder_for_CertReplaceOK_Item_ok) {
        _cached_decoder_for_CertReplaceOK_Item_ok = function (
            el: _Element
        ): CertReplaceOK_Item_ok {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 2) {
                throw new _ConstructionError(
                    "CertReplaceOK-Item-ok contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "issuer";
            sequence[1].name = "serialNumber";
            let issuer!: Name;
            let serialNumber!: CertificateSerialNumber;
            issuer = _decode_Name(sequence[0]);
            serialNumber = _decode_CertificateSerialNumber(sequence[1]);
            return new CertReplaceOK_Item_ok(
                issuer,
                serialNumber,
                sequence.slice(2)
            );
        };
    }
    return _cached_decoder_for_CertReplaceOK_Item_ok(el);
}

let _cached_encoder_for_CertReplaceOK_Item_ok: $.ASN1Encoder<CertReplaceOK_Item_ok> | null = null;

/**
 * @summary Encodes a(n) CertReplaceOK_Item_ok into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The CertReplaceOK_Item_ok, encoded as an ASN.1 Element.
 */
export function _encode_CertReplaceOK_Item_ok(
    value: CertReplaceOK_Item_ok,
    elGetter: $.ASN1Encoder<CertReplaceOK_Item_ok>
): _Element {
    if (!_cached_encoder_for_CertReplaceOK_Item_ok) {
        _cached_encoder_for_CertReplaceOK_Item_ok = function (
            value: CertReplaceOK_Item_ok        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = _encode_Name(value.issuer, $.DER);
            /* REQUIRED   */ components[componentIndex++] = _encode_CertificateSerialNumber(
                value.serialNumber,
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
    return _cached_encoder_for_CertReplaceOK_Item_ok(value, elGetter);
}


/* eslint-enable */
