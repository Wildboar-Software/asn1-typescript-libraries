/* eslint-disable */
import {
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type OPTIONAL,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    CertificateExactAssertion,
    _decode_CertificateExactAssertion,
    _encode_CertificateExactAssertion,
} from "../CertificateExtensions/CertificateExactAssertion.ta.mjs";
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
 * @summary CertificatePairExactAssertion
 * @description
 *
 * Exact cross-certificate pair match. At least one of
 * issuedToThisCAAssertion / issuedByThisCAAssertion present; each is
 * issuer+serial of that half.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * CertificatePairExactAssertion ::= SEQUENCE {
 *   issuedToThisCAAssertion  [0]  CertificateExactAssertion OPTIONAL,
 *   issuedByThisCAAssertion  [1]  CertificateExactAssertion OPTIONAL,
 *   ... }
 *   (WITH COMPONENTS { ..., issuedToThisCAAssertion  PRESENT } |
 *    WITH COMPONENTS { ..., issuedByThisCAAssertion  PRESENT } )
 * ```
 *
 */
export class CertificatePairExactAssertion {
    /**
     * @summary `issuedToThisCAAssertion`.
     * @public
     * @readonly
     */
    public readonly issuedToThisCAAssertion?: OPTIONAL<CertificateExactAssertion>;
    /**
     * @summary `issuedByThisCAAssertion`.
     * @public
     * @readonly
     */
    public readonly issuedByThisCAAssertion?: OPTIONAL<CertificateExactAssertion>;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        issuedToThisCAAssertion?: OPTIONAL<CertificateExactAssertion>,
        issuedByThisCAAssertion?: OPTIONAL<CertificateExactAssertion>,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.issuedToThisCAAssertion = issuedToThisCAAssertion;
        this.issuedByThisCAAssertion = issuedByThisCAAssertion;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a CertificatePairExactAssertion
     * @description
     *
     * This takes an `object` and converts it to a `CertificatePairExactAssertion`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `CertificatePairExactAssertion`.
     * @returns {CertificatePairExactAssertion}
     */
    public static _from_object(
        _o: {
                [_K in keyof CertificatePairExactAssertion]: CertificatePairExactAssertion[_K];
            }
    ): CertificatePairExactAssertion {
        return new CertificatePairExactAssertion(
            _o.issuedToThisCAAssertion,
            _o.issuedByThisCAAssertion,
            _o._unrecognizedExtensionsList
        );
    }

    /**
     * @summary RFC 4523 Certificate Pair Exact Assertion LDAP syntax
     * @description
     *
     * Uses the LDAP CertificatePairExactAssertion encoder from
     * `@wildboar/ldap`. Unrecognized extensions are omitted.
     *
     * @returns The LDAP certificate pair exact assertion string
     * @function
     * @public
     */
    public toString(): string {
        return this.toLdapString();
    }

    /**
     * @summary RFC 4523 Certificate Pair Exact Assertion LDAP syntax, with optional schema lookups
     * @description
     *
     * Same encoding as {@link CertificatePairExactAssertion.toString}.
     * Options are forwarded to the LDAP codec so issuer distinguished
     * names can use schema lookups. Unrecognized extensions are omitted.
     *
     * @param options Optional schema lookups for the LDAP encoder.
     * @returns The LDAP certificate pair exact assertion string
     * @function
     * @public
     */
    public toLdapString(options?: LDAPSyntaxEncoderOptions): string {
        return ldapSyntaxValueToString(
            syntaxEncoders.certificatePairExactAssertion,
            _encode_CertificatePairExactAssertion(this, $.DER),
            options,
        );
    }

    /**
     * @summary Parse an RFC 4523 Certificate Pair Exact Assertion string
     * @description
     *
     * Uses the LDAP CertificatePairExactAssertion decoder from
     * `@wildboar/ldap`.
     *
     * @param value The LDAP certificate pair exact assertion string.
     * @returns The parsed certificate pair exact assertion
     * @function
     * @public
     * @static
     */
    public static fromString(value: string): CertificatePairExactAssertion {
        return CertificatePairExactAssertion.fromLdapString(value);
    }

    /**
     * @summary Parse an RFC 4523 Certificate Pair Exact Assertion string, with optional schema lookups
     * @description
     *
     * Same decoding as {@link CertificatePairExactAssertion.fromString}.
     * Options are forwarded to the LDAP codec so issuer distinguished
     * names can use schema lookups.
     *
     * @param value The LDAP certificate pair exact assertion string.
     * @param options Optional schema lookups for the LDAP decoder.
     * @returns The parsed certificate pair exact assertion
     * @function
     * @public
     * @static
     */
    public static fromLdapString(
        value: string,
        options?: LDAPSyntaxDecoderOptions,
    ): CertificatePairExactAssertion {
        return _decode_CertificatePairExactAssertion(
            ldapSyntaxStringToElement(
                syntaxDecoders.certificatePairExactAssertion,
                value,
                options,
            ),
        );
    }

    /**
     * @summary Whether neither half of the pair is identified.
     * @description
     *
     * X.509 requires at least one of `issuedToThisCAAssertion` and
     * `issuedByThisCAAssertion`.
     *
     * @public
     * @method
     * @returns {boolean} `true` if both exact assertions are absent.
     */
    public isEmpty(): boolean {
        return (
            this.issuedToThisCAAssertion === undefined
            && this.issuedByThisCAAssertion === undefined
        );
    }
}

/**
 * @summary The Leading Root Component Types of CertificatePairExactAssertion
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_CertificatePairExactAssertion: $.ComponentSpec[] = [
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
 * @summary The Trailing Root Component Types of CertificatePairExactAssertion
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_CertificatePairExactAssertion: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of CertificatePairExactAssertion
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_CertificatePairExactAssertion: $.ComponentSpec[] = [];

let _cached_decoder_for_CertificatePairExactAssertion: $.ASN1Decoder<CertificatePairExactAssertion> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) CertificatePairExactAssertion
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {CertificatePairExactAssertion} The decoded data structure.
 */
export function _decode_CertificatePairExactAssertion(el: _Element): CertificatePairExactAssertion {
    if (!_cached_decoder_for_CertificatePairExactAssertion) {
        _cached_decoder_for_CertificatePairExactAssertion = function (
            el: _Element
        ): CertificatePairExactAssertion {
            let issuedToThisCAAssertion: OPTIONAL<CertificateExactAssertion>;
            let issuedByThisCAAssertion: OPTIONAL<CertificateExactAssertion>;
            let _unrecognizedExtensionsList: _Element[] = [];
            const callbacks: $.DecodingMap = {
                issuedToThisCAAssertion: (_el: _Element): void => {
                    issuedToThisCAAssertion = $._decode_implicit<CertificateExactAssertion>(
                        () => _decode_CertificateExactAssertion
                    )(_el);
                },
                issuedByThisCAAssertion: (_el: _Element): void => {
                    issuedByThisCAAssertion = $._decode_implicit<CertificateExactAssertion>(
                        () => _decode_CertificateExactAssertion
                    )(_el);
                },
            };
            $._parse_sequence(
                el,
                callbacks,
                _root_component_type_list_1_spec_for_CertificatePairExactAssertion,
                _extension_additions_list_spec_for_CertificatePairExactAssertion,
                _root_component_type_list_2_spec_for_CertificatePairExactAssertion,
                (ext: _Element): void => {
                    _unrecognizedExtensionsList.push(ext);
                }
            );
            return new CertificatePairExactAssertion(
                issuedToThisCAAssertion,
                issuedByThisCAAssertion,
                _unrecognizedExtensionsList
            );
        };
    }
    return _cached_decoder_for_CertificatePairExactAssertion(el);
}

let _cached_encoder_for_CertificatePairExactAssertion: $.ASN1Encoder<CertificatePairExactAssertion> | null = null;

/**
 * @summary Encodes a(n) CertificatePairExactAssertion into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The CertificatePairExactAssertion, encoded as an ASN.1 Element.
 */
export function _encode_CertificatePairExactAssertion(
    value: CertificatePairExactAssertion,
    elGetter: $.ASN1Encoder<CertificatePairExactAssertion>
): _Element {
    if (!_cached_encoder_for_CertificatePairExactAssertion) {
        _cached_encoder_for_CertificatePairExactAssertion = function (
            value: CertificatePairExactAssertion        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* IF_ABSENT  */ if (value.issuedToThisCAAssertion !== undefined) {
                components[componentIndex++] = $._encode_implicit(
                    _TagClass.context,
                    0,
                    () => _encode_CertificateExactAssertion,
                    $.DER
                )(value.issuedToThisCAAssertion, $.DER);
            }
            /* IF_ABSENT  */ if (value.issuedByThisCAAssertion !== undefined) {
                components[componentIndex++] = $._encode_implicit(
                    _TagClass.context,
                    1,
                    () => _encode_CertificateExactAssertion,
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
    return _cached_encoder_for_CertificatePairExactAssertion(value, elGetter);
}


/* eslint-enable */
