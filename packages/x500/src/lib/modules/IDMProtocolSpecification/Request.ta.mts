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
    _decode_Code,
    _encode_Code,
} from "../CommonProtocolSpecification/Code.ta.mjs";
/**
 * @summary Request
 * @description
 *
 * `invokeID` is a positive INTEGER, unique among all previous requests
 * on this TCP connection (never reuse; 0 is not positive). Semantically
 * LDAP `messageID`. Not the OSI `InvokeId` CHOICE. `opcode`/`argument`
 * constrained by the protocol's OPERATIONS. Responses are unordered;
 * match primarily by `invokeID`. DAP: initiator only; DSP/DISP/DOP:
 * both sides after Bind/BindResult.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * Request{OPERATION:Operations} ::= SEQUENCE {
 *   invokeID  INTEGER,
 *   opcode    OPERATION.&operationCode({Operations}),
 *   argument  OPERATION.&ArgumentType({Operations}{@opcode}),
 *   ... }
 * ```
 *
 */
export class Request {
    /**
     * @summary `invokeID`.
     * @description
     *
     * Positive INTEGER, unique among all previous requests on this TCP
     * connection (never reuse; not zero). LDAP `messageID` equivalent.
     * Not the OSI `InvokeId` CHOICE.
     *
     * @public
     * @readonly
     */
    public readonly invokeID: INTEGER;
    /**
     * @summary `opcode`.
     * @description
     *
     * OPERATION.&operationCode of the protocol. Local integers are
     * protocol-scoped (DAP `read` and DISP `requestShadowUpdate` are
     * both 1).
     *
     * @public
     * @readonly
     */
    public readonly opcode: Code;
    /**
     * @summary `argument`.
     * @description
     *
     * OPERATION.&ArgumentType for `opcode` (open type).
     *
     * @public
     * @readonly
     */
    public readonly argument: _Element;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        invokeID: INTEGER,
        opcode: Code,
        argument: _Element,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.invokeID = invokeID;
        this.opcode = opcode;
        this.argument = argument;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a Request
     * @description
     *
     * This takes an `object` and converts it to a `Request`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `Request`.
     * @returns {Request}
     */
    public static _from_object(
        _o: { [_K in keyof Request]: Request[_K] }
    ): Request {
        return new Request(
            _o.invokeID,
            _o.opcode,
            _o.argument,
            _o._unrecognizedExtensionsList
        );
    }
}

/**
 * @summary The Leading Root Component Types of Request
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_Request: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "invokeID",
        false,
        $.hasTag(_TagClass.universal, 2)
    ),
    new $.ComponentSpec("opcode", false, $.hasAnyTag),
    new $.ComponentSpec("argument", false, $.hasAnyTag),
];

/**
 * @summary The Trailing Root Component Types of Request
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_Request: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of Request
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_Request: $.ComponentSpec[] = [];

let _cached_decoder_for_Request: $.ASN1Decoder<Request> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) Request
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {Request} The decoded data structure.
 */
export function _decode_Request(el: _Element): Request {
    if (!_cached_decoder_for_Request) {
        _cached_decoder_for_Request = function (el: _Element): Request {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 3) {
                throw new _ConstructionError(
                    "Request contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "invokeID";
            sequence[1].name = "opcode";
            sequence[2].name = "argument";
            let invokeID!: INTEGER;
            let opcode!: Code;
            let argument!: _Element;
            invokeID = $._decodeInteger(sequence[0]);
            opcode = _decode_Code(sequence[1]);
            argument = $._decodeAny(sequence[2]);
            return new Request(invokeID, opcode, argument, sequence.slice(3));
        };
    }
    return _cached_decoder_for_Request(el);
}

let _cached_encoder_for_Request: $.ASN1Encoder<Request> | null = null;

/**
 * @summary Encodes a(n) Request into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The Request, encoded as an ASN.1 Element.
 */
export function _encode_Request(
    value: Request,
    elGetter: $.ASN1Encoder<Request>
): _Element {
    if (!_cached_encoder_for_Request) {
        _cached_encoder_for_Request = function (
            value: Request        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                3 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = $._encodeInteger(
                value.invokeID,
                $.DER
            );
            /* REQUIRED   */ components[componentIndex++] = _encode_Code(value.opcode, $.DER);
            /* REQUIRED   */ components[componentIndex++] = $._encodeAny(
                value.argument,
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
    return _cached_encoder_for_Request(value, elGetter);
}


/* eslint-enable */
