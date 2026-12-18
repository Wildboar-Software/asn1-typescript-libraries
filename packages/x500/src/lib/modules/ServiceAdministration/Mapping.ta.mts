/* eslint-disable */
import {
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type INTEGER,
    type OBJECT_IDENTIFIER,
    type OPTIONAL,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";

/**
 * @summary Mapping
 * @description
 *
 * Mapping-based matching function plus `level` (DEFAULT 0). Negative `level` is
 * tightening. Ignored if the mapping's `&userControl` is set and the request
 * includes `extendedArea` (that value is used instead).
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * Mapping ::= SEQUENCE {
 *   mappingFunction  OBJECT IDENTIFIER (CONSTRAINED BY {-- shall be an--
 *                      -- object identifier of a mapping-based matching algorithm -- }),
 *   level            INTEGER DEFAULT 0,
 *   ... }
 * ```
 *
 */
export class Mapping {
    /**
     * @summary `mappingFunction`.
     * @public
     * @readonly
     */
    public readonly mappingFunction: OBJECT_IDENTIFIER;
    /**
     * @summary `level`.
     * @public
     * @readonly
     */
    public readonly level?: OPTIONAL<INTEGER>;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        mappingFunction: OBJECT_IDENTIFIER,
        level?: OPTIONAL<INTEGER>,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.mappingFunction = mappingFunction;
        this.level = level;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a Mapping
     * @description
     *
     * This takes an `object` and converts it to a `Mapping`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `Mapping`.
     * @returns {Mapping}
     */
    public static _from_object(
        _o: { [_K in keyof Mapping]: Mapping[_K] }
    ): Mapping {
        return new Mapping(
            _o.mappingFunction,
            _o.level,
            _o._unrecognizedExtensionsList
        );
    }

    /**
     * @summary Getter that returns the default value for `level`.
     * @public
     * @static
     * @method
     */
    public static get _default_value_for_level(): INTEGER {
        return 0;
    }
}

/**
 * @summary The Leading Root Component Types of Mapping
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_Mapping: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "mappingFunction",
        false,
        $.hasTag(_TagClass.universal, 6)
    ),
    new $.ComponentSpec(
        "level",
        true,
        $.hasTag(_TagClass.universal, 2)
    ),
];

/**
 * @summary The Trailing Root Component Types of Mapping
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_Mapping: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of Mapping
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_Mapping: $.ComponentSpec[] = [];

let _cached_decoder_for_Mapping: $.ASN1Decoder<Mapping> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) Mapping
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {Mapping} The decoded data structure.
 */
export function _decode_Mapping(el: _Element): Mapping {
    if (!_cached_decoder_for_Mapping) {
        _cached_decoder_for_Mapping = function (el: _Element): Mapping {
            let mappingFunction!: OBJECT_IDENTIFIER;
            let level: OPTIONAL<INTEGER> = Mapping._default_value_for_level;
            let _unrecognizedExtensionsList: _Element[] = [];
            const callbacks: $.DecodingMap = {
                mappingFunction: (_el: _Element): void => {
                    mappingFunction = $._decodeObjectIdentifier(_el);
                },
                level: (_el: _Element): void => {
                    level = $._decodeInteger(_el);
                },
            };
            $._parse_sequence(
                el,
                callbacks,
                _root_component_type_list_1_spec_for_Mapping,
                _extension_additions_list_spec_for_Mapping,
                _root_component_type_list_2_spec_for_Mapping,
                (ext: _Element): void => {
                    _unrecognizedExtensionsList.push(ext);
                }
            );
            return new Mapping(
                mappingFunction,
                level,
                _unrecognizedExtensionsList
            );
        };
    }
    return _cached_decoder_for_Mapping(el);
}

let _cached_encoder_for_Mapping: $.ASN1Encoder<Mapping> | null = null;

/**
 * @summary Encodes a(n) Mapping into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The Mapping, encoded as an ASN.1 Element.
 */
export function _encode_Mapping(
    value: Mapping,
    elGetter: $.ASN1Encoder<Mapping>
): _Element {
    if (!_cached_encoder_for_Mapping) {
        _cached_encoder_for_Mapping = function (
            value: Mapping        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = $._encodeObjectIdentifier(
                value.mappingFunction,
                $.DER
            );
            /* IF_DEFAULT */ if (
                value.level !== undefined
                && !$.deepEq(
                    value.level,
                    Mapping._default_value_for_level
                )
            ) {
                components[componentIndex++] = $._encodeInteger(value.level, $.DER);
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
    return _cached_encoder_for_Mapping(value, elGetter);
}


/* eslint-enable */
