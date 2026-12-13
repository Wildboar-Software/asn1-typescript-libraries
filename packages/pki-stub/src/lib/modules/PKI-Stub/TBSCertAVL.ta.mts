/* eslint-disable */
import {
    type OPTIONAL,
    type BOOLEAN,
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
    type AvlSerialNumber,
    _decode_AvlSerialNumber,
    _encode_AvlSerialNumber,
} from "../PKI-Stub/AvlSerialNumber.ta.mjs";
import {
    AlgorithmIdentifier,
    _decode_AlgorithmIdentifier,
    _encode_AlgorithmIdentifier,
} from "../PKI-Stub/AlgorithmIdentifier.ta.mjs";
import { type Name, _decode_Name, _encode_Name } from "../PKI-Stub/Name.ta.mjs";
import {
    TBSCertAVL_entries_Item,
    _decode_TBSCertAVL_entries_Item,
    _encode_TBSCertAVL_entries_Item,
} from "../PKI-Stub/TBSCertAVL-entries-Item.ta.mjs";
import {
    type Extensions,
    _decode_Extensions,
    _encode_Extensions,
} from "../PKI-Stub/Extensions.ta.mjs";

/**
 * @summary TBSCertAVL
 * @description
 *
 * To-be-signed authorization and validation list.
 *
 * `version` shall be absent or v1. `serialNumber` shall be present if the
 * authorizer places more than one AVL in the same entity (and should be present
 * if more AVLs may be added later); uniqueness is per authorizer within that
 * entity. `signature` shall match the algorithm used to sign the AVL.
 * `issuer` is the authorizer's DN and shall match the subject of the public-key
 * certificate used to verify the AVL signature.
 *
 * `constrained` is `TRUE` for a constrained AVL entity (entries shall use
 * `certIdentifier`, not `entityGroup`) and `FALSE` for a non-constrained one
 * (may name an entity group by a DN prefix of the subjects' DNs).
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * TBSCertAVL ::= SEQUENCE {
 *   version               [0]  IMPLICIT Version DEFAULT v1,
 *   serialNumber               AvlSerialNumber OPTIONAL,
 *   signature                  AlgorithmIdentifier {{SupportedAlgorithms}},
 *   issuer                     Name,
 *   constrained                BOOLEAN,
 *   entries                    SEQUENCE (SIZE (1..MAX)) OF SEQUENCE {
 *     idType                     CHOICE {
 *       certIdentifier        [0]  PKCertIdentifier,
 *       entityGroup                DistinguishedName, -- only for constrained = FALSE
 *       ... },
 *     scope                 [0]  IMPLICIT ScopeRestrictions OPTIONAL,
 *     entryExtensions       [1]  IMPLICIT Extensions OPTIONAL,
 *     ... },
 *   ...,
 *   ...,
 *   avlExtensions              Extensions OPTIONAL }
 * ```
 *
 */
export class TBSCertAVL {
    /**
     * @summary `version`.
     * @description
     *
     * Shall be absent or v1.
     *
     * @public
     * @readonly
     */
    public readonly version: OPTIONAL<Version>;

    /**
     * @summary `serialNumber`.
     * @description
     *
     * Required if this authorizer places more than one AVL in the entity;
     * unique per authorizer within that entity.
     *
     * @public
     * @readonly
     */
    public readonly serialNumber: OPTIONAL<AvlSerialNumber>;

    /**
     * @summary `signature`.
     * @description
     *
     * Shall match the algorithm used to sign the AVL.
     *
     * @public
     * @readonly
     */
    public readonly signature: AlgorithmIdentifier;

    /**
     * @summary `issuer`.
     * @description
     *
     * Authorizer DN; shall match the subject of the public-key certificate
     * used to verify the AVL signature.
     *
     * @public
     * @readonly
     */
    public readonly issuer: Name;

    /**
     * @summary `constrained`.
     * @description
     *
     * `TRUE` if this AVL is for a constrained AVL entity: entries shall
     * identify a specific certificate, not an `entityGroup` DN prefix.
     *
     * @public
     * @readonly
     */
    public readonly constrained: BOOLEAN;

    /**
     * @summary `entries`.
     * @public
     * @readonly
     */
    public readonly entries: TBSCertAVL_entries_Item[];

    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    /**
     * @summary `avlExtensions`.
     * @public
     * @readonly
     */
    public readonly avlExtensions?: OPTIONAL<Extensions>;

    constructor(
        version: OPTIONAL<Version>,
        serialNumber: OPTIONAL<AvlSerialNumber>,
        signature: AlgorithmIdentifier,
        issuer: Name,
        constrained: BOOLEAN,
        entries: TBSCertAVL_entries_Item[],
        _unrecognizedExtensionsList: _Element[] = [],
        avlExtensions?: OPTIONAL<Extensions>
    ) {
        this.version = version;
        this.serialNumber = serialNumber;
        this.signature = signature;
        this.issuer = issuer;
        this.constrained = constrained;
        this.entries = entries;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
        this.avlExtensions = avlExtensions;
    }

