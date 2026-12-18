/* eslint-disable */
import {
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type OPTIONAL,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type AVIHash,
    _decode_AVIHash,
    _encode_AVIHash,
} from "../EnhancedSecurity/AVIHash.ta.mjs";
import {
    type Signer,
    _decode_Signer,
    _encode_Signer,
} from "../EnhancedSecurity/Signer.ta.mjs";
/**
 * @summary AttributeValueIntegrityInfoContent
 * @description
 *
 * SEQUENCE: optional `signer` then `aVIHash` ({@link AVIHash} over
 * {@link AttributeTypeValueContexts}, including other contexts).
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * AttributeValueIntegrityInfoContent ::= SEQUENCE {
 *   signer   Signer OPTIONAL, -- Authority or data originators name
 *   aVIHash  AVIHash,         -- Hash value of protected attribute
 *   ... }
 * ```
 *
 */
export class AttributeValueIntegrityInfoContent {
    /**
     * @summary `signer`.
     * @public
     * @readonly
     */
    public readonly signer: OPTIONAL<Signer>;
    /**
     * @summary `aVIHash`.
     * @public
     * @readonly
     */
    public readonly aVIHash: AVIHash;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        signer: OPTIONAL<Signer>,
        aVIHash: AVIHash,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.signer = signer;
        this.aVIHash = aVIHash;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a AttributeValueIntegrityInfoContent
     * @description
     *
     * This takes an `object` and converts it to a `AttributeValueIntegrityInfoContent`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `AttributeValueIntegrityInfoContent`.
     * @returns {AttributeValueIntegrityInfoContent}
     */
    public static _from_object(
        _o:
            {
                [_K in keyof AttributeValueIntegrityInfoContent]: AttributeValueIntegrityInfoContent[_K];
            }
    ): AttributeValueIntegrityInfoContent {
        return new AttributeValueIntegrityInfoContent(
            _o.signer,
            _o.aVIHash,
            _o._unrecognizedExtensionsList
        );
    }
}

/**
 * @summary The Leading Root Component Types of AttributeValueIntegrityInfoContent
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_AttributeValueIntegrityInfoContent: $.ComponentSpec[] = [
    new $.ComponentSpec("signer", true, $.not($.hasTag(_TagClass.universal, 16))),
    new $.ComponentSpec(
        "aVIHash",
        false,
        $.hasTag(_TagClass.universal, 16)
    ),
];

/**
 * @summary The Trailing Root Component Types of AttributeValueIntegrityInfoContent
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_AttributeValueIntegrityInfoContent: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of AttributeValueIntegrityInfoContent
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_AttributeValueIntegrityInfoContent: $.ComponentSpec[] = [];

let _cached_decoder_for_AttributeValueIntegrityInfoContent: $.ASN1Decoder<AttributeValueIntegrityInfoContent> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) AttributeValueIntegrityInfoContent
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {AttributeValueIntegrityInfoContent} The decoded data structure.
 */
export function _decode_AttributeValueIntegrityInfoContent(el: _Element): AttributeValueIntegrityInfoContent {
    if (!_cached_decoder_for_AttributeValueIntegrityInfoContent) {
        _cached_decoder_for_AttributeValueIntegrityInfoContent = function (
            el: _Element
        ): AttributeValueIntegrityInfoContent {
            let signer: OPTIONAL<Signer>;
            let aVIHash!: AVIHash;
            let _unrecognizedExtensionsList: _Element[] = [];
            const callbacks: $.DecodingMap = {
                signer: (_el: _Element): void => {
                    signer = _decode_Signer(_el);
                },
                aVIHash: (_el: _Element): void => {
                    aVIHash = _decode_AVIHash(_el);
                },
            };
            $._parse_sequence(
                el,
                callbacks,
                _root_component_type_list_1_spec_for_AttributeValueIntegrityInfoContent,
                _extension_additions_list_spec_for_AttributeValueIntegrityInfoContent,
                _root_component_type_list_2_spec_for_AttributeValueIntegrityInfoContent,
                (ext: _Element): void => {
                    _unrecognizedExtensionsList.push(ext);
                }
            );
            return new AttributeValueIntegrityInfoContent(
                signer,
                aVIHash,
                _unrecognizedExtensionsList
            );
        };
    }
    return _cached_decoder_for_AttributeValueIntegrityInfoContent(el);
}

let _cached_encoder_for_AttributeValueIntegrityInfoContent: $.ASN1Encoder<AttributeValueIntegrityInfoContent> | null = null;

/**
 * @summary Encodes a(n) AttributeValueIntegrityInfoContent into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The AttributeValueIntegrityInfoContent, encoded as an ASN.1 Element.
 */
export function _encode_AttributeValueIntegrityInfoContent(
    value: AttributeValueIntegrityInfoContent,
    elGetter: $.ASN1Encoder<AttributeValueIntegrityInfoContent>
): _Element {
    if (!_cached_encoder_for_AttributeValueIntegrityInfoContent) {
        _cached_encoder_for_AttributeValueIntegrityInfoContent = function (
            value: AttributeValueIntegrityInfoContent        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* IF_ABSENT  */ if (value.signer !== undefined) {
                components[componentIndex++] = _encode_Signer(value.signer, $.DER);
            }
            /* REQUIRED   */ components[componentIndex++] = _encode_AVIHash(
                value.aVIHash,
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
    return _cached_encoder_for_AttributeValueIntegrityInfoContent(
        value,
        elGetter
    );
}


/* eslint-enable */
