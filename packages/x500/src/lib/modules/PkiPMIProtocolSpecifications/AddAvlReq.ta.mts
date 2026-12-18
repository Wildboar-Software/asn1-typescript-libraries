/* eslint-disable */
import {
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type GeneralizedTime,
    type OPTIONAL,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type CertAVL,
    _decode_CertAVL,
    _encode_CertAVL,
} from "../AuthenticationFramework/CertAVL.ta.mjs";
import {
    type AVMPsequence,
    _decode_AVMPsequence,
    _encode_AVMPsequence,
} from "../PkiPMIProtocolSpecifications/AVMPsequence.ta.mjs";
import {
    type AVMPversion,
    AVMPversion_v1 /* IMPORTED_LONG_ENUMERATION_ITEM */,
    _decode_AVMPversion,
    _encode_AVMPversion,
    _enum_for_AVMPversion,
} from "../PkiPMIProtocolSpecifications/AVMPversion.ta.mjs";
import {
    AVMPcommonComponents,
    _root_component_type_list_1_spec_for_AVMPcommonComponents,
} from "../PkiPMIProtocolSpecifications/AVMPcommonComponents.ta.mjs";

/**
 * @summary AddAvlReq
 * @description
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * AddAvlReq ::= SEQUENCE {
 *   COMPONENTS OF AVMPcommonComponents,
 *   certlist      CertAVL,
 *   ... }
 * ```
 *
 */
export class AddAvlReq implements AVMPcommonComponents {
    /**
     * @summary `version`.
     * @public
     * @readonly
     */
    public readonly version: OPTIONAL<AVMPversion>; /* REPLICATED_COMPONENT */
    /**
     * @summary `timeStamp`.
     * @public
     * @readonly
     */
    public readonly timeStamp: GeneralizedTime; /* REPLICATED_COMPONENT */
    /**
     * @summary `sequence`.
     * @public
     * @readonly
     */
    public readonly sequence: AVMPsequence; /* REPLICATED_COMPONENT */
    /**
     * @summary `certlist`.
     * @public
     * @readonly
     */
    public readonly certlist: CertAVL;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        version: OPTIONAL<AVMPversion>,
        timeStamp: GeneralizedTime,
        sequence: AVMPsequence,
        certlist: CertAVL,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.version = version;
        this.timeStamp = timeStamp;
        this.sequence = sequence;
        this.certlist = certlist;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a AddAvlReq
     * @description
     *
     * This takes an `object` and converts it to a `AddAvlReq`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `AddAvlReq`.
     * @returns {AddAvlReq}
     */
    public static _from_object(
        _o: { [_K in keyof AddAvlReq]: AddAvlReq[_K] }
    ): AddAvlReq {
        return new AddAvlReq(
            _o.version,
            _o.timeStamp,
            _o.sequence,
            _o.certlist,
            _o._unrecognizedExtensionsList
        );
    }

    /**
     * @summary Getter that returns the default value for `version`.
     * @public
     * @static
     * @method
     */
    public static get _default_value_for_version(): AVMPversion {
        return AVMPversion_v1;
    }
    /**
     * @summary The enum used as the type of the component `version`
     * @public
     * @static
     */

    public static _enum_for_version: typeof _enum_for_AVMPversion = _enum_for_AVMPversion;
}

/**
 * @summary The Leading Root Component Types of AddAvlReq
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_AddAvlReq: $.ComponentSpec[] = [
    ..._root_component_type_list_1_spec_for_AVMPcommonComponents,
    new $.ComponentSpec(
        "certlist",
        false,
        $.hasTag(_TagClass.universal, 16)
    ),
];

/**
 * @summary The Trailing Root Component Types of AddAvlReq
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_AddAvlReq: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of AddAvlReq
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_AddAvlReq: $.ComponentSpec[] = [];

let _cached_decoder_for_AddAvlReq: $.ASN1Decoder<AddAvlReq> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) AddAvlReq
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {AddAvlReq} The decoded data structure.
 */
export function _decode_AddAvlReq(el: _Element): AddAvlReq {
    if (!_cached_decoder_for_AddAvlReq) {
        _cached_decoder_for_AddAvlReq = function (el: _Element): AddAvlReq {
            let version: OPTIONAL<AVMPversion> =
                AddAvlReq._default_value_for_version;
            let timeStamp!: GeneralizedTime;
            let sequence!: AVMPsequence;
            let certlist!: CertAVL;
            let _unrecognizedExtensionsList: _Element[] = [];
            const callbacks: $.DecodingMap = {
                version: (_el: _Element): void => {
                    version = _decode_AVMPversion(_el);
                },
                timeStamp: (_el: _Element): void => {
                    timeStamp = $._decodeGeneralizedTime(_el);
                },
                sequence: (_el: _Element): void => {
                    sequence = _decode_AVMPsequence(_el);
                },
                certlist: (_el: _Element): void => {
                    certlist = _decode_CertAVL(_el);
                },
            };
            $._parse_sequence(
                el,
                callbacks,
                _root_component_type_list_1_spec_for_AddAvlReq,
                _extension_additions_list_spec_for_AddAvlReq,
                _root_component_type_list_2_spec_for_AddAvlReq,
                (ext: _Element): void => {
                    _unrecognizedExtensionsList.push(ext);
                }
            );
            return new AddAvlReq(
                version,
                timeStamp,
                sequence,
                certlist,
                _unrecognizedExtensionsList
            );
        };
    }
    return _cached_decoder_for_AddAvlReq(el);
}

let _cached_encoder_for_AddAvlReq: $.ASN1Encoder<AddAvlReq> | null = null;

/**
 * @summary Encodes a(n) AddAvlReq into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The AddAvlReq, encoded as an ASN.1 Element.
 */
export function _encode_AddAvlReq(
    value: AddAvlReq,
    elGetter: $.ASN1Encoder<AddAvlReq>
): _Element {
    if (!_cached_encoder_for_AddAvlReq) {
        _cached_encoder_for_AddAvlReq = function (
            value: AddAvlReq        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                4 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* IF_DEFAULT */ if (
                value.version !== undefined
                && !$.deepEq(
                    value.version,
                    AddAvlReq._default_value_for_version
                )
            ) {
                components[componentIndex++] = _encode_AVMPversion(value.version, $.DER);
            }
            /* REQUIRED   */ components[componentIndex++] = $._encodeGeneralizedTime(
                value.timeStamp,
                $.DER
            );
            /* REQUIRED   */ components[componentIndex++] = _encode_AVMPsequence(
                value.sequence,
                $.DER
            );
            /* REQUIRED   */ components[componentIndex++] = _encode_CertAVL(
                value.certlist,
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
    return _cached_encoder_for_AddAvlReq(value, elGetter);
}


/* eslint-enable */
