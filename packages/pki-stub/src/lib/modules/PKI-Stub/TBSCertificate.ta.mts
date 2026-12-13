/* eslint-disable */
import {
    type OPTIONAL,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    ASN1Construction as _Construction,
    ASN1UniversalType as _UniversalType,
    ObjectIdentifier as _OID,
    External as _External,
    EmbeddedPDV as _PDV,
    ASN1ConstructionError as _ConstructionError,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type Version,
    v1 /* IMPORTED_SHORT_NAMED_INTEGER */,
    _decode_Version,
    _encode_Version,
} from "../PKI-Stub/Version.ta.mjs";
import {
    type CertificateSerialNumber,
    _decode_CertificateSerialNumber,
    _encode_CertificateSerialNumber,
} from "../PKI-Stub/CertificateSerialNumber.ta.mjs";
import {
    AlgorithmIdentifier,
    _decode_AlgorithmIdentifier,
    _encode_AlgorithmIdentifier,
} from "../PKI-Stub/AlgorithmIdentifier.ta.mjs";
import { type Name, _decode_Name, _encode_Name } from "../PKI-Stub/Name.ta.mjs";
import {
    Validity,
    _decode_Validity,
    _encode_Validity,
} from "../PKI-Stub/Validity.ta.mjs";
import {
    SubjectPublicKeyInfo,
    _decode_SubjectPublicKeyInfo,
    _encode_SubjectPublicKeyInfo,
} from "../PKI-Stub/SubjectPublicKeyInfo.ta.mjs";
import {
    type UniqueIdentifier,
    _decode_UniqueIdentifier,
    _encode_UniqueIdentifier,
} from "../PKI-Stub/UniqueIdentifier.ta.mjs";
import {
    type Extensions,
    _decode_Extensions,
    _encode_Extensions,
} from "../PKI-Stub/Extensions.ta.mjs";

/**
 * @summary TBSCertificate
 * @description
 *
 * To-be-signed public-key certificate. Shall be DER-encoded when the signature
 * is generated. If the received encoding is BER, an otherwise valid signature
 * fails unless the verifier re-encodes with DER (a local policy choice).
 *
 * `version` defaults to v1 (`0`). Presence of `issuerUniqueIdentifier` or
 * `subjectUniqueIdentifier` requires v2 or v3; presence of `extensions`
 * requires v3. Those unique-identifier fields are deprecated (RFC 5280 forbids
 * them).
 *
 * `serialNumber` is unique per issuing CA but need not be sequential.
 * `signature` identifies the algorithm used to sign the certificate and shall
 * match the algorithm identifier in the outer {@link SIGNED}. `issuer` shall be
 * a non-empty DN. `subject` may be an empty DN only for an end-entity
 * certificate that also has a critical `subjectAltName` extension.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * TBSCertificate ::= SEQUENCE {
 *   version                  [0]  Version DEFAULT v1,
 *   serialNumber                  CertificateSerialNumber,
 *   signature                     AlgorithmIdentifier{{SupportedAlgorithms}},
 *   issuer                        Name,
 *   validity                      Validity,
 *   subject                       Name,
 *   subjectPublicKeyInfo          SubjectPublicKeyInfo,
 *   issuerUniqueIdentifier   [1] IMPLICIT UniqueIdentifier OPTIONAL,
 *   ...,
 *   --[[2:  if present, version shall be v2 or v3
 *   subjectUniqueIdentifier  [2] IMPLICIT UniqueIdentifier OPTIONAL--]]--,
 *   --[[3:  if present, version shall be v2 or v3
 *   extensions               [3]  Extensions OPTIONAL --]]
 *   -- If present, version shall be v3]]
 *  } (CONSTRAINED BY { -- shall be DER encoded -- } )
 * ```
 *
 */
export class TBSCertificate {
    /**
     * @summary `version`.
     * @description
     *
     * Named INTEGER: `v1` is 0, `v2` is 1, `v3` is 2. Defaults to v1.
     * Unique identifiers require v2 or v3; `extensions` requires v3.
     *
     * @public
     * @readonly
     */
    public readonly version: OPTIONAL<Version>;

    /**
     * @summary `serialNumber`.
     * @description
     *
     * Unique for this issuer; need not be sequential. See
     * {@link CertificateSerialNumber} for the negative-INTEGER / RFC 5280
     * clash.
     *
     * @public
     * @readonly
     */
    public readonly serialNumber: CertificateSerialNumber;

    /**
     * @summary `signature`.
     * @description
     *
     * Algorithm used to sign the certificate. Shall equal the
     * `algorithmIdentifier` of the outer {@link SIGNED}.
     *
     * @public
     * @readonly
     */
    public readonly signature: AlgorithmIdentifier;

    /**
     * @summary `issuer`.
     * @description
     *
     * Distinguished name of the issuing CA. Shall be non-empty.
     *
     * @public
     * @readonly
     */
    public readonly issuer: Name;

    /**
     * @summary `validity`.
     * @public
     * @readonly
     */
    public readonly validity: Validity;

