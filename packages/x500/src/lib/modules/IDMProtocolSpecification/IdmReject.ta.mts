/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type INTEGER,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type IdmReject_reason,
    _decode_IdmReject_reason,
    _encode_IdmReject_reason,
    _enum_for_IdmReject_reason,
} from "../IDMProtocolSpecification/IdmReject-reason.ta.mjs";
/**
 * @summary IdmReject
 * @description
 *
 * Protocol error on a Request, Result, or Error from which an invoke
 * ID could be recovered. If the invoke ID cannot be determined, close
 * the connection instead. `invokeID` is that of the bad PDU.
 * Version-related reasons (11–13) refer to the TCP segment header
 * version, not the Directory protocol version.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * IdmReject ::= SEQUENCE {
 *   invokeID  INTEGER,
 *   reason    ENUMERATED {
 *     mistypedPDU                 (0),
 *     duplicateInvokeIDRequest    (1),
 *     unsupportedOperationRequest (2),
 *     unknownOperationRequest     (3),
 *     mistypedArgumentRequest     (4),
 *     resourceLimitationRequest   (5),
 *     unknownInvokeIDResult       (6),
 *     mistypedResultRequest       (7),
 *     unknownInvokeIDError        (8),
 *     unknownError                (9),
 *     mistypedParameterError      (10),
 *     unsupportedIdmVersion       (11),
 *     unsuitableIdmVersion        (12),
 *     invalidIdmVersion           (13),
 *     ...},
 *   ... }
 * ```
 *
 */
export class IdmReject {
    /**
     * @summary `invokeID`.
     * @description
     *
     * Invoke ID recovered from the bad Request/Result/Error. If it cannot
     * be recovered, close the connection instead of Reject.
     *
     * @public
     * @readonly
     */
    public readonly invokeID: INTEGER;
    /**
     * @summary `reason`.
     * @description
     *
     * See `IdmReject-reason`. Reasons 11–13 are TCP-mapping version
     * problems, not Directory protocol version.
     *
     * @public
     * @readonly
     */
    public readonly reason: IdmReject_reason;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        invokeID: INTEGER,
        reason: IdmReject_reason,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.invokeID = invokeID;
        this.reason = reason;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a IdmReject
     * @description
     *
     * This takes an `object` and converts it to a `IdmReject`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `IdmReject`.
     * @returns {IdmReject}
     */
    public static _from_object(
        _o: { [_K in keyof IdmReject]: IdmReject[_K] }
    ): IdmReject {
        return new IdmReject(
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

    public static _enum_for_reason: typeof _enum_for_IdmReject_reason = _enum_for_IdmReject_reason;
}

/**
 * @summary The Leading Root Component Types of IdmReject
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_IdmReject: $.ComponentSpec[] = [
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
 * @summary The Trailing Root Component Types of IdmReject
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_IdmReject: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of IdmReject
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_IdmReject: $.ComponentSpec[] = [];

let _cached_decoder_for_IdmReject: $.ASN1Decoder<IdmReject> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) IdmReject
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {IdmReject} The decoded data structure.
 */
export function _decode_IdmReject(el: _Element): IdmReject {
    if (!_cached_decoder_for_IdmReject) {
        _cached_decoder_for_IdmReject = function (el: _Element): IdmReject {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 2) {
                throw new _ConstructionError(
                    "IdmReject contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "invokeID";
            sequence[1].name = "reason";
            let invokeID!: INTEGER;
            let reason!: IdmReject_reason;
            invokeID = $._decodeInteger(sequence[0]);
            reason = _decode_IdmReject_reason(sequence[1]);
            return new IdmReject(invokeID, reason, sequence.slice(2));
        };
    }
    return _cached_decoder_for_IdmReject(el);
}

let _cached_encoder_for_IdmReject: $.ASN1Encoder<IdmReject> | null = null;

/**
 * @summary Encodes a(n) IdmReject into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The IdmReject, encoded as an ASN.1 Element.
 */
export function _encode_IdmReject(
    value: IdmReject,
    elGetter: $.ASN1Encoder<IdmReject>
): _Element {
    if (!_cached_encoder_for_IdmReject) {
        _cached_encoder_for_IdmReject = function (
            value: IdmReject        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = $._encodeInteger(
                value.invokeID,
                $.DER
            );
            /* REQUIRED   */ components[componentIndex++] = _encode_IdmReject_reason(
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
    return _cached_encoder_for_IdmReject(value, elGetter);
}


/* eslint-enable */
