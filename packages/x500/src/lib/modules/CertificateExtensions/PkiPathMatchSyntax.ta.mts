/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type Name,
    _decode_Name,
    _encode_Name,
} from "../InformationFramework/Name.ta.mjs";
/**
 * @summary PkiPathMatchSyntax
 * @description
 *
 * Matches a PkiPath if firstIssuer equals the first cert's issuer and
 * lastSubject equals the last cert's subject. Both required. DN comparison
 * is distinguishedNameMatch (X.501 order: root first, opposite of LDAP).
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * PkiPathMatchSyntax ::= SEQUENCE {
 *   firstIssuer  Name,
 *   lastSubject  Name,
 *   ... }
 * ```
 *
 */
export class PkiPathMatchSyntax {
    /**
     * @summary `firstIssuer`.
     * @public
     * @readonly
     */
    public readonly firstIssuer: Name;
    /**
     * @summary `lastSubject`.
     * @public
     * @readonly
     */
    public readonly lastSubject: Name;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        firstIssuer: Name,
        lastSubject: Name,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.firstIssuer = firstIssuer;
        this.lastSubject = lastSubject;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a PkiPathMatchSyntax
     * @description
     *
     * This takes an `object` and converts it to a `PkiPathMatchSyntax`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `PkiPathMatchSyntax`.
     * @returns {PkiPathMatchSyntax}
     */
    public static _from_object(
        _o: { [_K in keyof PkiPathMatchSyntax]: PkiPathMatchSyntax[_K] }
    ): PkiPathMatchSyntax {
        return new PkiPathMatchSyntax(
            _o.firstIssuer,
            _o.lastSubject,
            _o._unrecognizedExtensionsList
        );
    }
}

/**
 * @summary The Leading Root Component Types of PkiPathMatchSyntax
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_PkiPathMatchSyntax: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "firstIssuer",
        false,
        $.hasAnyTag
    ),
    new $.ComponentSpec(
        "lastSubject",
        false,
        $.hasAnyTag
    ),
];

/**
 * @summary The Trailing Root Component Types of PkiPathMatchSyntax
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_PkiPathMatchSyntax: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of PkiPathMatchSyntax
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_PkiPathMatchSyntax: $.ComponentSpec[] = [];

let _cached_decoder_for_PkiPathMatchSyntax: $.ASN1Decoder<PkiPathMatchSyntax> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) PkiPathMatchSyntax
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {PkiPathMatchSyntax} The decoded data structure.
 */
export function _decode_PkiPathMatchSyntax(el: _Element): PkiPathMatchSyntax {
    if (!_cached_decoder_for_PkiPathMatchSyntax) {
        _cached_decoder_for_PkiPathMatchSyntax = function (
            el: _Element
        ): PkiPathMatchSyntax {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 2) {
                throw new _ConstructionError(
                    "PkiPathMatchSyntax contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "firstIssuer";
            sequence[1].name = "lastSubject";
            let firstIssuer!: Name;
            let lastSubject!: Name;
            firstIssuer = _decode_Name(sequence[0]);
            lastSubject = _decode_Name(sequence[1]);
            return new PkiPathMatchSyntax(
                firstIssuer,
                lastSubject,
                sequence.slice(2)
            );
        };
    }
    return _cached_decoder_for_PkiPathMatchSyntax(el);
}

let _cached_encoder_for_PkiPathMatchSyntax: $.ASN1Encoder<PkiPathMatchSyntax> | null = null;

/**
 * @summary Encodes a(n) PkiPathMatchSyntax into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The PkiPathMatchSyntax, encoded as an ASN.1 Element.
 */
export function _encode_PkiPathMatchSyntax(
    value: PkiPathMatchSyntax,
    elGetter: $.ASN1Encoder<PkiPathMatchSyntax>
): _Element {
    if (!_cached_encoder_for_PkiPathMatchSyntax) {
        _cached_encoder_for_PkiPathMatchSyntax = function (
            value: PkiPathMatchSyntax        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = _encode_Name(
                value.firstIssuer,
                $.DER
            );
            /* REQUIRED   */ components[componentIndex++] = _encode_Name(
                value.lastSubject,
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
    return _cached_encoder_for_PkiPathMatchSyntax(value, elGetter);
}


/* eslint-enable */
