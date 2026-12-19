/* eslint-disable */
import {
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type GeneralizedTime,
    type OPTIONAL,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type GeneralName,
    _decode_GeneralName,
    _encode_GeneralName,
} from "../CertificateExtensions/GeneralName.ta.mjs";
/**
 * @summary DeltaInformation
 * @description
 *
 * On a non-delta CRL: where dCRLs live (`deltaLocation`) and optional
 * `nextDelta` time. Always non-critical. Do not confuse with
 * `deltaCRLIndicator` (on the dCRL itself).
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * DeltaInformation ::= SEQUENCE {
 *   deltaLocation  GeneralName,
 *   nextDelta      GeneralizedTime OPTIONAL,
 *   ... }
 * ```
 *
 */
export class DeltaInformation {
    /**
     * @summary `deltaLocation`.
     * @public
     * @readonly
     */
    public readonly deltaLocation: GeneralName;
    /**
     * @summary `nextDelta`.
     * @public
     * @readonly
     */
    public readonly nextDelta?: OPTIONAL<GeneralizedTime>;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        deltaLocation: GeneralName,
        nextDelta?: OPTIONAL<GeneralizedTime>,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.deltaLocation = deltaLocation;
        this.nextDelta = nextDelta;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a DeltaInformation
     * @description
     *
     * This takes an `object` and converts it to a `DeltaInformation`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `DeltaInformation`.
     * @returns {DeltaInformation}
     */
    public static _from_object(
        _o: { [_K in keyof DeltaInformation]: DeltaInformation[_K] }
    ): DeltaInformation {
        return new DeltaInformation(
            _o.deltaLocation,
            _o.nextDelta,
            _o._unrecognizedExtensionsList
        );
    }
}

/**
 * @summary The Leading Root Component Types of DeltaInformation
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_DeltaInformation: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "deltaLocation",
        false,
        $.hasAnyTag
    ),
    new $.ComponentSpec(
        "nextDelta",
        true,
        $.hasTag(_TagClass.universal, 24)
    ),
];

/**
 * @summary The Trailing Root Component Types of DeltaInformation
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_DeltaInformation: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of DeltaInformation
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_DeltaInformation: $.ComponentSpec[] = [];

let _cached_decoder_for_DeltaInformation: $.ASN1Decoder<DeltaInformation> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) DeltaInformation
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {DeltaInformation} The decoded data structure.
 */
export function _decode_DeltaInformation(el: _Element): DeltaInformation {
    if (!_cached_decoder_for_DeltaInformation) {
        _cached_decoder_for_DeltaInformation = function (
            el: _Element
        ): DeltaInformation {
            let deltaLocation!: GeneralName;
            let nextDelta: OPTIONAL<GeneralizedTime>;
            let _unrecognizedExtensionsList: _Element[] = [];
            const callbacks: $.DecodingMap = {
                deltaLocation: (_el: _Element): void => {
                    deltaLocation = _decode_GeneralName(_el);
                },
                nextDelta: (_el: _Element): void => {
                    nextDelta = $._decodeGeneralizedTime(_el);
                },
            };
            $._parse_sequence(
                el,
                callbacks,
                _root_component_type_list_1_spec_for_DeltaInformation,
                _extension_additions_list_spec_for_DeltaInformation,
                _root_component_type_list_2_spec_for_DeltaInformation,
                (ext: _Element): void => {
                    _unrecognizedExtensionsList.push(ext);
                }
            );
            return new DeltaInformation(
                deltaLocation,
                nextDelta,
                _unrecognizedExtensionsList
            );
        };
    }
    return _cached_decoder_for_DeltaInformation(el);
}

let _cached_encoder_for_DeltaInformation: $.ASN1Encoder<DeltaInformation> | null = null;

/**
 * @summary Encodes a(n) DeltaInformation into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The DeltaInformation, encoded as an ASN.1 Element.
 */
export function _encode_DeltaInformation(
    value: DeltaInformation,
    elGetter: $.ASN1Encoder<DeltaInformation>
): _Element {
    if (!_cached_encoder_for_DeltaInformation) {
        _cached_encoder_for_DeltaInformation = function (
            value: DeltaInformation        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = _encode_GeneralName(
                value.deltaLocation,
                $.DER
            );
            /* IF_ABSENT  */ if (value.nextDelta !== undefined) {
                components[componentIndex++] = $._encodeGeneralizedTime(
                    value.nextDelta,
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
    return _cached_encoder_for_DeltaInformation(value, elGetter);
}


/* eslint-enable */
