/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type CertPolicyId,
    _decode_CertPolicyId,
    _encode_CertPolicyId,
} from "../CertificateExtensions/CertPolicyId.ta.mjs";

/**
 * JSON Encoding Rules encoding of {@link PolicyMappingsSyntax_Item}.
 */
export type PolicyMappingsSyntax_ItemJSON = {
    issuerDomainPolicy: string;
    subjectDomainPolicy: string;
};
/**
 * @summary PolicyMappingsSyntax_Item
 * @description
 *
 * One mapping: issuerDomainPolicy (this CA's domain) ->
 * subjectDomainPolicy (subject CA's domain). Do not map to or from
 * `anyPolicy`. Direction is issuer-policy to subject-policy.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * PolicyMappingsSyntax-Item ::= SEQUENCE { -- REMOVED_FROM_UNNESTING -- }
 * ```
 *
 */
export class PolicyMappingsSyntax_Item {
    /**
     * @summary `issuerDomainPolicy`.
     * @description
     *
     * Policy in this CA's domain; maps to subjectDomainPolicy. Not
     * anyPolicy.
     *
     * @public
     * @readonly
     */
    public readonly issuerDomainPolicy: CertPolicyId;
    /**
     * @summary `subjectDomainPolicy`.
     * @description
     *
     * Equivalent policy in the subject CA's domain. Not anyPolicy.
     *
     * @public
     * @readonly
     */
    public readonly subjectDomainPolicy: CertPolicyId;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        issuerDomainPolicy: CertPolicyId,
        subjectDomainPolicy: CertPolicyId,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.issuerDomainPolicy = issuerDomainPolicy;
        this.subjectDomainPolicy = subjectDomainPolicy;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a PolicyMappingsSyntax_Item
     * @description
     *
     * This takes an `object` and converts it to a `PolicyMappingsSyntax_Item`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `PolicyMappingsSyntax_Item`.
     * @returns {PolicyMappingsSyntax_Item}
     */
    public static _from_object(
        _o:
            {
                [_K in keyof PolicyMappingsSyntax_Item]: PolicyMappingsSyntax_Item[_K];
            }
    ): PolicyMappingsSyntax_Item {
        return new PolicyMappingsSyntax_Item(
            _o.issuerDomainPolicy,
            _o.subjectDomainPolicy,
            _o._unrecognizedExtensionsList
        );
    }

    /**
     * @summary Issuer-domain policy mapped to subject-domain policy
     * @description
     *
     * Dotted-decimal object identifiers, `issuer->subject`. Unrecognized
     * extensions are omitted.
     *
     * @returns The mapping
     * @function
     * @public
     */
    public toString(): string {
        return `${this.issuerDomainPolicy.toString()}->${this.subjectDomainPolicy.toString()}`;
    }

    /**
     * @summary Convert this mapping to a JSON encoding loosely following ITU-T X.697 (JER)
     * @description
     *
     * Object identifiers are dotted-decimal strings. Unrecognized
     * extensions are not represented.
     *
     * @returns The JSON Encoding Rules encoding of this value
     * @function
     * @public
     */
    public toJSON(): PolicyMappingsSyntax_ItemJSON {
        return {
            issuerDomainPolicy: this.issuerDomainPolicy.toJSON(),
            subjectDomainPolicy: this.subjectDomainPolicy.toJSON(),
        };
    }
}

/**
 * @summary The Leading Root Component Types of PolicyMappingsSyntax_Item
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_PolicyMappingsSyntax_Item: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "issuerDomainPolicy",
        false,
        $.hasTag(_TagClass.universal, 6)
    ),
    new $.ComponentSpec(
        "subjectDomainPolicy",
        false,
        $.hasTag(_TagClass.universal, 6)
    ),
];

/**
 * @summary The Trailing Root Component Types of PolicyMappingsSyntax_Item
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_PolicyMappingsSyntax_Item: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of PolicyMappingsSyntax_Item
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_PolicyMappingsSyntax_Item: $.ComponentSpec[] = [];

let _cached_decoder_for_PolicyMappingsSyntax_Item: $.ASN1Decoder<PolicyMappingsSyntax_Item> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) PolicyMappingsSyntax_Item
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {PolicyMappingsSyntax_Item} The decoded data structure.
 */
export function _decode_PolicyMappingsSyntax_Item(el: _Element): PolicyMappingsSyntax_Item {
    if (!_cached_decoder_for_PolicyMappingsSyntax_Item) {
        _cached_decoder_for_PolicyMappingsSyntax_Item = function (
            el: _Element
        ): PolicyMappingsSyntax_Item {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 2) {
                throw new _ConstructionError(
                    "PolicyMappingsSyntax-Item contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "issuerDomainPolicy";
            sequence[1].name = "subjectDomainPolicy";
            let issuerDomainPolicy!: CertPolicyId;
            let subjectDomainPolicy!: CertPolicyId;
            issuerDomainPolicy = _decode_CertPolicyId(sequence[0]);
            subjectDomainPolicy = _decode_CertPolicyId(sequence[1]);
            return new PolicyMappingsSyntax_Item(
                issuerDomainPolicy,
                subjectDomainPolicy,
                sequence.slice(2)
            );
        };
    }
    return _cached_decoder_for_PolicyMappingsSyntax_Item(el);
}

let _cached_encoder_for_PolicyMappingsSyntax_Item: $.ASN1Encoder<PolicyMappingsSyntax_Item> | null = null;

/**
 * @summary Encodes a(n) PolicyMappingsSyntax_Item into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The PolicyMappingsSyntax_Item, encoded as an ASN.1 Element.
 */
export function _encode_PolicyMappingsSyntax_Item(
    value: PolicyMappingsSyntax_Item,
    elGetter: $.ASN1Encoder<PolicyMappingsSyntax_Item>
): _Element {
    if (!_cached_encoder_for_PolicyMappingsSyntax_Item) {
        _cached_encoder_for_PolicyMappingsSyntax_Item = function (
            value: PolicyMappingsSyntax_Item        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = _encode_CertPolicyId(
                value.issuerDomainPolicy,
                $.DER
            );
            /* REQUIRED   */ components[componentIndex++] = _encode_CertPolicyId(
                value.subjectDomainPolicy,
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
    return _cached_encoder_for_PolicyMappingsSyntax_Item(value, elGetter);
}


/* eslint-enable */