    /**
     * @summary Restructures an object into a TBSCertAVL
     * @description
     *
     * This takes an `object` and converts it to a `TBSCertAVL`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `TBSCertAVL`.
     * @returns {TBSCertAVL}
     */
    public static _from_object(
        _o: { [_K in keyof TBSCertAVL]: TBSCertAVL[_K] }
    ): TBSCertAVL {
        return new TBSCertAVL(
            _o.version,
            _o.serialNumber,
            _o.signature,
            _o.issuer,
            _o.constrained,
            _o.entries,
            _o._unrecognizedExtensionsList,
            _o.avlExtensions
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
}

/**
 * @summary The Leading Root Component Types of TBSCertAVL
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_TBSCertAVL: $.ComponentSpec[] =
    [
        new $.ComponentSpec(
            "version",
            true,
            $.hasTag(_TagClass.context, 0)
        ),
        new $.ComponentSpec(
            "serialNumber",
            true,
            $.hasTag(_TagClass.universal, 2)
        ),
        new $.ComponentSpec(
            "signature",
            false,
            $.hasTag(_TagClass.universal, 16)
        ),
        new $.ComponentSpec("issuer", false, $.hasAnyTag),
        new $.ComponentSpec(
            "constrained",
            false,
            $.hasTag(_TagClass.universal, 1)
        ),
        new $.ComponentSpec(
            "entries",
            false,
            $.hasTag(_TagClass.universal, 16)
        ),
    ];

/**
 * @summary The Trailing Root Component Types of TBSCertAVL
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_TBSCertAVL: $.ComponentSpec[] =
    [
        new $.ComponentSpec(
            "avlExtensions",
            true,
            $.hasTag(_TagClass.universal, 16)
        ),
    ];

/**
 * @summary The Extension Addition Component Types of TBSCertAVL
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_TBSCertAVL: $.ComponentSpec[] =
    [];

/**
 * @summary Decodes an ASN.1 element into a(n) TBSCertAVL
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {TBSCertAVL} The decoded data structure.
 */
export function _decode_TBSCertAVL(el: _Element): TBSCertAVL {
    let version: OPTIONAL<Version> =
        TBSCertAVL._default_value_for_version;
    let serialNumber: OPTIONAL<AvlSerialNumber>;
    let signature!: AlgorithmIdentifier;
    let issuer!: Name;
    let constrained!: BOOLEAN;
    let entries!: TBSCertAVL_entries_Item[];
    let _unrecognizedExtensionsList: _Element[] = [];
    let avlExtensions: OPTIONAL<Extensions>;
    const callbacks: $.DecodingMap = {
        version: (_el: _Element): void => {
            version = $._decode_implicit<Version>(
                () => _decode_Version
            )(_el);
        },
        serialNumber: (_el: _Element): void => {
            serialNumber = _decode_AvlSerialNumber(_el);
        },
        signature: (_el: _Element): void => {
            signature = _decode_AlgorithmIdentifier(_el);
        },
        issuer: (_el: _Element): void => {
            issuer = _decode_Name(_el);
        },
        constrained: (_el: _Element): void => {
            constrained = $._decodeBoolean(_el);
        },
        entries: (_el: _Element): void => {
            entries = $._decodeSequenceOf<TBSCertAVL_entries_Item>(
                () => _decode_TBSCertAVL_entries_Item
            )(_el);
        },
        avlExtensions: (_el: _Element): void => {
            avlExtensions = _decode_Extensions(_el);
        },
    };
    $._parse_sequence(
        el,
        callbacks,
        _root_component_type_list_1_spec_for_TBSCertAVL,
        _extension_additions_list_spec_for_TBSCertAVL,
        _root_component_type_list_2_spec_for_TBSCertAVL,
        (ext: _Element): void => {
            _unrecognizedExtensionsList.push(ext);
        }
    );
    return new TBSCertAVL(
        version,
        serialNumber,
        signature,
        issuer,
        constrained,
        entries,
        _unrecognizedExtensionsList,
        avlExtensions
    );
}

/**
 * @summary Encodes a(n) TBSCertAVL into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The TBSCertAVL, encoded as an ASN.1 Element.
 */
export function _encode_TBSCertAVL(value: TBSCertAVL): _Element {
    const components: _Element[] = [];
    if (value.version != TBSCertAVL._default_value_for_version) {
        const c = $._encode_implicit(
            _TagClass.context,
            0,
            () => _encode_Version,
            $.BER
        )(value.version, $.BER);
        components.push(c);
    }
    if (value.serialNumber !== undefined) {
        const c = _encode_AvlSerialNumber(value.serialNumber, $.BER);
        components.push(c);
    }
    components.push(_encode_AlgorithmIdentifier(value.signature, $.BER));
    components.push(_encode_Name(value.issuer, $.BER));
    components.push($._encodeBoolean(value.constrained, $.BER));
    components.push($._encodeSequenceOf<TBSCertAVL_entries_Item>(
        () => _encode_TBSCertAVL_entries_Item,
        $.BER
    )(value.entries, $.BER));
    for (const extension of value._unrecognizedExtensionsList ?? []) {
        components.push(extension);
    }
    if (value.avlExtensions?.length) {
        components.push(_encode_Extensions(value.avlExtensions, $.BER));
    }
    return $._encodeSequence(components, $.BER);
}


/* eslint-enable */
