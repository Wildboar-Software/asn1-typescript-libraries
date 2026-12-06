import {
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type OPTIONAL,
    type PrintableString,
    type TeletexString,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import teletexToString from "@wildboar/teletex";
import { unformattedPostalAddressFromString } from "../../parse.mjs";
import { splitPostalAddressLines, validatePostalLineCount } from "../../postalAddress.mjs";

/**
 * @summary UnformattedPostalAddress
 * @description
 *
 * Free-form postal address (ITU-T X.402 (1999), §18.3.25). `printable-address` is a
 * SEQUENCE of lines (SIZE 1..6 lines); `teletex-string` is a single TeletexString with
 * lines separated by CR LF or LF CR (at most five separators ⇒ six lines). Either or both
 * may be present. Presence of this attribute (and not the formatted postal attributes)
 * makes a postal OR-address **unformatted** (X.402 §18.5.5). Total characters of postal
 * attributes other than country/ADMD/`pds-name` should fit 6×30 for a typical envelope
 * window (§18.5.3 NOTE).
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * UnformattedPostalAddress ::= SET {
 *   printable-address SEQUENCE SIZE (1..ub-pds-physical-address-lines) OF
 *     PrintableString (SIZE (1..ub-pds-parameter-length)) OPTIONAL,
 *   teletex-string    TeletexString(SIZE (1..ub-unformatted-address-length)) OPTIONAL }
 * ```
 *
 */
export class UnformattedPostalAddress {
    /**
     * @summary `printable_address`.
     * @public
     * @readonly
     */
    public readonly printable_address?: OPTIONAL<PrintableString[]>;
    /**
     * @summary `teletex_string`.
     * @public
     * @readonly
     */
    public readonly teletex_string?: OPTIONAL<TeletexString>;

    constructor(
        printable_address?: OPTIONAL<PrintableString[]>,
        teletex_string?: OPTIONAL<TeletexString>
    ) {
        this.printable_address = printable_address;
        this.teletex_string = teletex_string;
    }

    /**
     * @summary Restructures an object into a UnformattedPostalAddress
     * @description
     *
     * This takes an `object` and converts it to a `UnformattedPostalAddress`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `UnformattedPostalAddress`.
     * @returns {UnformattedPostalAddress}
     */
    public static _from_object(
        _o: Partial<
            {
                [_K in keyof UnformattedPostalAddress]: UnformattedPostalAddress[_K];
            }
        >
    ): UnformattedPostalAddress {
        return new UnformattedPostalAddress(
            _o.printable_address,
            _o.teletex_string
        );
    }

    /**
     * @returns The lines of the UnformattedPostalAddress.
     * @throws {RangeError} If the address has more than six lines.
     * @public
     * @function
     */
    public toLines(): string[] {
        if (this.printable_address) {
            validatePostalLineCount(this.printable_address);
            return this.printable_address;
        }
        return this.teletex_string
            ? splitPostalAddressLines(teletexToString(this.teletex_string))
            : []
            ;
    }

    /**
     * Convert to a string representation based on
     * [IETF RFC 1685](https://www.rfc-editor.org/info/rfc1685/).
     * 
     * This assumes the semicolon (`;`) as the delimiter and escapes it
     * accordingly.
     * 
     * Example output:
     * 
     * ```
     * PD-A1=123 South Main St;PD-A2=Jacksonville, FL 32256;PD-A3=United States
     * ```
     * 
     * @returns The IETF RFC 1685 string representation.
     * @public
     * @function
     */
    public toString(): string {
        return this
            .toLines()
            .map((s, i) => `PD-A${i + 1}=${s.replaceAll(";", ";;")}`)
            .join(";");
    }

    /**
     * Convert to a JSON representation.
     * @returns The JSON representation of this `UnformattedPostalAddress`.
     * @public
     * @function
     */
    public toJSON(): { "printable-address"?: string[] | undefined, "teletex-string"?: string | undefined } {
        return {
            "printable-address": this.printable_address?.map((s) => s.toString()),
            "teletex-string": this.teletex_string ? teletexToString(this.teletex_string) : undefined,
        };
    }

    /**
     * @summary Convert from a string representation based on
     * [IETF RFC 1685](https://www.rfc-editor.org/info/rfc1685/).
     * @description
     * 
     * This takes an IETF RFC 1685 string and converts it to a `UnformattedPostalAddress`.
     * @param s The string representation of this `UnformattedPostalAddress`.
     * @returns The `UnformattedPostalAddress`, or `null` for invalid lines.
     * @throws If non-printable text cannot be represented by the Teletex encoder.
     */
    public static fromString(s: string): UnformattedPostalAddress | null {
        return unformattedPostalAddressFromString(s);
    }
}

/**
 * @summary The Leading Root Component Types of UnformattedPostalAddress
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_UnformattedPostalAddress: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "printable-address",
        true,
        $.hasTag(_TagClass.universal, 16)
    ),
    new $.ComponentSpec(
        "teletex-string",
        true,
        $.hasTag(_TagClass.universal, 20)
    ),
];

/**
 * @summary The Trailing Root Component Types of UnformattedPostalAddress
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_UnformattedPostalAddress: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of UnformattedPostalAddress
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_UnformattedPostalAddress: $.ComponentSpec[] = [];

let _cached_decoder_for_UnformattedPostalAddress: $.ASN1Decoder<UnformattedPostalAddress> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) UnformattedPostalAddress
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {UnformattedPostalAddress} The decoded data structure.
 */
export function _decode_UnformattedPostalAddress(el: _Element): UnformattedPostalAddress {
    if (!_cached_decoder_for_UnformattedPostalAddress) {
        _cached_decoder_for_UnformattedPostalAddress = function (
            el: _Element
        ): UnformattedPostalAddress {
            /* START_OF_SET_COMPONENT_DECLARATIONS */
            let printable_address: OPTIONAL<PrintableString[]>;
            let teletex_string: OPTIONAL<TeletexString>;
            /* END_OF_SET_COMPONENT_DECLARATIONS */
            const callbacks: $.DecodingMap = {
                "printable-address": (_el: _Element): void => {
                    printable_address = $._decodeSequenceOf<PrintableString>(
                        () => $._decodePrintableString
                    )(_el);
                },
                "teletex-string": (_el: _Element): void => {
                    teletex_string = $._decodeTeletexString(_el);
                },
            };
            $._parse_set(
                el,
                callbacks,
                _root_component_type_list_1_spec_for_UnformattedPostalAddress,
                _extension_additions_list_spec_for_UnformattedPostalAddress,
                _root_component_type_list_2_spec_for_UnformattedPostalAddress,
                undefined
            );
            return new UnformattedPostalAddress(
                /* SET_CONSTRUCTOR_CALL */ printable_address,
                teletex_string
            );
        };
    }
    return _cached_decoder_for_UnformattedPostalAddress(el);
}

let _cached_encoder_for_UnformattedPostalAddress: $.ASN1Encoder<UnformattedPostalAddress> | null = null;

/**
 * @summary Encodes a(n) UnformattedPostalAddress into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The UnformattedPostalAddress, encoded as an ASN.1 Element.
 */
export function _encode_UnformattedPostalAddress(
    value: UnformattedPostalAddress,
    elGetter: $.ASN1Encoder<UnformattedPostalAddress>
): _Element {
    if (!_cached_encoder_for_UnformattedPostalAddress) {
        _cached_encoder_for_UnformattedPostalAddress = function (
            value: UnformattedPostalAddress        ): _Element {
            return $._encodeSet(
                ([] as (_Element | undefined)[])
                    .concat([
                        /* IF_ABSENT  */ value.printable_address === undefined
                            ? undefined
                            : $._encodeSequenceOf<PrintableString>(
                                  () => $._encodePrintableString,
                                  $.DER
                              )(value.printable_address, $.DER),
                        /* IF_ABSENT  */ value.teletex_string === undefined
                            ? undefined
                            : $._encodeTeletexString(
                                  value.teletex_string,
                                  $.DER
                              ),
                    ])
                    .filter((c: _Element | undefined): c is _Element => !!c),
                $.DER
            );
        };
    }
    return _cached_encoder_for_UnformattedPostalAddress(value, elGetter);
}
