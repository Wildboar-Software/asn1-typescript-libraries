/* eslint-disable */
import {
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type OPTIONAL,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    SDSEContent,
    _decode_SDSEContent,
    _encode_SDSEContent,
} from "../DirectoryShadowAbstractService/SDSEContent.ta.mjs";
import {
    type RelativeDistinguishedName,
    _decode_RelativeDistinguishedName,
    _encode_RelativeDistinguishedName,
} from "../InformationFramework/RelativeDistinguishedName.ta.mjs";
import { TotalRefresh } from "../DirectoryShadowAbstractService/TotalRefresh.ta.mjs";

/**
 * @summary Subtree
 * @description
 *
 * One child of a `TotalRefresh` node: RDN plus COMPONENTS OF
 * `TotalRefresh`. Recurses. SET OF siblings is unordered; SIZE (1..MAX)
 * so empty is illegal if the component is present.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * Subtree ::= SEQUENCE {
 *   rdn  RelativeDistinguishedName,
 *   COMPONENTS OF TotalRefresh,
 *   ...}
 * ```
 *
 */
export class Subtree implements TotalRefresh {
    /**
     * @summary `rdn`.
     * @description
     *
     * Primary RDN of this SDSE relative to its parent. Include context
     * lists and all alternative distinguished values unless the
     * agreement's context selection reduced them.
     *
     * @public
     * @readonly
     */
    public readonly rdn: RelativeDistinguishedName;
    /**
     * @summary `sDSE`.
     * @description
     *
     * Content of this SDSE. Absent is legal (glue / subordinates only).
     *
     * @public
     * @readonly
     */
    public readonly sDSE?: OPTIONAL<SDSEContent>; /* REPLICATED_COMPONENT */
    /**
     * @summary `subtree`.
     * @description
     *
     * Further subordinates. Omit if none; do not send empty
     * (SIZE 1..MAX). Unordered.
     *
     * @public
     * @readonly
     */
    public readonly subtree?: OPTIONAL<Subtree[]>; /* REPLICATED_COMPONENT */
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        rdn: RelativeDistinguishedName,
        sDSE?: OPTIONAL<SDSEContent>,
        subtree?: OPTIONAL<Subtree[]>,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.rdn = rdn;
        this.sDSE = sDSE;
        this.subtree = subtree;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a Subtree
     * @description
     *
     * This takes an `object` and converts it to a `Subtree`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `Subtree`.
     * @returns {Subtree}
     */
    public static _from_object(
        _o: { [_K in keyof Subtree]: Subtree[_K] }
    ): Subtree {
        return new Subtree(
            _o.rdn,
            _o.sDSE,
            _o.subtree,
            _o._unrecognizedExtensionsList
        );
    }
}

/**
 * @summary The Leading Root Component Types of Subtree
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_Subtree: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "rdn",
        false,
        $.hasTag(_TagClass.universal, 17)
    ),
    // You cannot spread, because Subtree and TotalRefresh are mutually recursive,
    // so _root_component_type_list_1_spec_for_TotalRefresh will be undefined.
    new $.ComponentSpec(
        "sDSE",
        true,
        $.hasTag(_TagClass.universal, 16)
    ),
    new $.ComponentSpec(
        "subtree",
        true,
        $.hasTag(_TagClass.universal, 17)
    ),
];

/**
 * @summary The Trailing Root Component Types of Subtree
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_Subtree: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of Subtree
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_Subtree: $.ComponentSpec[] = [];

let _cached_decoder_for_Subtree: $.ASN1Decoder<Subtree> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) Subtree
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {Subtree} The decoded data structure.
 */
export function _decode_Subtree(el: _Element): Subtree {
    if (!_cached_decoder_for_Subtree) {
        _cached_decoder_for_Subtree = function (el: _Element): Subtree {
            let rdn!: RelativeDistinguishedName;
            let sDSE: OPTIONAL<SDSEContent>;
            let subtree: OPTIONAL<Subtree[]>;
            let _unrecognizedExtensionsList: _Element[] = [];
            const callbacks: $.DecodingMap = {
                rdn: (_el: _Element): void => {
                    rdn = _decode_RelativeDistinguishedName(_el);
                },
                sDSE: (_el: _Element): void => {
                    sDSE = _decode_SDSEContent(_el);
                },
                subtree: (_el: _Element): void => {
                    subtree = $._decodeSetOf<Subtree>(() => _decode_Subtree)(
                        _el
                    );
                },
            };
            $._parse_sequence(
                el,
                callbacks,
                _root_component_type_list_1_spec_for_Subtree,
                _extension_additions_list_spec_for_Subtree,
                _root_component_type_list_2_spec_for_Subtree,
                (ext: _Element): void => {
                    _unrecognizedExtensionsList.push(ext);
                }
            );
            return new Subtree(
                rdn,
                sDSE,
                subtree,
                _unrecognizedExtensionsList
            );
        };
    }
    return _cached_decoder_for_Subtree(el);
}

let _cached_encoder_for_Subtree: $.ASN1Encoder<Subtree> | null = null;

/**
 * @summary Encodes a(n) Subtree into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The Subtree, encoded as an ASN.1 Element.
 */
export function _encode_Subtree(
    value: Subtree,
    elGetter: $.ASN1Encoder<Subtree>
): _Element {
    if (!_cached_encoder_for_Subtree) {
        _cached_encoder_for_Subtree = function (
            value: Subtree        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                3 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = _encode_RelativeDistinguishedName(
                value.rdn,
                $.DER
            );
            /* IF_ABSENT  */ if (value.sDSE !== undefined) {
                components[componentIndex++] = _encode_SDSEContent(value.sDSE, $.DER);
            }
            /* IF_ABSENT  */ if (value.subtree !== undefined) {
                components[componentIndex++] = $._encodeSetOf<Subtree>(
                    () => _encode_Subtree,
                    $.DER
                )(value.subtree, $.DER);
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
    return _cached_encoder_for_Subtree(value, elGetter);
}


/* eslint-enable */
