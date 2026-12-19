/* eslint-disable */
import {
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type BIT_STRING,
    type OPTIONAL,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";

/**
 * @summary Signed
 * @description
 *
 * Used when algs were already signalled. `signature` = native.
 * `altSignature` present iff an alternative sig alg was signalled. After
 * handshake selection, `altSignature` shall be absent.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * Signed{ToBeSigned} ::= SEQUENCE {
 *   toBeSigned   ToBeSigned,
 *   signature    BIT STRING,
 *   altSignature BIT STRING OPTIONAL,
 *   ... }
 * ```
 *
 */
export class Signed<ToBeSigned> {
    /**
     * @summary `toBeSigned`.
     * @public
     * @readonly
     */
    public readonly toBeSigned: ToBeSigned;
    /**
     * @summary `signature`.
     * @description
     *
     * Native signature (previously signalled alg).
     *
     * @public
     * @readonly
     */
    public readonly signature: BIT_STRING;
    /**
     * @summary `altSignature`.
     * @description
     *
     * Present iff an alternative sig alg was signalled. Shall be absent
     * on handshake accept/reject/abort after selection.
     *
     * @public
     * @readonly
     */
    public readonly altSignature?: OPTIONAL<BIT_STRING>;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        toBeSigned: ToBeSigned,
        signature: BIT_STRING,
        altSignature?: OPTIONAL<BIT_STRING>,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.toBeSigned = toBeSigned;
        this.signature = signature;
        this.altSignature = altSignature;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a Signed
     * @description
     *
     * This takes an `object` and converts it to a `Signed`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `Signed`.
     * @returns {Signed}
     */
    public static _from_object(
        _o: { [_K in keyof Signed<any>]: Signed<any>[_K] }
    ): Signed<any> {
        return new Signed(
            _o.toBeSigned,
            _o.signature,
            _o.altSignature,
            _o._unrecognizedExtensionsList
        );
    }
}

/**
 * @summary The Leading Root Component Types of Signed
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_Signed: $.ComponentSpec[] = [
    new $.ComponentSpec("toBeSigned", false, $.hasAnyTag),
    new $.ComponentSpec(
        "signature",
        false,
        $.hasTag(_TagClass.universal, 3)
    ),
    new $.ComponentSpec(
        "altSignature",
        true,
        $.hasTag(_TagClass.universal, 3)
    ),
];

/**
 * @summary The Trailing Root Component Types of Signed
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_Signed: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of Signed
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_Signed: $.ComponentSpec[] = [];

/**
 * @summary Returns a function that will decode an ASN.1 element into a(n) Signed
 * @function
 * @param {_Element} el The element being decoded.
 * @returns A function that will decode an ASN.1 element.
 */
export function _get_decoder_for_Signed<ToBeSigned>(
    _decode_ToBeSigned: $.ASN1Decoder<ToBeSigned>
): $.ASN1Decoder<Signed<ToBeSigned>> {
    return function (el: _Element): Signed<ToBeSigned> {
        let toBeSigned!: ToBeSigned;
        let signature!: BIT_STRING;
        let altSignature: OPTIONAL<BIT_STRING>;
        let _unrecognizedExtensionsList: _Element[] = [];
        const callbacks: $.DecodingMap = {
            toBeSigned: (_el: _Element): void => {
                toBeSigned = _decode_ToBeSigned(_el);
            },
            signature: (_el: _Element): void => {
                signature = $._decodeBitString(_el);
            },
            altSignature: (_el: _Element): void => {
                altSignature = $._decodeBitString(_el);
            },
        };
        $._parse_sequence(
            el,
            callbacks,
            _root_component_type_list_1_spec_for_Signed,
            _extension_additions_list_spec_for_Signed,
            _root_component_type_list_2_spec_for_Signed,
            (ext: _Element): void => {
                _unrecognizedExtensionsList.push(ext);
            }
        );
        return new Signed(
            toBeSigned,
            signature,
            altSignature,
            _unrecognizedExtensionsList
        );
    };
}

/**
 * @summary Returns a function that will encode a(n) Signed into an ASN.1 Element.
 * @function
 * @returns A function that will encode a(n) Signed as an ASN.1 element.
 */
export function _get_encoder_for_Signed<ToBeSigned>(
    _encode_ToBeSigned: $.ASN1Encoder<ToBeSigned>
): $.ASN1Encoder<Signed<ToBeSigned>> {
    return function (
        value: Signed<ToBeSigned>    ): _Element {
        const unrecognizedExtensions = value._unrecognizedExtensionsList;
        const components: _Element[] = new Array<_Element>(
            3 + (unrecognizedExtensions?.length ?? 0)
        );
        let componentIndex: number = 0;
        /* REQUIRED   */ components[componentIndex++] = _encode_ToBeSigned(
            value.toBeSigned,
            $.DER
        );
        /* REQUIRED   */ components[componentIndex++] = $._encodeBitString(
            value.signature,
            $.DER
        );
        /* IF_ABSENT  */ if (value.altSignature !== undefined) {
            components[componentIndex++] = $._encodeBitString(value.altSignature, $.DER);
        }
        if (unrecognizedExtensions) {
            for (let extensionIndex = 0; extensionIndex < unrecognizedExtensions.length; extensionIndex++) {
                components[componentIndex++] = unrecognizedExtensions[extensionIndex];
            }
        }
        components.length = componentIndex;
        return $._encodeSequence(components, $.DER);
    };
}

/* eslint-enable */