    /**
     * @summary `subject`.
     * @description
     *
     * Entity bound to `subjectPublicKey`. May be an empty DN only for an
     * end-entity certificate that also has a critical `subjectAltName`
     * extension; otherwise shall be a non-empty DN.
     *
     * @public
     * @readonly
     */
    public readonly subject: Name;

    /**
     * @summary `subjectPublicKeyInfo`.
     * @public
     * @readonly
     */
    public readonly subjectPublicKeyInfo: SubjectPublicKeyInfo;

    /**
     * @summary `issuerUniqueIdentifier`.
     * @description
     *
     * Deprecated disambiguator for reused issuer DNs. Requires version v2
     * or v3. IETF RFC 5280 forbids this field.
     *
     * @public
     * @readonly
     */
    public readonly issuerUniqueIdentifier?: OPTIONAL<UniqueIdentifier>;

    /**
     * @summary `subjectUniqueIdentifier`.
     * @description
     *
     * Deprecated disambiguator for reused subject DNs. Requires version v2
     * or v3. IETF RFC 5280 forbids this field.
     *
     * @public
     * @readonly
     */
    public readonly subjectUniqueIdentifier?: OPTIONAL<UniqueIdentifier>;

    /**
     * @summary `extensions`.
     * @description
     *
     * If present, `version` shall be v3.
     *
     * @public
     * @readonly
     */
    public readonly extensions?: OPTIONAL<Extensions>;

    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        version: OPTIONAL<Version>,
        serialNumber: CertificateSerialNumber,
        signature: AlgorithmIdentifier,
        issuer: Name,
        validity: Validity,
        subject: Name,
        subjectPublicKeyInfo: SubjectPublicKeyInfo,
        issuerUniqueIdentifier?: OPTIONAL<UniqueIdentifier>,
        subjectUniqueIdentifier?: OPTIONAL<UniqueIdentifier>,
        extensions?: OPTIONAL<Extensions>,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.version = version;
        this.serialNumber = serialNumber;
        this.signature = signature;
        this.issuer = issuer;
        this.validity = validity;
        this.subject = subject;
        this.subjectPublicKeyInfo = subjectPublicKeyInfo;
        this.issuerUniqueIdentifier = issuerUniqueIdentifier;
        this.subjectUniqueIdentifier = subjectUniqueIdentifier;
        this.extensions = extensions;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a TBSCertificate
     * @description
     *
     * This takes an `object` and converts it to a `TBSCertificate`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `TBSCertificate`.
     * @returns {TBSCertificate}
     */
    public static _from_object(
        _o: { [_K in keyof TBSCertificate]: TBSCertificate[_K] }
    ): TBSCertificate {
        return new TBSCertificate(
            _o.version,
            _o.serialNumber,
            _o.signature,
            _o.issuer,
            _o.validity,
            _o.subject,
            _o.subjectPublicKeyInfo,
            _o.issuerUniqueIdentifier,
            _o.subjectUniqueIdentifier,
            _o.extensions,
            _o._unrecognizedExtensionsList
        );
    }

    /**
     * @summary Getter that returns the default value for `version`.
     * @public
     * @static
     * @method
     */
    public static get _default_value_for_version(): Version {
        return v1;
    }

    /**
     * @summary Check whether an instant falls within this certificate's validity period.
     * @description
     *
     * Both `notBefore` and `notAfter` of {@link Validity} are inclusive.
     *
     * @param {Date} date The asserted instant.
     * @returns {boolean} `true` if `date` is within this certificate's validity period.
     * @method
     */
    public isWithinValidityPeriodAt(date: Date): boolean {
        return this.validity.contains(date);
    }
}

/**
 * @summary The Leading Root Component Types of TBSCertificate
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_TBSCertificate: $.ComponentSpec[] =
    [
        new $.ComponentSpec(
            "version",
            true,
            $.hasTag(_TagClass.context, 0)
        ),
        new $.ComponentSpec(
            "serialNumber",
            false,
            $.hasTag(_TagClass.universal, 2)
        ),
        new $.ComponentSpec(
            "signature",
            false,
            $.hasTag(_TagClass.universal, 16)
        ),
        new $.ComponentSpec("issuer", false, $.hasAnyTag),
        new $.ComponentSpec(
            "validity",
            false,
            $.hasTag(_TagClass.universal, 16)
        ),
        new $.ComponentSpec(
            "subject",
            false,
            $.hasAnyTag
        ),
        new $.ComponentSpec(
            "subjectPublicKeyInfo",
            false,
            $.hasTag(_TagClass.universal, 16)
        ),
        new $.ComponentSpec(
            "issuerUniqueIdentifier",
            true,
            $.hasTag(_TagClass.context, 1)
        ),
    ];

/**
 * @summary The Trailing Root Component Types of TBSCertificate
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_TBSCertificate: $.ComponentSpec[] =
    [];

/**
 * @summary The Extension Addition Component Types of TBSCertificate
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_TBSCertificate: $.ComponentSpec[] =
    [
        new $.ComponentSpec(
            "subjectUniqueIdentifier",
            true,
            $.hasTag(_TagClass.context, 2)
        ),
        new $.ComponentSpec(
            "extensions",
            true,
            $.hasTag(_TagClass.context, 3)
        ),
    ];

/**
 * @summary Decodes an ASN.1 element into a(n) TBSCertificate
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {TBSCertificate} The decoded data structure.
 */
