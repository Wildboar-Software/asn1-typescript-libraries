/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type INTEGER,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type Code,
    _encode_Code,
    _decode_Code,
} from "../CommonProtocolSpecification/Code.ta.mjs";

/**
 * @summary Error
 * @description
 *
 * Unsuccessful operation. `invokeID` shall equal the Request. No
 * `opcode` field (unlike Result). `errcode` must be an error of that
 * operation/protocol (`unknownError` otherwise).
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * Error{OPERATION:Operations} ::= SEQUENCE {
 *   invokeID  INTEGER,
 *   errcode   OPERATION.&Errors.&errorCode({Operations}),
 *   error     OPERATION.&Errors.&ParameterType({Operations}{@errcode}),
 *   ... }
 * ```
 *
 */
export class Error {
    /**
     * @summary `invokeID`.
     * @description
     *
     * Shall equal the Request. Unknown ⇒ reject `unknownInvokeIDError`.
     *
     * @public
     * @readonly
     */
    public readonly invokeID: INTEGER;
    /**
     * @summary `errcode`.
     * @description
     *
     * Must be an error of that operation/protocol; otherwise reject
     * `unknownError`. No `opcode` field on this PDU (unlike Result).
     *
     * @public
     * @readonly
     */
    public readonly errcode: Code;
    /**
     * @summary `error`.
     * @description
     *
     * ERROR.&ParameterType for `errcode`. Malformed ⇒ reject
     * `mistypedParameterError`.
     *
     * @public
     * @readonly
     */
    public readonly error: _Element;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        invokeID: INTEGER,
        errcode: Code,
        error: _Element,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.invokeID = invokeID;
        this.errcode = errcode;
        this.error = error;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a Error
     * @description
     *
     * This takes an `object` and converts it to a `Error`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `Error`.
     * @returns {Error}
     */
    public static _from_object(_o: { [_K in keyof Error]: Error[_K] }): Error {
        return new Error(
            _o.invokeID,
            _o.errcode,
            _o.error,
            _o._unrecognizedExtensionsList
        );
    }
}

/**
 * @summary The Leading Root Component Types of Error
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_Error: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "invokeID",
        false,
        $.hasTag(_TagClass.universal, 2)
    ),
    new $.ComponentSpec("errcode", false, $.hasAnyTag),
    new $.ComponentSpec("error", false, $.hasAnyTag),
];

/**
 * @summary The Trailing Root Component Types of Error
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_Error: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of Error
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_Error: $.ComponentSpec[] = [];

let _cached_decoder_for_Error: $.ASN1Decoder<Error> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) Error
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {Error} The decoded data structure.
 */
export function _decode_Error(el: _Element): Error {
    if (!_cached_decoder_for_Error) {
        _cached_decoder_for_Error = function (el: _Element): Error {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 3) {
                throw new _ConstructionError(
                    "Error contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "invokeID";
            sequence[1].name = "errcode";
            sequence[2].name = "error";
            let invokeID!: INTEGER;
            let errcode!: Code;
            let error!: _Element;
            invokeID = $._decodeInteger(sequence[0]);
            errcode = _decode_Code(sequence[1]);
            error = $._decodeAny(sequence[2]);
            return new Error(invokeID, errcode, error, sequence.slice(3));
        };
    }
    return _cached_decoder_for_Error(el);
}

let _cached_encoder_for_Error: $.ASN1Encoder<Error> | null = null;

/**
 * @summary Encodes a(n) Error into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The Error, encoded as an ASN.1 Element.
 */
export function _encode_Error(value: Error, elGetter: $.ASN1Encoder<Error>): _Element {
    if (!_cached_encoder_for_Error) {
        _cached_encoder_for_Error = function (
            value: Error        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                3 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = $._encodeInteger(
                value.invokeID,
                $.DER
            );
            /* REQUIRED   */ components[componentIndex++] = _encode_Code(value.errcode, $.DER);
            /* REQUIRED   */ components[componentIndex++] = $._encodeAny(value.error, $.DER);
            if (unrecognizedExtensions) {
                for (let extensionIndex = 0; extensionIndex < unrecognizedExtensions.length; extensionIndex++) {
                    components[componentIndex++] = unrecognizedExtensions[extensionIndex];
                }
            }
            components.length = componentIndex;
            return $._encodeSequence(components, $.DER);
        };
    }
    return _cached_encoder_for_Error(value, elGetter);
}


/* eslint-enable */
