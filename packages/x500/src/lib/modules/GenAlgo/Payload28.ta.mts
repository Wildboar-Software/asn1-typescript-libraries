/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type OCTET_STRING,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";

/**
 * @summary Payload28
 * @description
 *
 * DYN-PARMS of `dhModpGr28Hkdf256Algo` (RFC 6932 brainpoolP256r1).
 * `dhPublicKey` SIZE 512; `nonce` SIZE 32. New DH pair per association;
 * client new pair each rekey; new nonce each establishment; server retains
 * DH private for rekey. HKDF: salt=`nonce`, IKM=DH secret, info=empty.
 * hmacWithSHA256. 6.4.6: certs of both parties are not mixed into the
 * shared secret.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * Payload28 ::= SEQUENCE {
 *   dhPublicKey OCTET STRING (SIZE (512)),
 *   nonce       OCTET STRING (SIZE (32)),
 *   ... }
 * ```
 *
 */
export class Payload28 {
    /**
     * @summary `dhPublicKey`.
     * @description
     *
     * SIZE 512. New DH pair per association; client new pair each rekey;
     * server retains DH private for rekey.
     *
     * @public
     * @readonly
     */
    public readonly dhPublicKey: OCTET_STRING;
    /**
     * @summary `nonce`.
     * @description
     *
     * SIZE 32. New value each establishment. HKDF salt; IKM=DH secret;
     * info=empty.
     *
     * @public
     * @readonly
     */
    public readonly nonce: OCTET_STRING;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        dhPublicKey: OCTET_STRING,
        nonce: OCTET_STRING,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.dhPublicKey = dhPublicKey;
        this.nonce = nonce;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a Payload28
     * @description
     *
     * This takes an `object` and converts it to a `Payload28`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `Payload28`.
     * @returns {Payload28}
     */
    public static _from_object(
        _o: { [_K in keyof Payload28]: Payload28[_K] }
    ): Payload28 {
        return new Payload28(
            _o.dhPublicKey,
            _o.nonce,
            _o._unrecognizedExtensionsList
        );
    }
}

/**
 * @summary The Leading Root Component Types of Payload28
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_Payload28: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "dhPublicKey",
        false,
        $.hasTag(_TagClass.universal, 4)
    ),
    new $.ComponentSpec(
        "nonce",
        false,
        $.hasTag(_TagClass.universal, 4)
    ),
];

/**
 * @summary The Trailing Root Component Types of Payload28
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_Payload28: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of Payload28
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_Payload28: $.ComponentSpec[] = [];

let _cached_decoder_for_Payload28: $.ASN1Decoder<Payload28> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) Payload28
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {Payload28} The decoded data structure.
 */
export function _decode_Payload28(el: _Element): Payload28 {
    if (!_cached_decoder_for_Payload28) {
        _cached_decoder_for_Payload28 = function (el: _Element): Payload28 {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 2) {
                throw new _ConstructionError(
                    "Payload28 contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "dhPublicKey";
            sequence[1].name = "nonce";
            let dhPublicKey!: OCTET_STRING;
            let nonce!: OCTET_STRING;
            dhPublicKey = $._decodeOctetString(sequence[0]);
            nonce = $._decodeOctetString(sequence[1]);
            return new Payload28(dhPublicKey, nonce, sequence.slice(2));
        };
    }
    return _cached_decoder_for_Payload28(el);
}

let _cached_encoder_for_Payload28: $.ASN1Encoder<Payload28> | null = null;

/**
 * @summary Encodes a(n) Payload28 into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The Payload28, encoded as an ASN.1 Element.
 */
export function _encode_Payload28(
    value: Payload28,
    elGetter: $.ASN1Encoder<Payload28>
): _Element {
    if (!_cached_encoder_for_Payload28) {
        _cached_encoder_for_Payload28 = function (
            value: Payload28        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = $._encodeOctetString(
                value.dhPublicKey,
                $.DER
            );
            /* REQUIRED   */ components[componentIndex++] = $._encodeOctetString(
                value.nonce,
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
    return _cached_encoder_for_Payload28(value, elGetter);
}


/* eslint-enable */
