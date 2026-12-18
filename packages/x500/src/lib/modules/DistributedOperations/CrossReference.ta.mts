/* eslint-disable */
import { ASN1Element as _Element, ASN1TagClass as _TagClass } from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    AccessPointInformation,
    _decode_AccessPointInformation,
    _encode_AccessPointInformation,
} from "../DistributedOperations/AccessPointInformation.ta.mjs";
import {
    type DistinguishedName,
    _decode_DistinguishedName,
    _encode_DistinguishedName,
} from "../InformationFramework/DistinguishedName.ta.mjs";
/**
 * @summary CrossReference
 * @description
 *
 * `contextPrefix` plus `accessPoint` for a matched naming context.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * CrossReference ::= SET {
 *   contextPrefix  [0]  DistinguishedName,
 *   accessPoint    [1]  AccessPointInformation,
 *   ... }
 * ```
 *
 */
export class CrossReference {
    /**
     * @summary `contextPrefix`.
     * @description
     *
     * Naming-context prefix that matched.
     *
     * @public
     * @readonly
     */
    public readonly contextPrefix: DistinguishedName;
    /**
     * @summary `accessPoint`.
     * @description
     *
     * AccessPointInformation for that context.
     *
     * @public
     * @readonly
     */
    public readonly accessPoint: AccessPointInformation;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        contextPrefix: DistinguishedName,
        accessPoint: AccessPointInformation,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.contextPrefix = contextPrefix;
        this.accessPoint = accessPoint;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a CrossReference
     * @description
     *
     * This takes an `object` and converts it to a `CrossReference`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `CrossReference`.
     * @returns {CrossReference}
     */
    public static _from_object(
        _o: { [_K in keyof CrossReference]: CrossReference[_K] }
    ): CrossReference {
        return new CrossReference(
            _o.contextPrefix,
            _o.accessPoint,
            _o._unrecognizedExtensionsList
        );
    }
}

/**
 * @summary The Leading Root Component Types of CrossReference
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_CrossReference: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "contextPrefix",
        false,
        $.hasTag(_TagClass.context, 0)
    ),
    new $.ComponentSpec(
        "accessPoint",
        false,
        $.hasTag(_TagClass.context, 1)
    ),
];

/**
 * @summary The Trailing Root Component Types of CrossReference
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_CrossReference: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of CrossReference
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_CrossReference: $.ComponentSpec[] = [];

let _cached_decoder_for_CrossReference: $.ASN1Decoder<CrossReference> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) CrossReference
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {CrossReference} The decoded data structure.
 */
export function _decode_CrossReference(el: _Element): CrossReference {
    if (!_cached_decoder_for_CrossReference) {
        _cached_decoder_for_CrossReference = function (
            el: _Element
        ): CrossReference {
            /* START_OF_SET_COMPONENT_DECLARATIONS */
            let contextPrefix!: DistinguishedName;
            let accessPoint!: AccessPointInformation;
            let _unrecognizedExtensionsList: _Element[] = [];
            /* END_OF_SET_COMPONENT_DECLARATIONS */
            const callbacks: $.DecodingMap = {
                contextPrefix: (_el: _Element): void => {
                    contextPrefix = $._decode_explicit<DistinguishedName>(
                        () => _decode_DistinguishedName
                    )(_el);
                },
                accessPoint: (_el: _Element): void => {
                    accessPoint = $._decode_explicit<AccessPointInformation>(
                        () => _decode_AccessPointInformation
                    )(_el);
                },
            };
            $._parse_set(
                el,
                callbacks,
                _root_component_type_list_1_spec_for_CrossReference,
                _extension_additions_list_spec_for_CrossReference,
                _root_component_type_list_2_spec_for_CrossReference,
                (ext: _Element): void => {
                    _unrecognizedExtensionsList.push(ext);
                }
            );
            return new CrossReference(
                /* SET_CONSTRUCTOR_CALL */ contextPrefix,
                accessPoint,
                _unrecognizedExtensionsList
            );
        };
    }
    return _cached_decoder_for_CrossReference(el);
}

let _cached_encoder_for_CrossReference: $.ASN1Encoder<CrossReference> | null = null;

/**
 * @summary Encodes a(n) CrossReference into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The CrossReference, encoded as an ASN.1 Element.
 */
export function _encode_CrossReference(
    value: CrossReference,
    elGetter: $.ASN1Encoder<CrossReference>
): _Element {
    if (!_cached_encoder_for_CrossReference) {
        _cached_encoder_for_CrossReference = function (
            value: CrossReference        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = $._encode_explicit(
                _TagClass.context,
                0,
                () => _encode_DistinguishedName,
                $.DER
            )(value.contextPrefix, $.DER);
            /* REQUIRED   */ components[componentIndex++] = $._encode_explicit(
                _TagClass.context,
                1,
                () => _encode_AccessPointInformation,
                $.DER
            )(value.accessPoint, $.DER);
            if (unrecognizedExtensions) {
                for (let extensionIndex = 0; extensionIndex < unrecognizedExtensions.length; extensionIndex++) {
                    components[componentIndex++] = unrecognizedExtensions[extensionIndex];
                }
            }
            components.length = componentIndex;
            return $._encodeSet(components, $.DER);
        };
    }
    return _cached_encoder_for_CrossReference(value, elGetter);
}


/* eslint-enable */
