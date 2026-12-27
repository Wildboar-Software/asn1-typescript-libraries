/* eslint-disable */
import { ASN1Element as _Element, type OPTIONAL } from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type Time,
    _decode_Time,
    _encode_Time,
} from "../AuthenticationFramework/Time.ta.mjs";
import {
    type DistributionPointName,
    _decode_DistributionPointName,
    _encode_DistributionPointName,
} from "../CertificateExtensions/DistributionPointName.ta.mjs";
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
 * @summary CertificateListExactAssertion
 * @description
 *
 * Exact CRL match: issuer + thisUpdate, optional distributionPoint. DP
 * matches if the stored CRL's issuingDistributionPoint names that DP in at
 * least one name form.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * CertificateListExactAssertion ::= SEQUENCE {
 *   issuer             Name,
 *   thisUpdate         Time,
 *   distributionPoint  DistributionPointName OPTIONAL }
 * ```
 *
 */
export class CertificateListExactAssertion {
    /**
     * @summary `issuer`.
     * @public
     * @readonly
     */
    public readonly issuer: Name;
    /**
     * @summary `thisUpdate`.
     * @public
     * @readonly
     */
    public readonly thisUpdate: Time;
    /**
     * @summary `distributionPoint`.
     * @public
     * @readonly
     */
    public readonly distributionPoint?: OPTIONAL<DistributionPointName>;

    constructor(
        issuer: Name,
        thisUpdate: Time,
        distributionPoint?: OPTIONAL<DistributionPointName>
    ) {
        this.issuer = issuer;
        this.thisUpdate = thisUpdate;
        this.distributionPoint = distributionPoint;
    }

    /**
     * @summary Restructures an object into a CertificateListExactAssertion
     * @description
     *
     * This takes an `object` and converts it to a `CertificateListExactAssertion`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `CertificateListExactAssertion`.
     * @returns {CertificateListExactAssertion}
     */
    public static _from_object(
        _o:
            {
                [_K in keyof CertificateListExactAssertion]: CertificateListExactAssertion[_K];
            }
    ): CertificateListExactAssertion {
        return new CertificateListExactAssertion(
            _o.issuer,
            _o.thisUpdate,
            _o.distributionPoint
        );
    }

    /**
     * @summary RFC 4523 Certificate List Exact Assertion LDAP syntax
     * @description
     *
     * Uses the LDAP CertificateListExactAssertion encoder from
     * `@wildboar/ldap`.
     *
     * @returns The LDAP certificate list exact assertion string
     * @function
     * @public
     */
    public toString(): string {
        return this.toLdapString();
    }

    /**
     * @summary RFC 4523 Certificate List Exact Assertion LDAP syntax, with optional schema lookups
     * @description
     *
     * Same encoding as {@link CertificateListExactAssertion.toString}.
     * Options are forwarded to the LDAP codec so the issuer
     * distinguished name can use schema lookups.
     *
     * @param options Optional schema lookups for the LDAP encoder.
     * @returns The LDAP certificate list exact assertion string
     * @function
     * @public
     */
    public toLdapString(options?: LDAPSyntaxEncoderOptions): string {
        return ldapSyntaxValueToString(
            syntaxEncoders.certificateListExactAssertion,
            _encode_CertificateListExactAssertion(this, $.DER),
            options,
        );
    }

    /**
     * @summary Parse an RFC 4523 Certificate List Exact Assertion string
     * @description
     *
     * Uses the LDAP CertificateListExactAssertion decoder from
     * `@wildboar/ldap`.
     *
     * @param value The LDAP certificate list exact assertion string.
     * @returns The parsed certificate list exact assertion
     * @function
     * @public
     * @static
     */
    public static fromString(value: string): CertificateListExactAssertion {
        return CertificateListExactAssertion.fromLdapString(value);
    }

    /**
     * @summary Parse an RFC 4523 Certificate List Exact Assertion string, with optional schema lookups
     * @description
     *
     * Same decoding as {@link CertificateListExactAssertion.fromString}.
     * Options are forwarded to the LDAP codec so the issuer
     * distinguished name can use schema lookups.
     *
     * @param value The LDAP certificate list exact assertion string.
     * @param options Optional schema lookups for the LDAP decoder.
     * @returns The parsed certificate list exact assertion
     * @function
     * @public
     * @static
     */
    public static fromLdapString(
        value: string,
        options?: LDAPSyntaxDecoderOptions,
    ): CertificateListExactAssertion {
        return _decode_CertificateListExactAssertion(
            ldapSyntaxStringToElement(
                syntaxDecoders.certificateListExactAssertion,
                value,
                options,
            ),
        );
    }
}

/**
 * @summary The Leading Root Component Types of CertificateListExactAssertion
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_CertificateListExactAssertion: $.ComponentSpec[] = [
    new $.ComponentSpec("issuer", false, $.hasAnyTag),
    new $.ComponentSpec("thisUpdate", false, $.hasAnyTag),
    new $.ComponentSpec(
        "distributionPoint",
        true,
        $.hasAnyTag
    ),
];

/**
 * @summary The Trailing Root Component Types of CertificateListExactAssertion
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_CertificateListExactAssertion: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of CertificateListExactAssertion
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_CertificateListExactAssertion: $.ComponentSpec[] = [];

let _cached_decoder_for_CertificateListExactAssertion: $.ASN1Decoder<CertificateListExactAssertion> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) CertificateListExactAssertion
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {CertificateListExactAssertion} The decoded data structure.
 */
export function _decode_CertificateListExactAssertion(el: _Element): CertificateListExactAssertion {
    if (!_cached_decoder_for_CertificateListExactAssertion) {
        _cached_decoder_for_CertificateListExactAssertion = function (
            el: _Element
        ): CertificateListExactAssertion {
            let issuer!: Name;
            let thisUpdate!: Time;
            let distributionPoint: OPTIONAL<DistributionPointName>;
            const callbacks: $.DecodingMap = {
                issuer: (_el: _Element): void => {
                    issuer = _decode_Name(_el);
                },
                thisUpdate: (_el: _Element): void => {
                    thisUpdate = _decode_Time(_el);
                },
                distributionPoint: (_el: _Element): void => {
                    distributionPoint = _decode_DistributionPointName(_el);
                },
            };
            $._parse_sequence(
                el,
                callbacks,
                _root_component_type_list_1_spec_for_CertificateListExactAssertion,
                _extension_additions_list_spec_for_CertificateListExactAssertion,
                _root_component_type_list_2_spec_for_CertificateListExactAssertion,
                undefined
            );
            return new CertificateListExactAssertion(
                issuer,
                thisUpdate,
                distributionPoint
            );
        };
    }
    return _cached_decoder_for_CertificateListExactAssertion(el);
}

let _cached_encoder_for_CertificateListExactAssertion: $.ASN1Encoder<CertificateListExactAssertion> | null = null;

/**
 * @summary Encodes a(n) CertificateListExactAssertion into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The CertificateListExactAssertion, encoded as an ASN.1 Element.
 */
export function _encode_CertificateListExactAssertion(
    value: CertificateListExactAssertion,
    elGetter: $.ASN1Encoder<CertificateListExactAssertion>
): _Element {
    if (!_cached_encoder_for_CertificateListExactAssertion) {
        _cached_encoder_for_CertificateListExactAssertion = function (
            value: CertificateListExactAssertion        ): _Element {
            const components: _Element[] = new Array<_Element>(3);
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = _encode_Name(value.issuer, $.DER);
            /* REQUIRED   */ components[componentIndex++] = _encode_Time(value.thisUpdate, $.DER);
            /* IF_ABSENT  */ if (value.distributionPoint !== undefined) {
                components[componentIndex++] = _encode_DistributionPointName(
                    value.distributionPoint,
                    $.DER
                );
            }
            components.length = componentIndex;
            return $._encodeSequence(components, $.DER);
        };
    }
    return _cached_encoder_for_CertificateListExactAssertion(value, elGetter);
}


/* eslint-enable */
