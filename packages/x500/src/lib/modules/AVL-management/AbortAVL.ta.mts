/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type AVMP_error,
    _decode_AVMP_error,
    _encode_AVMP_error,
    _enum_for_AVMP_error,
} from "../AVL-management/AVMP-error.ta.mjs";
import {
    type InvokeID,
    _decode_InvokeID,
    _encode_InvokeID,
} from "../AVL-management/InvokeID.ta.mjs";
/**
 * @summary AbortAVL
 * @description
 *
 * Authorizer (client) rejects an AVL-entity response. Embed in `ApplAbort`. `invokeID` is that of the **rejected response**. Alerts use `reason` `noReason` and omit wrapper `diag`.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * AbortAVL ::= SEQUENCE {
 *   invokeID     InvokeID,
 *   reason       AVMP-error,
 *   ... }
 * ```
 *
 */
export class AbortAVL {
    /**
     * @summary `invokeID`.
     * @description
     *
     * Same value as in the response being rejected (not a new interaction).
     *
     * @public
     * @readonly
     */
    public readonly invokeID: InvokeID;
    /**
     * @summary `reason`.
     * @description
     *
     * `noReason` for alerts (e.g. invalid AVL signature); otherwise a diagnostic `AVMP-error`.
     *
     * @public
     * @readonly
     */
    public readonly reason: AVMP_error;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        invokeID: InvokeID,
        reason: AVMP_error,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.invokeID = invokeID;
        this.reason = reason;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a AbortAVL
     * @description
     *
     * This takes an `object` and converts it to a `AbortAVL`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `AbortAVL`.
     * @returns {AbortAVL}
     */
    public static _from_object(
        _o: { [_K in keyof AbortAVL]: AbortAVL[_K] }
    ): AbortAVL {
        return new AbortAVL(
            _o.invokeID,
            _o.reason,
            _o._unrecognizedExtensionsList
        );
    }

    /**
     * @summary The enum used as the type of the component `reason`
     * @public
     * @static
     */

    public static _enum_for_reason: typeof _enum_for_AVMP_error = _enum_for_AVMP_error;
}

/**
 * @summary The Leading Root Component Types of AbortAVL
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_AbortAVL: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "invokeID",
        false,
        $.hasTag(_TagClass.universal, 2)
    ),
    new $.ComponentSpec(
        "reason",
        false,
        $.hasTag(_TagClass.universal, 10)
    ),
];

/**
 * @summary The Trailing Root Component Types of AbortAVL
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_AbortAVL: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of AbortAVL
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_AbortAVL: $.ComponentSpec[] = [];

let _cached_decoder_for_AbortAVL: $.ASN1Decoder<AbortAVL> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) AbortAVL
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {AbortAVL} The decoded data structure.
 */
export function _decode_AbortAVL(el: _Element): AbortAVL {
    if (!_cached_decoder_for_AbortAVL) {
        _cached_decoder_for_AbortAVL = function (el: _Element): AbortAVL {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 2) {
                throw new _ConstructionError(
                    "AbortAVL contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "invokeID";
            sequence[1].name = "reason";
            let invokeID!: InvokeID;
            let reason!: AVMP_error;
            invokeID = _decode_InvokeID(sequence[0]);
            reason = _decode_AVMP_error(sequence[1]);
            return new AbortAVL(invokeID, reason, sequence.slice(2));
        };
    }
    return _cached_decoder_for_AbortAVL(el);
}

let _cached_encoder_for_AbortAVL: $.ASN1Encoder<AbortAVL> | null = null;

/**
 * @summary Encodes a(n) AbortAVL into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The AbortAVL, encoded as an ASN.1 Element.
 */
export function _encode_AbortAVL(
    value: AbortAVL,
    elGetter: $.ASN1Encoder<AbortAVL>
): _Element {
    if (!_cached_encoder_for_AbortAVL) {
        _cached_encoder_for_AbortAVL = function (
            value: AbortAVL        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = _encode_InvokeID(
                value.invokeID,
                $.DER
            );
            /* REQUIRED   */ components[componentIndex++] = _encode_AVMP_error(
                value.reason,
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
    return _cached_encoder_for_AbortAVL(value, elGetter);
}


/* eslint-enable */
