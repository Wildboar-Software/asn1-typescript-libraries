/* eslint-disable */
import {
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type OPTIONAL,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type CertPolicyId,
    _decode_CertPolicyId,
    _encode_CertPolicyId,
} from "../CertificateExtensions/CertPolicyId.ta.mjs";
import {
    PolicyQualifierInfo,
    _decode_PolicyQualifierInfo,
    _encode_PolicyQualifierInfo,
} from "../CertificateExtensions/PolicyQualifierInfo.ta.mjs";
/**
 * @summary PolicyInformation
 * @description
 *
 * One policy OID plus optional SEQUENCE SIZE (1..MAX) of qualifiers (empty
 * qualifier SEQUENCE not allowed if present). Qualifiers do not change
 * policy identity. `anyPolicy` should not have qualifiers.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * PolicyInformation ::= SEQUENCE {
 *   policyIdentifier  CertPolicyId,
 *   policyQualifiers  SEQUENCE SIZE (1..MAX) OF PolicyQualifierInfo OPTIONAL,
 *   ... }
 * ```
 *
 */
export class PolicyInformation {
    /**
     * @summary `policyIdentifier`.
     * @public
     * @readonly
     */
    public readonly policyIdentifier: CertPolicyId;
    /**
     * @summary `policyQualifiers`.
     * @description
     *
     * SIZE (1..MAX) if present. Do not change policy identity. Avoid on
     * anyPolicy.
     *
     * @public
     * @readonly
     */
    public readonly policyQualifiers?: OPTIONAL<PolicyQualifierInfo[]>;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        policyIdentifier: CertPolicyId,
        policyQualifiers?: OPTIONAL<PolicyQualifierInfo[]>,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.policyIdentifier = policyIdentifier;
        this.policyQualifiers = policyQualifiers;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a PolicyInformation
     * @description
     *
     * This takes an `object` and converts it to a `PolicyInformation`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `PolicyInformation`.
     * @returns {PolicyInformation}
     */
    public static _from_object(
        _o: { [_K in keyof PolicyInformation]: PolicyInformation[_K] }
    ): PolicyInformation {
        return new PolicyInformation(
            _o.policyIdentifier,
            _o.policyQualifiers,
            _o._unrecognizedExtensionsList
        );
    }
}

/**
 * @summary The Leading Root Component Types of PolicyInformation
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_PolicyInformation: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "policyIdentifier",
        false,
        $.hasTag(_TagClass.universal, 6)
    ),
    new $.ComponentSpec(
        "policyQualifiers",
        true,
        $.hasTag(_TagClass.universal, 16)
    ),
];

/**
 * @summary The Trailing Root Component Types of PolicyInformation
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_PolicyInformation: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of PolicyInformation
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_PolicyInformation: $.ComponentSpec[] = [];

let _cached_decoder_for_PolicyInformation: $.ASN1Decoder<PolicyInformation> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) PolicyInformation
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {PolicyInformation} The decoded data structure.
 */
export function _decode_PolicyInformation(el: _Element): PolicyInformation {
    if (!_cached_decoder_for_PolicyInformation) {
        _cached_decoder_for_PolicyInformation = function (
            el: _Element
        ): PolicyInformation {
            let policyIdentifier!: CertPolicyId;
            let policyQualifiers: OPTIONAL<PolicyQualifierInfo[]>;
            let _unrecognizedExtensionsList: _Element[] = [];
            const callbacks: $.DecodingMap = {
                policyIdentifier: (_el: _Element): void => {
                    policyIdentifier = _decode_CertPolicyId(_el);
                },
                policyQualifiers: (_el: _Element): void => {
                    policyQualifiers = $._decodeSequenceOf<PolicyQualifierInfo>(
                        () => _decode_PolicyQualifierInfo
                    )(_el);
                },
            };
            $._parse_sequence(
                el,
                callbacks,
                _root_component_type_list_1_spec_for_PolicyInformation,
                _extension_additions_list_spec_for_PolicyInformation,
                _root_component_type_list_2_spec_for_PolicyInformation,
                (ext: _Element): void => {
                    _unrecognizedExtensionsList.push(ext);
                }
            );
            return new PolicyInformation(
                policyIdentifier,
                policyQualifiers,
                _unrecognizedExtensionsList
            );
        };
    }
    return _cached_decoder_for_PolicyInformation(el);
}

let _cached_encoder_for_PolicyInformation: $.ASN1Encoder<PolicyInformation> | null = null;

/**
 * @summary Encodes a(n) PolicyInformation into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The PolicyInformation, encoded as an ASN.1 Element.
 */
export function _encode_PolicyInformation(
    value: PolicyInformation,
    elGetter: $.ASN1Encoder<PolicyInformation>
): _Element {
    if (!_cached_encoder_for_PolicyInformation) {
        _cached_encoder_for_PolicyInformation = function (
            value: PolicyInformation        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = _encode_CertPolicyId(
                value.policyIdentifier,
                $.DER
            );
            /* IF_ABSENT  */ if (value.policyQualifiers !== undefined) {
                components[componentIndex++] = $._encodeSequenceOf<PolicyQualifierInfo>(
                    () => _encode_PolicyQualifierInfo,
                    $.DER
                )(value.policyQualifiers, $.DER);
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
    return _cached_encoder_for_PolicyInformation(value, elGetter);
}


/* eslint-enable */
