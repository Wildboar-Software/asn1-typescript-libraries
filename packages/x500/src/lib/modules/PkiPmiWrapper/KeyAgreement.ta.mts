/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    KeyAgreement_keyEncryptionAlgorithm,
    _decode_KeyAgreement_keyEncryptionAlgorithm,
    _encode_KeyAgreement_keyEncryptionAlgorithm,
} from "../PkiPmiWrapper/KeyAgreement-keyEncryptionAlgorithm.ta.mjs";
import {
    type SenderDhInfo,
    _decode_SenderDhInfo,
    _encode_SenderDhInfo,
} from "../PkiPmiWrapper/SenderDhInfo.ta.mjs";
/**
 * @summary KeyAgreement
 * @description
 *
 * `senderDhInfo` plus `keyEncryptionAlgorithm` (KDF/wrap of the
 * content key).
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * KeyAgreement ::= SEQUENCE {
 *   senderDhInfo       [0] SenderDhInfo,
 *   keyEncryptionAlgorithm SEQUENCE {
 *     algorithm    ALGORITHM.&id ({SupportedKeyEncryptionAlgorithm}),
 *     parameters   ALGORITHM.&Type({SupportedKeyEncryptionAlgorithm}{@.algorithm}),
 *     ... },
 *   ... }
 * ```
 *
 */
export class KeyAgreement {
    /**
     * @summary `senderDhInfo`.
     * @description
     *
     * [0] CHOICE: static DH cert vs ephemeral DH public key.
     *
     * @public
     * @readonly
     */
    public readonly senderDhInfo: SenderDhInfo;
    /**
     * @summary `keyEncryptionAlgorithm`.
     * @description
     *
     * KDF/wrap of the content key. `parameters` is ALGORITHM.&Type.
     *
     * @public
     * @readonly
     */
    public readonly keyEncryptionAlgorithm: KeyAgreement_keyEncryptionAlgorithm;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        senderDhInfo: SenderDhInfo,
        keyEncryptionAlgorithm: KeyAgreement_keyEncryptionAlgorithm,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.senderDhInfo = senderDhInfo;
        this.keyEncryptionAlgorithm = keyEncryptionAlgorithm;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a KeyAgreement
     * @description
     *
     * This takes an `object` and converts it to a `KeyAgreement`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `KeyAgreement`.
     * @returns {KeyAgreement}
     */
    public static _from_object(
        _o: { [_K in keyof KeyAgreement]: KeyAgreement[_K] }
    ): KeyAgreement {
        return new KeyAgreement(
            _o.senderDhInfo,
            _o.keyEncryptionAlgorithm,
            _o._unrecognizedExtensionsList
        );
    }
}

/**
 * @summary The Leading Root Component Types of KeyAgreement
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_KeyAgreement: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "senderDhInfo",
        false,
        $.hasTag(_TagClass.context, 0)
    ),
    new $.ComponentSpec(
        "keyEncryptionAlgorithm",
        false,
        $.hasTag(_TagClass.universal, 16)
    ),
];

/**
 * @summary The Trailing Root Component Types of KeyAgreement
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_KeyAgreement: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of KeyAgreement
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_KeyAgreement: $.ComponentSpec[] = [];

let _cached_decoder_for_KeyAgreement: $.ASN1Decoder<KeyAgreement> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) KeyAgreement
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {KeyAgreement} The decoded data structure.
 */
export function _decode_KeyAgreement(el: _Element): KeyAgreement {
    if (!_cached_decoder_for_KeyAgreement) {
        _cached_decoder_for_KeyAgreement = function (
            el: _Element
        ): KeyAgreement {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 2) {
                throw new _ConstructionError(
                    "KeyAgreement contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "senderDhInfo";
            sequence[1].name = "keyEncryptionAlgorithm";
            let senderDhInfo!: SenderDhInfo;
            let keyEncryptionAlgorithm!: KeyAgreement_keyEncryptionAlgorithm;
            senderDhInfo = $._decode_explicit<SenderDhInfo>(
                () => _decode_SenderDhInfo
            )(sequence[0]);
            keyEncryptionAlgorithm = _decode_KeyAgreement_keyEncryptionAlgorithm(
                sequence[1]
            );
            return new KeyAgreement(
                senderDhInfo,
                keyEncryptionAlgorithm,
                sequence.slice(2)
            );
        };
    }
    return _cached_decoder_for_KeyAgreement(el);
}

let _cached_encoder_for_KeyAgreement: $.ASN1Encoder<KeyAgreement> | null = null;

/**
 * @summary Encodes a(n) KeyAgreement into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The KeyAgreement, encoded as an ASN.1 Element.
 */
export function _encode_KeyAgreement(
    value: KeyAgreement,
    elGetter: $.ASN1Encoder<KeyAgreement>
): _Element {
    if (!_cached_encoder_for_KeyAgreement) {
        _cached_encoder_for_KeyAgreement = function (
            value: KeyAgreement        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = $._encode_explicit(
                _TagClass.context,
                0,
                () => _encode_SenderDhInfo,
                $.DER
            )(value.senderDhInfo, $.DER);
            /* REQUIRED   */ components[componentIndex++] = _encode_KeyAgreement_keyEncryptionAlgorithm(
                value.keyEncryptionAlgorithm,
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
    return _cached_encoder_for_KeyAgreement(value, elGetter);
}


/* eslint-enable */
