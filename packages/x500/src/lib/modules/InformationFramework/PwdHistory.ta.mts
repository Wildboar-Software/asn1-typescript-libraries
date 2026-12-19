/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type GeneralizedTime,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";

/**
 * @summary PwdHistory
 * @description
 *
 * One historic password: `time` is when it was set (`GeneralizedTime`);
 * `password` is the value in the password attribute's syntax (often a hash,
 * not plaintext). Used with `userPwdHistory` / `userPwdHistoryMatch`.
 * Comparison is via that matching rule, not byte equality of `password`.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * PwdHistory{ATTRIBUTE:passwordAttribute} ::= SEQUENCE {
 *   time       GeneralizedTime,
 *   password   passwordAttribute.&Type,
 *   ...}
 * ```
 *
 */
export class PwdHistory {
    constructor(
        /**
         * @summary `time`.
         * @public
         * @readonly
         */
        readonly time: GeneralizedTime,
        /**
         * @summary `password`.
         * @public
         * @readonly
         */
        readonly password: _Element,
        /**
         * @summary Extensions that are not recognized.
         * @public
         * @readonly
         */
        readonly _unrecognizedExtensionsList: _Element[] = []
    ) {}

    /**
     * @summary Restructures an object into a PwdHistory
     * @description
     *
     * This takes an `object` and converts it to a `PwdHistory`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `PwdHistory`.
     * @returns {PwdHistory}
     */
    public static _from_object(
        _o: { [_K in keyof PwdHistory]: PwdHistory[_K] }
    ): PwdHistory {
        return new PwdHistory(
            _o.time,
            _o.password,
            _o._unrecognizedExtensionsList
        );
    }
}

/**
 * @summary The Leading Root Component Types of PwdHistory
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_PwdHistory: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "time",
        false,
        $.hasTag(_TagClass.universal, 24)
    ),
    new $.ComponentSpec("password", false, $.hasAnyTag),
];

/**
 * @summary The Trailing Root Component Types of PwdHistory
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_PwdHistory: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of PwdHistory
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_PwdHistory: $.ComponentSpec[] = [];

let _cached_decoder_for_PwdHistory: $.ASN1Decoder<PwdHistory> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) PwdHistory
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {PwdHistory} The decoded data structure.
 */
export function _decode_PwdHistory(el: _Element): PwdHistory {
    if (!_cached_decoder_for_PwdHistory) {
        _cached_decoder_for_PwdHistory = function (el: _Element): PwdHistory {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 2) {
                throw new _ConstructionError(
                    "PwdHistory contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "time";
            sequence[1].name = "password";
            let time!: GeneralizedTime;
            let password!: _Element;
            time = $._decodeGeneralizedTime(sequence[0]);
            password = $._decodeAny(sequence[1]);
            return new PwdHistory(time, password, sequence.slice(2));
        };
    }
    return _cached_decoder_for_PwdHistory(el);
}

let _cached_encoder_for_PwdHistory: $.ASN1Encoder<PwdHistory> | null = null;

/**
 * @summary Encodes a(n) PwdHistory into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The PwdHistory, encoded as an ASN.1 Element.
 */
export function _encode_PwdHistory(
    value: PwdHistory,
    elGetter: $.ASN1Encoder<PwdHistory>
): _Element {
    if (!_cached_encoder_for_PwdHistory) {
        _cached_encoder_for_PwdHistory = function (
            value: PwdHistory        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = $._encodeGeneralizedTime(
                value.time,
                $.BER
            );
            /* REQUIRED   */ components[componentIndex++] = $._encodeAny(
                value.password,
                $.BER
            );
            if (unrecognizedExtensions) {
                for (let extensionIndex = 0; extensionIndex < unrecognizedExtensions.length; extensionIndex++) {
                    components[componentIndex++] = unrecognizedExtensions[extensionIndex];
                }
            }
            components.length = componentIndex;
            return $._encodeSequence(components, $.BER);
        };
    }
    return _cached_encoder_for_PwdHistory(value, elGetter);
}


/* eslint-enable */
