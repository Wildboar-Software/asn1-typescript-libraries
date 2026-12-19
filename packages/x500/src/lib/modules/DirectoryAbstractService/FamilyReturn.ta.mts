/* eslint-disable */
import {
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type OBJECT_IDENTIFIER,
    type OPTIONAL,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type FamilyReturn_memberSelect,
    _decode_FamilyReturn_memberSelect,
    _encode_FamilyReturn_memberSelect,
    _enum_for_FamilyReturn_memberSelect,
} from "../DirectoryAbstractService/FamilyReturn-memberSelect.ta.mjs";
/**
 * @summary FamilyReturn
 * @description
 *
 * DEFAULT `{memberSelect contributingEntriesOnly}`. `familySelect` order
 * insignificant; no effect if `memberSelect` is `compoundEntry`.
 * Contributing vs participating are the same for Read/ModifyEntry.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * FamilyReturn ::= SEQUENCE {
 *   memberSelect   ENUMERATED {
 *     contributingEntriesOnly   (1),
 *     participatingEntriesOnly  (2),
 *     compoundEntry             (3),
 *     ...},
 *   familySelect   SEQUENCE SIZE (1..MAX) OF OBJECT-CLASS.&id OPTIONAL,
 *   ... }
 * ```
 *
 */
export class FamilyReturn {
    /**
     * @summary `memberSelect`.
     * @description
     *
     * Which compound-entry members to return. Contributing vs
     * participating are the same for Read/ModifyEntry.
     *
     * @public
     * @readonly
     */
    public readonly memberSelect: FamilyReturn_memberSelect;
    /**
     * @summary `familySelect`.
     * @description
     *
     * SEQUENCE SIZE (1..MAX) of structural OC of members immediately
     * subordinate to the ancestor. Order insignificant. Adds those
     * families' child members on top of `memberSelect`. No effect if
     * `memberSelect` is `compoundEntry`.
     *
     * @public
     * @readonly
     */
    public readonly familySelect?: OPTIONAL<OBJECT_IDENTIFIER[]>;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        memberSelect: FamilyReturn_memberSelect,
        familySelect?: OPTIONAL<OBJECT_IDENTIFIER[]>,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.memberSelect = memberSelect;
        this.familySelect = familySelect;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a FamilyReturn
     * @description
     *
     * This takes an `object` and converts it to a `FamilyReturn`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `FamilyReturn`.
     * @returns {FamilyReturn}
     */
    public static _from_object(
        _o: { [_K in keyof FamilyReturn]: FamilyReturn[_K] }
    ): FamilyReturn {
        return new FamilyReturn(
            _o.memberSelect,
            _o.familySelect,
            _o._unrecognizedExtensionsList
        );
    }

    /**
     * @summary The enum used as the type of the component `memberSelect`
     * @public
     * @static
     */

    public static _enum_for_memberSelect: typeof _enum_for_FamilyReturn_memberSelect = _enum_for_FamilyReturn_memberSelect;
}

/**
 * @summary The Leading Root Component Types of FamilyReturn
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_FamilyReturn: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "memberSelect",
        false,
        $.hasTag(_TagClass.universal, 10)
    ),
    new $.ComponentSpec(
        "familySelect",
        true,
        $.hasTag(_TagClass.universal, 16)
    ),
];

/**
 * @summary The Trailing Root Component Types of FamilyReturn
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_FamilyReturn: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of FamilyReturn
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_FamilyReturn: $.ComponentSpec[] = [];

let _cached_decoder_for_FamilyReturn: $.ASN1Decoder<FamilyReturn> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) FamilyReturn
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {FamilyReturn} The decoded data structure.
 */
export function _decode_FamilyReturn(el: _Element): FamilyReturn {
    if (!_cached_decoder_for_FamilyReturn) {
        _cached_decoder_for_FamilyReturn = function (
            el: _Element
        ): FamilyReturn {
            let memberSelect!: FamilyReturn_memberSelect;
            let familySelect: OPTIONAL<OBJECT_IDENTIFIER[]>;
            let _unrecognizedExtensionsList: _Element[] = [];
            const callbacks: $.DecodingMap = {
                memberSelect: (_el: _Element): void => {
                    memberSelect = _decode_FamilyReturn_memberSelect(_el);
                },
                familySelect: (_el: _Element): void => {
                    familySelect = $._decodeSequenceOf<OBJECT_IDENTIFIER>(
                        () => $._decodeObjectIdentifier
                    )(_el);
                },
            };
            $._parse_sequence(
                el,
                callbacks,
                _root_component_type_list_1_spec_for_FamilyReturn,
                _extension_additions_list_spec_for_FamilyReturn,
                _root_component_type_list_2_spec_for_FamilyReturn,
                (ext: _Element): void => {
                    _unrecognizedExtensionsList.push(ext);
                }
            );
            return new FamilyReturn(
                memberSelect,
                familySelect,
                _unrecognizedExtensionsList
            );
        };
    }
    return _cached_decoder_for_FamilyReturn(el);
}

let _cached_encoder_for_FamilyReturn: $.ASN1Encoder<FamilyReturn> | null = null;

/**
 * @summary Encodes a(n) FamilyReturn into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The FamilyReturn, encoded as an ASN.1 Element.
 */
export function _encode_FamilyReturn(
    value: FamilyReturn,
    elGetter: $.ASN1Encoder<FamilyReturn>
): _Element {
    if (!_cached_encoder_for_FamilyReturn) {
        _cached_encoder_for_FamilyReturn = function (
            value: FamilyReturn        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = _encode_FamilyReturn_memberSelect(
                value.memberSelect,
                $.BER
            );
            /* IF_ABSENT  */ if (value.familySelect !== undefined) {
                components[componentIndex++] = $._encodeSequenceOf<OBJECT_IDENTIFIER>(
                    () => $._encodeObjectIdentifier,
                    $.BER
                )(value.familySelect, $.BER);
            }
            if (unrecognizedExtensions) {
                for (let extensionIndex = 0; extensionIndex < unrecognizedExtensions.length; extensionIndex++) {
                    components[componentIndex++] = unrecognizedExtensions[extensionIndex];
                }
            }
            components.length = componentIndex;
            return $._encodeSequence(components, $.BER);
        };
    }
    return _cached_encoder_for_FamilyReturn(value, elGetter);
}


/* eslint-enable */
