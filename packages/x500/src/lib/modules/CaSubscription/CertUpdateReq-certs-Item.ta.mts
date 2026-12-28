/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type CertStatus,
    _decode_CertStatus,
    _encode_CertStatus,
    _enum_for_CertStatus,
} from "../CaSubscription/CertStatus.ta.mjs";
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
 * @summary CertUpdateReq_certs_Item
 * @description
 *
 * One status update. Unknown `subject` → whole-message `unknownSubject`;
 * unknown `serialNumber` → whole-message `unknownCert` (14.13). `certStatus`
 * must be a valid CertStatus.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * CertUpdateReq-certs-Item ::= SEQUENCE { -- REMOVED_FROM_UNNESTING -- }
 * ```
 *
 */
export class CertUpdateReq_certs_Item {
    /**
     * @summary `subject`.
     * @description
     *
     * Identifies the EE. Unknown → whole-message `unknownSubject` (14.13).
     * @public
     * @readonly
     */
    public readonly subject: Name;
    /**
     * @summary `serialNumber`.
     * @description
     *
     * Identifies the EE cert. Unknown → whole-message `unknownCert` (14.13).
     * @public
     * @readonly
     */
    public readonly serialNumber: CertificateSerialNumber;
    /**
     * @summary `certStatus`.
     * @description
     *
     * Updated CertStatus; must be a valid value.
     * @public
     * @readonly
     */
    public readonly certStatus: CertStatus;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        subject: Name,
        serialNumber: CertificateSerialNumber,
        certStatus: CertStatus,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.subject = subject;
        this.serialNumber = serialNumber;
        this.certStatus = certStatus;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a CertUpdateReq_certs_Item
     * @description
     *
     * This takes an `object` and converts it to a `CertUpdateReq_certs_Item`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `CertUpdateReq_certs_Item`.
     * @returns {CertUpdateReq_certs_Item}
     */
    public static _from_object(
        _o: {
                [_K in keyof CertUpdateReq_certs_Item]: CertUpdateReq_certs_Item[_K];
            }
    ): CertUpdateReq_certs_Item {
        return new CertUpdateReq_certs_Item(
            _o.subject,
            _o.serialNumber,
            _o.certStatus,
            _o._unrecognizedExtensionsList
        );
    }

    /**
     * @summary The enum used as the type of the component `certStatus`
     * @public
     * @static
     */

    public static _enum_for_certStatus: typeof _enum_for_CertStatus = _enum_for_CertStatus;
}

/**
 * @summary The Leading Root Component Types of CertUpdateReq_certs_Item
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_CertUpdateReq_certs_Item: $.ComponentSpec[] = [
    new $.ComponentSpec("subject", false, $.hasAnyTag),
    new $.ComponentSpec(
        "serialNumber",
        false,
        $.hasTag(_TagClass.universal, 2)
    ),
    new $.ComponentSpec(
        "certStatus",
        false,
        $.hasTag(_TagClass.universal, 10)
    ),
];

/**
 * @summary The Trailing Root Component Types of CertUpdateReq_certs_Item
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_CertUpdateReq_certs_Item: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of CertUpdateReq_certs_Item
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_CertUpdateReq_certs_Item: $.ComponentSpec[] = [];

let _cached_decoder_for_CertUpdateReq_certs_Item: $.ASN1Decoder<CertUpdateReq_certs_Item> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) CertUpdateReq_certs_Item
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {CertUpdateReq_certs_Item} The decoded data structure.
 */
export function _decode_CertUpdateReq_certs_Item(el: _Element): CertUpdateReq_certs_Item {
    if (!_cached_decoder_for_CertUpdateReq_certs_Item) {
        _cached_decoder_for_CertUpdateReq_certs_Item = function (
            el: _Element
        ): CertUpdateReq_certs_Item {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 3) {
                throw new _ConstructionError(
                    "CertUpdateReq-certs-Item contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "subject";
            sequence[1].name = "serialNumber";
            sequence[2].name = "certStatus";
            let subject!: Name;
            let serialNumber!: CertificateSerialNumber;
            let certStatus!: CertStatus;
            subject = _decode_Name(sequence[0]);
            serialNumber = _decode_CertificateSerialNumber(sequence[1]);
            certStatus = _decode_CertStatus(sequence[2]);
            return new CertUpdateReq_certs_Item(
                subject,
                serialNumber,
                certStatus,
                sequence.slice(3)
            );
        };
    }
    return _cached_decoder_for_CertUpdateReq_certs_Item(el);
}

let _cached_encoder_for_CertUpdateReq_certs_Item: $.ASN1Encoder<CertUpdateReq_certs_Item> | null = null;

/**
 * @summary Encodes a(n) CertUpdateReq_certs_Item into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The CertUpdateReq_certs_Item, encoded as an ASN.1 Element.
 */
export function _encode_CertUpdateReq_certs_Item(
    value: CertUpdateReq_certs_Item,
    elGetter: $.ASN1Encoder<CertUpdateReq_certs_Item>
): _Element {
    if (!_cached_encoder_for_CertUpdateReq_certs_Item) {
        _cached_encoder_for_CertUpdateReq_certs_Item = function (
            value: CertUpdateReq_certs_Item        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                3 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = _encode_Name(value.subject, $.DER);
            /* REQUIRED   */ components[componentIndex++] = _encode_CertificateSerialNumber(
                value.serialNumber,
                $.DER
            );
            /* REQUIRED   */ components[componentIndex++] = _encode_CertStatus(
                value.certStatus,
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
    return _cached_encoder_for_CertUpdateReq_certs_Item(value, elGetter);
}


/* eslint-enable */
