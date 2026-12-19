/* eslint-disable */
import {
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type OPTIONAL,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type Certificate,
    _decode_Certificate,
    _encode_Certificate,
} from "../AuthenticationFramework/Certificate.ta.mjs";
import {
    type ForwardCertificationPath,
    _decode_ForwardCertificationPath,
    _encode_ForwardCertificationPath,
} from "../AuthenticationFramework/ForwardCertificationPath.ta.mjs";
/**
 * @summary Certificates
 * @description
 *
 * End-entity `userCertificate` plus optional {@link ForwardCertificationPath}
 * toward a trust anchor.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * Certificates ::= SEQUENCE {
 *   userCertificate    Certificate,
 *   certificationPath  ForwardCertificationPath OPTIONAL,
 *   ... }
 * ```
 *
 */
export class Certificates {
    /**
     * @summary `userCertificate`.
     * @public
     * @readonly
     */
    public readonly userCertificate: Certificate;
    /**
     * @summary `certificationPath`.
     * @public
     * @readonly
     */
    public readonly certificationPath?: OPTIONAL<ForwardCertificationPath>;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        userCertificate: Certificate,
        certificationPath?: OPTIONAL<ForwardCertificationPath>,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.userCertificate = userCertificate;
        this.certificationPath = certificationPath;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a Certificates
     * @description
     *
     * This takes an `object` and converts it to a `Certificates`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `Certificates`.
     * @returns {Certificates}
     */
    public static _from_object(
        _o: { [_K in keyof Certificates]: Certificates[_K] }
    ): Certificates {
        return new Certificates(
            _o.userCertificate,
            _o.certificationPath,
            _o._unrecognizedExtensionsList
        );
    }
}

/**
 * @summary The Leading Root Component Types of Certificates
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_Certificates: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "userCertificate",
        false,
        $.hasTag(_TagClass.universal, 16)
    ),
    new $.ComponentSpec(
        "certificationPath",
        true,
        $.hasTag(_TagClass.universal, 16)
    ),
];

/**
 * @summary The Trailing Root Component Types of Certificates
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_Certificates: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of Certificates
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_Certificates: $.ComponentSpec[] = [];

let _cached_decoder_for_Certificates: $.ASN1Decoder<Certificates> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) Certificates
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {Certificates} The decoded data structure.
 */
export function _decode_Certificates(el: _Element): Certificates {
    if (!_cached_decoder_for_Certificates) {
        _cached_decoder_for_Certificates = function (
            el: _Element
        ): Certificates {
            let userCertificate!: Certificate;
            let certificationPath: OPTIONAL<ForwardCertificationPath>;
            let _unrecognizedExtensionsList: _Element[] = [];
            const callbacks: $.DecodingMap = {
                userCertificate: (_el: _Element): void => {
                    userCertificate = _decode_Certificate(_el);
                },
                certificationPath: (_el: _Element): void => {
                    certificationPath = _decode_ForwardCertificationPath(_el);
                },
            };
            $._parse_sequence(
                el,
                callbacks,
                _root_component_type_list_1_spec_for_Certificates,
                _extension_additions_list_spec_for_Certificates,
                _root_component_type_list_2_spec_for_Certificates,
                (ext: _Element): void => {
                    _unrecognizedExtensionsList.push(ext);
                }
            );
            return new Certificates(
                userCertificate,
                certificationPath,
                _unrecognizedExtensionsList
            );
        };
    }
    return _cached_decoder_for_Certificates(el);
}

let _cached_encoder_for_Certificates: $.ASN1Encoder<Certificates> | null = null;

/**
 * @summary Encodes a(n) Certificates into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The Certificates, encoded as an ASN.1 Element.
 */
export function _encode_Certificates(
    value: Certificates,
    elGetter: $.ASN1Encoder<Certificates>
): _Element {
    if (!_cached_encoder_for_Certificates) {
        _cached_encoder_for_Certificates = function (
            value: Certificates        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = _encode_Certificate(
                value.userCertificate,
                $.DER
            );
            /* IF_ABSENT  */ if (value.certificationPath !== undefined) {
                components[componentIndex++] = _encode_ForwardCertificationPath(
                    value.certificationPath,
                    $.DER
                );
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
    return _cached_encoder_for_Certificates(value, elGetter);
}


/* eslint-enable */
