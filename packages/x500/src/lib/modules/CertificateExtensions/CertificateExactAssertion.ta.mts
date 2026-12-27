/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type CertificateSerialNumber,
    _decode_CertificateSerialNumber,
    _encode_CertificateSerialNumber,
} from "../AuthenticationFramework/CertificateSerialNumber.ta.mjs";
import {
    type Name,
    _decode_Name,
    _encode_Name,
} from "../InformationFramework/Name.ta.mjs";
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
 * @summary CertificateExactAssertion
 * @description
 *
 * Exact certificate match: issuer Name + serialNumber. Serials are unique
 * per issuer, not sequential. Both components required. Selects a single
 * Certificate attribute value.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * CertificateExactAssertion ::= SEQUENCE {
 *   serialNumber  CertificateSerialNumber,
 *   issuer        Name,
 *   ... }
 * ```
 *
 */
export class CertificateExactAssertion {
    /**
     * @summary `serialNumber`.
     * @description
     *
     * Unique per issuer, not sequential.
     *
     * @public
     * @readonly
     */
    public readonly serialNumber: CertificateSerialNumber;
    /**
     * @summary `issuer`.
     * @description
     *
     * X.501 Name (RDNSequence, root first). Combined with serial, uniquely
     * identifies the cert.
     *
     * @public
     * @readonly
     */
    public readonly issuer: Name;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        serialNumber: CertificateSerialNumber,
        issuer: Name,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.serialNumber = serialNumber;
        this.issuer = issuer;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a CertificateExactAssertion
     * @description
     *
     * This takes an `object` and converts it to a `CertificateExactAssertion`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `CertificateExactAssertion`.
     * @returns {CertificateExactAssertion}
     */
    public static _from_object(
        _o:
            {
                [_K in keyof CertificateExactAssertion]: CertificateExactAssertion[_K];
            }
    ): CertificateExactAssertion {
        return new CertificateExactAssertion(
            _o.serialNumber,
            _o.issuer,
            _o._unrecognizedExtensionsList
        );
    }

    /**
     * @summary RFC 4523 Certificate Exact Assertion LDAP syntax
     * @description
     *
     * Uses the LDAP CertificateExactAssertion encoder from
     * `@wildboar/ldap`. Unrecognized extensions are omitted.
     *
     * @returns The LDAP certificate exact assertion string
     * @function
     * @public
     */
    public toString(): string {
        return this.toLdapString();
    }

    /**
     * @summary RFC 4523 Certificate Exact Assertion LDAP syntax, with optional schema lookups
     * @description
     *
     * Same encoding as {@link CertificateExactAssertion.toString}.
     * Options are forwarded to the LDAP codec so the issuer
     * distinguished name can use schema lookups. Unrecognized
     * extensions are omitted.
     *
     * @param options Optional schema lookups for the LDAP encoder.
     * @returns The LDAP certificate exact assertion string
     * @function
     * @public
     */
    public toLdapString(options?: LDAPSyntaxEncoderOptions): string {
        return ldapSyntaxValueToString(
            syntaxEncoders.certificateExactAssertion,
            _encode_CertificateExactAssertion(this, $.DER),
            options,
        );
    }

    /**
     * @summary Parse an RFC 4523 Certificate Exact Assertion string
     * @description
     *
     * Uses the LDAP CertificateExactAssertion decoder from
     * `@wildboar/ldap`.
     *
     * @param value The LDAP certificate exact assertion string.
     * @returns The parsed certificate exact assertion
     * @function
     * @public
     * @static
     */
    public static fromString(value: string): CertificateExactAssertion {
        return CertificateExactAssertion.fromLdapString(value);
    }

    /**
     * @summary Parse an RFC 4523 Certificate Exact Assertion string, with optional schema lookups
     * @description
     *
     * Same decoding as {@link CertificateExactAssertion.fromString}.
     * Options are forwarded to the LDAP codec so the issuer
     * distinguished name can use schema lookups.
     *
     * @param value The LDAP certificate exact assertion string.
     * @param options Optional schema lookups for the LDAP decoder.
     * @returns The parsed certificate exact assertion
     * @function
     * @public
     * @static
     */
    public static fromLdapString(
        value: string,
        options?: LDAPSyntaxDecoderOptions,
    ): CertificateExactAssertion {
        return _decode_CertificateExactAssertion(
            ldapSyntaxStringToElement(
                syntaxDecoders.certificateExactAssertion,
                value,
                options,
            ),
        );
    }
}

/**
 * @summary The Leading Root Component Types of CertificateExactAssertion
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_CertificateExactAssertion: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "serialNumber",
        false,
        $.hasTag(_TagClass.universal, 2)
    ),
    new $.ComponentSpec("issuer", false, $.hasAnyTag),
];

/**
 * @summary The Trailing Root Component Types of CertificateExactAssertion
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_CertificateExactAssertion: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of CertificateExactAssertion
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_CertificateExactAssertion: $.ComponentSpec[] = [];

let _cached_decoder_for_CertificateExactAssertion: $.ASN1Decoder<CertificateExactAssertion> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) CertificateExactAssertion
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {CertificateExactAssertion} The decoded data structure.
 */
export function _decode_CertificateExactAssertion(el: _Element): CertificateExactAssertion {
    if (!_cached_decoder_for_CertificateExactAssertion) {
        _cached_decoder_for_CertificateExactAssertion = function (
            el: _Element
        ): CertificateExactAssertion {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 2) {
                throw new _ConstructionError(
                    "CertificateExactAssertion contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "serialNumber";
            sequence[1].name = "issuer";
            let serialNumber!: CertificateSerialNumber;
            let issuer!: Name;
            serialNumber = _decode_CertificateSerialNumber(sequence[0]);
            issuer = _decode_Name(sequence[1]);
            return new CertificateExactAssertion(
                serialNumber,
                issuer,
                sequence.slice(2)
            );
        };
    }
    return _cached_decoder_for_CertificateExactAssertion(el);
}

let _cached_encoder_for_CertificateExactAssertion: $.ASN1Encoder<CertificateExactAssertion> | null = null;

/**
 * @summary Encodes a(n) CertificateExactAssertion into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The CertificateExactAssertion, encoded as an ASN.1 Element.
 */
export function _encode_CertificateExactAssertion(
    value: CertificateExactAssertion,
    elGetter: $.ASN1Encoder<CertificateExactAssertion>
): _Element {
    if (!_cached_encoder_for_CertificateExactAssertion) {
        _cached_encoder_for_CertificateExactAssertion = function (
            value: CertificateExactAssertion        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = _encode_CertificateSerialNumber(
                value.serialNumber,
                $.DER
            );
            /* REQUIRED   */ components[componentIndex++] = _encode_Name(value.issuer, $.DER);
            if (unrecognizedExtensions) {
                for (let extensionIndex = 0; extensionIndex < unrecognizedExtensions.length; extensionIndex++) {
                    components[componentIndex++] = unrecognizedExtensions[extensionIndex];
                }
            }
            components.length = componentIndex;
            return $._encodeSequence(components, $.DER);
        };
    }
    return _cached_encoder_for_CertificateExactAssertion(value, elGetter);
}


/* eslint-enable */