export function _decode_TBSCertificate(el: _Element): TBSCertificate {
    let version: OPTIONAL<Version> = TBSCertificate._default_value_for_version;
    let serialNumber!: CertificateSerialNumber;
    let signature!: AlgorithmIdentifier;
    let issuer!: Name;
    let validity!: Validity;
    let subject!: Name;
    let subjectPublicKeyInfo!: SubjectPublicKeyInfo;
    let issuerUniqueIdentifier: OPTIONAL<UniqueIdentifier>;
    let subjectUniqueIdentifier: OPTIONAL<UniqueIdentifier>;
    let extensions: OPTIONAL<Extensions>;
    let _unrecognizedExtensionsList: _Element[] = [];
    const callbacks: $.DecodingMap = {
        version: (_el: _Element): void => {
            version = $._decode_explicit<Version>(
                () => _decode_Version
            )(_el);
        },
        serialNumber: (_el: _Element): void => {
            serialNumber = _decode_CertificateSerialNumber(_el);
        },
        signature: (_el: _Element): void => {
            signature = _decode_AlgorithmIdentifier(_el);
        },
        issuer: (_el: _Element): void => {
            issuer = _decode_Name(_el);
        },
        validity: (_el: _Element): void => {
            validity = _decode_Validity(_el);
        },
        subject: (_el: _Element): void => {
            subject = _decode_Name(_el);
        },
        subjectPublicKeyInfo: (_el: _Element): void => {
            subjectPublicKeyInfo = _decode_SubjectPublicKeyInfo(_el);
        },
        issuerUniqueIdentifier: (_el: _Element): void => {
            issuerUniqueIdentifier =
                $._decode_implicit<UniqueIdentifier>(
                    () => _decode_UniqueIdentifier
                )(_el);
        },
        subjectUniqueIdentifier: (_el: _Element): void => {
            subjectUniqueIdentifier =
                $._decode_implicit<UniqueIdentifier>(
                    () => _decode_UniqueIdentifier
                )(_el);
        },
        extensions: (_el: _Element): void => {
            extensions = $._decode_explicit<Extensions>(
                () => _decode_Extensions
            )(_el);
        },
    };
    $._parse_sequence(
        el,
        callbacks,
        _root_component_type_list_1_spec_for_TBSCertificate,
        _extension_additions_list_spec_for_TBSCertificate,
        _root_component_type_list_2_spec_for_TBSCertificate,
        (ext: _Element): void => {
            _unrecognizedExtensionsList.push(ext);
        }
    );
    return new TBSCertificate(
        version,
        serialNumber,
        signature,
        issuer,
        validity,
        subject,
        subjectPublicKeyInfo,
        issuerUniqueIdentifier,
        subjectUniqueIdentifier,
        extensions,
        _unrecognizedExtensionsList
    );
}

/**
 * @summary Encodes a(n) TBSCertificate into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The TBSCertificate, encoded as an ASN.1 Element.
 */
export function _encode_TBSCertificate(value: TBSCertificate): _Element {
    const components: _Element[] = [];
    if (value.version != TBSCertificate._default_value_for_version) {
        const c = $._encode_explicit(
            _TagClass.context,
            0,
            () => _encode_Version,
            $.BER
        )(value.version, $.BER);
        components.push(c);
    }
    components.push(_encode_CertificateSerialNumber(value.serialNumber, $.BER));
    components.push(_encode_AlgorithmIdentifier(value.signature, $.BER));
    components.push(_encode_Name(value.issuer, $.BER));
    components.push(_encode_Validity(value.validity, $.BER));
    components.push(_encode_Name(value.subject, $.BER));
    components.push(_encode_SubjectPublicKeyInfo(
        value.subjectPublicKeyInfo,
        $.BER
    ));
    if (value.issuerUniqueIdentifier) {
        const c = $._encode_implicit(
            _TagClass.context,
            1,
            () => _encode_UniqueIdentifier,
            $.BER
        )(value.issuerUniqueIdentifier, $.BER);
        components.push(c);
    }
    if (value.subjectUniqueIdentifier) {
        const c = $._encode_implicit(
            _TagClass.context,
            2,
            () => _encode_UniqueIdentifier,
            $.BER
        )(value.subjectUniqueIdentifier, $.BER);
        components.push(c);
    }
    if (value.extensions?.length) {
        const c = $._encode_explicit(
            _TagClass.context,
            3,
            () => _encode_Extensions,
            $.BER
        )(value.extensions, $.BER);
        components.push(c);
    }
    for (const extension of value._unrecognizedExtensionsList ?? []) {
        components.push(extension);
    }
    return $._encodeSequence(components, $.BER);
}


/* eslint-enable */
