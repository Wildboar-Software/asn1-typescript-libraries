/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type PrintableString,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    ldapSyntaxStringToElement,
    ldapSyntaxValueToString,
} from "../../ldapSyntaxString.mjs";
import {
    syntaxDecoders,
    syntaxEncoders,
    type LDAPSyntaxDecoderOptions,
    type LDAPSyntaxEncoderOptions,
} from "@wildboar/ldap";

/**
 * JSON Encoding Rules encoding of {@link TelexNumber}.
 */
export type TelexNumberJSON = {
    telexNumber: string;
    countryCode: string;
    answerback: string;
};

/**
 * @summary TelexNumber
 * @description
 *
 * `telexNumber`, `countryCode`, and `answerback` are all required; SEQUENCE
 * order is significant.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * TelexNumber ::= SEQUENCE {
 *   telexNumber  PrintableString(SIZE (1..ub-telex-number)),
 *   countryCode  PrintableString(SIZE (1..ub-country-code)),
 *   answerback   PrintableString(SIZE (1..ub-answerback)),
 *   ... }
 * ```
 *
 */
export class TelexNumber {
    /**
     * @summary `telexNumber`.
     * @description
     *
     * Telex subscriber number. Required; first in SEQUENCE.
     *
     * @public
     * @readonly
     */
    public readonly telexNumber: PrintableString;
    /**
     * @summary `countryCode`.
     * @description
     *
     * Telex country code. Required.
     *
     * @public
     * @readonly
     */
    public readonly countryCode: PrintableString;
    /**
     * @summary `answerback`.
     * @description
     *
     * Answerback code. Required.
     *
     * @public
     * @readonly
     */
    public readonly answerback: PrintableString;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        telexNumber: PrintableString,
        countryCode: PrintableString,
        answerback: PrintableString,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.telexNumber = telexNumber;
        this.countryCode = countryCode;
        this.answerback = answerback;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a TelexNumber
     * @description
     *
     * This takes an `object` and converts it to a `TelexNumber`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `TelexNumber`.
     * @returns {TelexNumber}
     */
    public static _from_object(
        _o: { [_K in keyof TelexNumber]: TelexNumber[_K] }
    ): TelexNumber {
        return new TelexNumber(
            _o.telexNumber,
            _o.countryCode,
            _o.answerback,
            _o._unrecognizedExtensionsList
        );
    }

    /**
     * @summary RFC 4517 Telex Number LDAP syntax
     * @description
     *
     * `telexNumber$countryCode$answerback`. Unrecognized extensions
     * are omitted.
     *
     * @param options Optional schema lookups for the LDAP encoder.
     * @returns The LDAP telex number
     * @function
     * @public
     */
    public toString(options?: LDAPSyntaxEncoderOptions): string {
        return ldapSyntaxValueToString(
            syntaxEncoders.telexNumber,
            _encode_TelexNumber(this, $.DER),
            options,
        );
    }

    /**
     * @summary Parse an RFC 4517 Telex Number string
     * @description
     *
     * Uses the LDAP Telex Number decoder from `@wildboar/ldap`.
     *
     * @param value The LDAP telex number.
     * @param options Optional schema lookups for the LDAP decoder.
     * @returns The parsed telex number
     * @function
     * @public
     * @static
     */
    public static fromString(
        value: string,
        options?: LDAPSyntaxDecoderOptions,
    ): TelexNumber {
        return _decode_TelexNumber(
            ldapSyntaxStringToElement(
                syntaxDecoders.telexNumber,
                value,
                options,
            ),
        );
    }

    /**
     * @summary Convert this `TelexNumber` to a JSON encoding loosely following ITU-T X.697 (JER)
     * @description
     *
     * Unrecognized extensions are not represented.
     *
     * @returns The JSON Encoding Rules encoding of this value
     * @function
     * @public
     */
    public toJSON(): TelexNumberJSON {
        return {
            telexNumber: this.telexNumber,
            countryCode: this.countryCode,
            answerback: this.answerback,
        };
    }
}

/**
 * @summary The Leading Root Component Types of TelexNumber
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_TelexNumber: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "telexNumber",
        false,
        $.hasTag(_TagClass.universal, 19)
    ),
    new $.ComponentSpec(
        "countryCode",
        false,
        $.hasTag(_TagClass.universal, 19)
    ),
    new $.ComponentSpec(
        "answerback",
        false,
        $.hasTag(_TagClass.universal, 19)
    ),
];

/**
 * @summary The Trailing Root Component Types of TelexNumber
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_TelexNumber: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of TelexNumber
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_TelexNumber: $.ComponentSpec[] = [];

let _cached_decoder_for_TelexNumber: $.ASN1Decoder<TelexNumber> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) TelexNumber
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {TelexNumber} The decoded data structure.
 */
export function _decode_TelexNumber(el: _Element): TelexNumber {
    if (!_cached_decoder_for_TelexNumber) {
        _cached_decoder_for_TelexNumber = function (el: _Element): TelexNumber {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 3) {
                throw new _ConstructionError(
                    "TelexNumber contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "telexNumber";
            sequence[1].name = "countryCode";
            sequence[2].name = "answerback";
            let telexNumber!: PrintableString;
            let countryCode!: PrintableString;
            let answerback!: PrintableString;
            telexNumber = $._decodePrintableString(sequence[0]);
            countryCode = $._decodePrintableString(sequence[1]);
            answerback = $._decodePrintableString(sequence[2]);
            return new TelexNumber(
                telexNumber,
                countryCode,
                answerback,
                sequence.slice(3)
            );
        };
    }
    return _cached_decoder_for_TelexNumber(el);
}

let _cached_encoder_for_TelexNumber: $.ASN1Encoder<TelexNumber> | null = null;

/**
 * @summary Encodes a(n) TelexNumber into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The TelexNumber, encoded as an ASN.1 Element.
 */
export function _encode_TelexNumber(
    value: TelexNumber,
    elGetter: $.ASN1Encoder<TelexNumber>
): _Element {
    if (!_cached_encoder_for_TelexNumber) {
        _cached_encoder_for_TelexNumber = function (
            value: TelexNumber        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                3 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = $._encodePrintableString(
                value.telexNumber,
                $.DER
            );
            /* REQUIRED   */ components[componentIndex++] = $._encodePrintableString(
                value.countryCode,
                $.DER
            );
            /* REQUIRED   */ components[componentIndex++] = $._encodePrintableString(
                value.answerback,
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
    return _cached_encoder_for_TelexNumber(value, elGetter);
}


/* eslint-enable */
