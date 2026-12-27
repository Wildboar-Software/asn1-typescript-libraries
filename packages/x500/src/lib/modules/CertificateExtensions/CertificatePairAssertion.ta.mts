/* eslint-disable */
import {
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type OPTIONAL,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    CertificateAssertion,
    _decode_CertificateAssertion,
    _encode_CertificateAssertion,
} from "../CertificateExtensions/CertificateAssertion.ta.mjs";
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
 * @summary CertificatePairAssertion
 * @description
 *
 * Cross-certificate pair match. At least one of issuedToThisCAAssertion /
 * issuedByThisCAAssertion present. Each present side is a CertificateAssertion
 * (ANDed components) against that half of the pair.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * CertificatePairAssertion ::= SEQUENCE {
 *   issuedToThisCAAssertion  [0]  CertificateAssertion OPTIONAL,
 *   issuedByThisCAAssertion  [1]  CertificateAssertion OPTIONAL,
 *   ... }
 *   (WITH COMPONENTS {..., issuedToThisCAAssertion  PRESENT } |
 *    WITH COMPONENTS {..., issuedByThisCAAssertion  PRESENT } )
 * ```
 *
 */
export class CertificatePairAssertion {
    /**
     * @summary `issuedToThisCAAssertion`.
     * @public
     * @readonly
     */
    public readonly issuedToThisCAAssertion?: OPTIONAL<CertificateAssertion>;
    /**
     * @summary `issuedByThisCAAssertion`.
     * @public
     * @readonly
     */
    public readonly issuedByThisCAAssertion?: OPTIONAL<CertificateAssertion>;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        issuedToThisCAAssertion?: OPTIONAL<CertificateAssertion>,
        issuedByThisCAAssertion?: OPTIONAL<CertificateAssertion>,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.issuedToThisCAAssertion = issuedToThisCAAssertion;
        this.issuedByThisCAAssertion = issuedByThisCAAssertion;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a CertificatePairAssertion
     * @description
     *
     * This takes an `object` and converts it to a `CertificatePairAssertion`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `CertificatePairAssertion`.
     * @returns {CertificatePairAssertion}
     */
    public static _from_object(
        _o: {
                [_K in keyof CertificatePairAssertion]: CertificatePairAssertion[_K];
            }
    ): CertificatePairAssertion {
        return new CertificatePairAssertion(
            _o.issuedToThisCAAssertion,
            _o.issuedByThisCAAssertion,
            _o._unrecognizedExtensionsList
        );
    }

    /**
     * @summary RFC 4523 Certificate Pair Assertion LDAP syntax
     * @description
     *
     * Uses the LDAP CertificatePairAssertion encoder from
     * `@wildboar/ldap`. Unrecognized extensions are omitted.
     *
     * Object identifiers are written in dotted-decimal form.
     *
     * @returns The LDAP certificate pair assertion string
     * @function
     * @public
     */
    public toString(): string {
        return this.toLdapString();
    }

    /**
     * @summary RFC 4523 Certificate Pair Assertion LDAP syntax, with optional schema names
     * @description
     *
     * Same encoding as {@link CertificatePairAssertion.toString},
     * except `options.nameOID` may replace numeric OIDs with
     * descriptors. Distinguished names in the assertion can also
     * use the encoder options. Unrecognized extensions are omitted.
     *
     * @param options Optional schema lookups for the LDAP encoder.
     * @returns The LDAP certificate pair assertion string
     * @function
     * @public
     */
    public toLdapString(options?: LDAPSyntaxEncoderOptions): string {
        return ldapSyntaxValueToString(
            syntaxEncoders.certificatePairAssertion,
            _encode_CertificatePairAssertion(this, $.DER),
            options,
        );
    }

    /**
     * @summary Parse an RFC 4523 Certificate Pair Assertion string
     * @description
     *
     * Uses the LDAP CertificatePairAssertion decoder from
     * `@wildboar/ldap`. Object identifiers must be dotted-decimal.
     *
     * @param value The LDAP certificate pair assertion string.
     * @returns The parsed certificate pair assertion
     * @function
     * @public
     * @static
     */
    public static fromString(value: string): CertificatePairAssertion {
        return CertificatePairAssertion.fromLdapString(value);
    }

    /**
     * @summary Parse an RFC 4523 Certificate Pair Assertion string, with optional schema names
     * @description
     *
     * Same decoding as {@link CertificatePairAssertion.fromString},
     * except OID descriptors may be resolved with
     * `options.resolveOID`. Distinguished names in the assertion
     * can also use the decoder options.
     *
     * @param value The LDAP certificate pair assertion string.
     * @param options Optional schema lookups for the LDAP decoder.
     * @returns The parsed certificate pair assertion
     * @function
     * @public
     * @static
     */
    public static fromLdapString(
        value: string,
        options?: LDAPSyntaxDecoderOptions,
    ): CertificatePairAssertion {
        return _decode_CertificatePairAssertion(
            ldapSyntaxStringToElement(
                syntaxDecoders.certificatePairAssertion,
                value,
                options,
            ),
        );
    }

    /**
     * @summary Whether neither half of the pair is constrained.
     * @description
     *
     * X.509 requires at least one of `issuedToThisCAAssertion` and
     * `issuedByThisCAAssertion`. A side whose assertion is itself
     * empty does not constrain that certificate.
     *
     * @public
     * @method
     * @returns {boolean} `true` if both sides are absent or empty.
     */
    public isEmpty(): boolean {
        return (
            (
                this.issuedToThisCAAssertion === undefined
                || this.issuedToThisCAAssertion.isEmpty()
            )
            && (
                this.issuedByThisCAAssertion === undefined
                || this.issuedByThisCAAssertion.isEmpty()
            )
        );
    }
}

/**
 * @summary The Leading Root Component Types of CertificatePairAssertion
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_CertificatePairAssertion: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "issuedToThisCAAssertion",
        true,
        $.hasTag(_TagClass.context, 0)
    ),
    new $.ComponentSpec(
        "issuedByThisCAAssertion",
        true,
        $.hasTag(_TagClass.context, 1)
    ),
];

/**
 * @summary The Trailing Root Component Types of CertificatePairAssertion
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_CertificatePairAssertion: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of CertificatePairAssertion
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_CertificatePairAssertion: $.ComponentSpec[] = [];

let _cached_decoder_for_CertificatePairAssertion: $.ASN1Decoder<CertificatePairAssertion> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) CertificatePairAssertion
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {CertificatePairAssertion} The decoded data structure.
 */
export function _decode_CertificatePairAssertion(el: _Element): CertificatePairAssertion {
    if (!_cached_decoder_for_CertificatePairAssertion) {
        _cached_decoder_for_CertificatePairAssertion = function (
            el: _Element
        ): CertificatePairAssertion {
            let issuedToThisCAAssertion: OPTIONAL<CertificateAssertion>;
            let issuedByThisCAAssertion: OPTIONAL<CertificateAssertion>;
            let _unrecognizedExtensionsList: _Element[] = [];
            const callbacks: $.DecodingMap = {
                issuedToThisCAAssertion: (_el: _Element): void => {
                    issuedToThisCAAssertion = $._decode_implicit<CertificateAssertion>(
                        () => _decode_CertificateAssertion
                    )(_el);
                },
                issuedByThisCAAssertion: (_el: _Element): void => {
                    issuedByThisCAAssertion = $._decode_implicit<CertificateAssertion>(
                        () => _decode_CertificateAssertion
                    )(_el);
                },
            };
            $._parse_sequence(
                el,
                callbacks,
                _root_component_type_list_1_spec_for_CertificatePairAssertion,
                _extension_additions_list_spec_for_CertificatePairAssertion,
                _root_component_type_list_2_spec_for_CertificatePairAssertion,
                (ext: _Element): void => {
                    _unrecognizedExtensionsList.push(ext);
                }
            );
            return new CertificatePairAssertion(
                issuedToThisCAAssertion,
                issuedByThisCAAssertion,
                _unrecognizedExtensionsList
            );
        };
    }
    return _cached_decoder_for_CertificatePairAssertion(el);
}

let _cached_encoder_for_CertificatePairAssertion: $.ASN1Encoder<CertificatePairAssertion> | null = null;

/**
 * @summary Encodes a(n) CertificatePairAssertion into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The CertificatePairAssertion, encoded as an ASN.1 Element.
 */
export function _encode_CertificatePairAssertion(
    value: CertificatePairAssertion,
    elGetter: $.ASN1Encoder<CertificatePairAssertion>
): _Element {
    if (!_cached_encoder_for_CertificatePairAssertion) {
        _cached_encoder_for_CertificatePairAssertion = function (
            value: CertificatePairAssertion        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* IF_ABSENT  */ if (value.issuedToThisCAAssertion !== undefined) {
                components[componentIndex++] = $._encode_implicit(
                    _TagClass.context,
                    0,
                    () => _encode_CertificateAssertion,
                    $.DER
                )(value.issuedToThisCAAssertion, $.DER);
            }
            /* IF_ABSENT  */ if (value.issuedByThisCAAssertion !== undefined) {
                components[componentIndex++] = $._encode_implicit(
                    _TagClass.context,
                    1,
                    () => _encode_CertificateAssertion,
                    $.DER
                )(value.issuedByThisCAAssertion, $.DER);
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
    return _cached_encoder_for_CertificatePairAssertion(value, elGetter);
}


/* eslint-enable */
