/* eslint-disable */
import {
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type OPTIONAL,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type CRLReason,
    _decode_CRLReason,
    _encode_CRLReason,
    _enum_for_CRLReason,
} from "../CertificateExtensions/CRLReason.ta.mjs";
import {
    type HoldInstruction,
    _decode_HoldInstruction,
    _encode_HoldInstruction,
} from "../CertificateExtensions/HoldInstruction.ta.mjs";
/**
 * @summary ReasonInfo
 * @description
 *
 * Revocation reason plus optional hold instruction. `holdInstructionCode`
 * only when reason is `certificateHold`; omit when converting a hold to a
 * final revocation.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * ReasonInfo ::= SEQUENCE {
 *   reasonCode           CRLReason,
 *   holdInstructionCode  HoldInstruction OPTIONAL,
 *   ... }
 * ```
 *
 */
export class ReasonInfo {
    /**
     * @summary `reasonCode`.
     * @public
     * @readonly
     */
    public readonly reasonCode: CRLReason;
    /**
     * @summary `holdInstructionCode`.
     * @description
     *
     * Only with CRLReason certificateHold.
     *
     * @public
     * @readonly
     */
    public readonly holdInstructionCode?: OPTIONAL<HoldInstruction>;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        reasonCode: CRLReason,
        holdInstructionCode?: OPTIONAL<HoldInstruction>,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.reasonCode = reasonCode;
        this.holdInstructionCode = holdInstructionCode;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a ReasonInfo
     * @description
     *
     * This takes an `object` and converts it to a `ReasonInfo`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `ReasonInfo`.
     * @returns {ReasonInfo}
     */
    public static _from_object(
        _o: { [_K in keyof ReasonInfo]: ReasonInfo[_K] }
    ): ReasonInfo {
        return new ReasonInfo(
            _o.reasonCode,
            _o.holdInstructionCode,
            _o._unrecognizedExtensionsList
        );
    }

    /**
     * @summary The enum used as the type of the component `reasonCode`
     * @public
     * @static
     */

    public static _enum_for_reasonCode: typeof _enum_for_CRLReason = _enum_for_CRLReason;
}

/**
 * @summary The Leading Root Component Types of ReasonInfo
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_ReasonInfo: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "reasonCode",
        false,
        $.hasTag(_TagClass.universal, 10)
    ),
    new $.ComponentSpec(
        "holdInstructionCode",
        true,
        $.hasTag(_TagClass.universal, 6)
    ),
];

/**
 * @summary The Trailing Root Component Types of ReasonInfo
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_ReasonInfo: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of ReasonInfo
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_ReasonInfo: $.ComponentSpec[] = [];

let _cached_decoder_for_ReasonInfo: $.ASN1Decoder<ReasonInfo> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) ReasonInfo
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {ReasonInfo} The decoded data structure.
 */
export function _decode_ReasonInfo(el: _Element): ReasonInfo {
    if (!_cached_decoder_for_ReasonInfo) {
        _cached_decoder_for_ReasonInfo = function (el: _Element): ReasonInfo {
            let reasonCode!: CRLReason;
            let holdInstructionCode: OPTIONAL<HoldInstruction>;
            let _unrecognizedExtensionsList: _Element[] = [];
            const callbacks: $.DecodingMap = {
                reasonCode: (_el: _Element): void => {
                    reasonCode = _decode_CRLReason(_el);
                },
                holdInstructionCode: (_el: _Element): void => {
                    holdInstructionCode = _decode_HoldInstruction(_el);
                },
            };
            $._parse_sequence(
                el,
                callbacks,
                _root_component_type_list_1_spec_for_ReasonInfo,
                _extension_additions_list_spec_for_ReasonInfo,
                _root_component_type_list_2_spec_for_ReasonInfo,
                (ext: _Element): void => {
                    _unrecognizedExtensionsList.push(ext);
                }
            );
            return new ReasonInfo(
                reasonCode,
                holdInstructionCode,
                _unrecognizedExtensionsList
            );
        };
    }
    return _cached_decoder_for_ReasonInfo(el);
}

let _cached_encoder_for_ReasonInfo: $.ASN1Encoder<ReasonInfo> | null = null;

/**
 * @summary Encodes a(n) ReasonInfo into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The ReasonInfo, encoded as an ASN.1 Element.
 */
export function _encode_ReasonInfo(
    value: ReasonInfo,
    elGetter: $.ASN1Encoder<ReasonInfo>
): _Element {
    if (!_cached_encoder_for_ReasonInfo) {
        _cached_encoder_for_ReasonInfo = function (
            value: ReasonInfo        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = _encode_CRLReason(
                value.reasonCode,
                $.DER
            );
            /* IF_ABSENT  */ if (value.holdInstructionCode !== undefined) {
                components[componentIndex++] = _encode_HoldInstruction(
                    value.holdInstructionCode,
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
    return _cached_encoder_for_ReasonInfo(value, elGetter);
}


/* eslint-enable */
