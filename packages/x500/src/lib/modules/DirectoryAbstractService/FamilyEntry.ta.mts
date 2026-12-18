/* eslint-disable */
import {
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type OPTIONAL,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    FamilyEntries,
    _decode_FamilyEntries,
    _encode_FamilyEntries,
} from "../DirectoryAbstractService/FamilyEntries.ta.mjs";
import {
    type FamilyEntry_information_Item,
    _decode_FamilyEntry_information_Item,
    _encode_FamilyEntry_information_Item,
} from "../DirectoryAbstractService/FamilyEntry-information-Item.ta.mjs";
import {
    type RelativeDistinguishedName,
    _decode_RelativeDistinguishedName,
    _encode_RelativeDistinguishedName,
} from "../InformationFramework/RelativeDistinguishedName.ta.mjs";
/**
 * @summary FamilyEntry
 * @description
 *
 * One selected family member. `information` SEQUENCE OF (order from the
 * member); empty if no attrs selected. Nested `family_info` SEQUENCE SIZE
 * (1..MAX) optional. Unselected members omitted unless superior to a
 * selected member.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * FamilyEntry ::= SEQUENCE {
 *   rdn            RelativeDistinguishedName,
 *   information    SEQUENCE OF CHOICE {
 *     attributeType  AttributeType,
 *     attribute      Attribute{{SupportedAttributes}},
 *     ...},
 *   family-info    SEQUENCE SIZE (1..MAX) OF FamilyEntries OPTIONAL,
 *   ... }
 * ```
 *
 */
export class FamilyEntry {
    /**
     * @summary `rdn`.
     * @description
     *
     * RDN of this family member relative to its immediate superior.
     *
     * @public
     * @readonly
     */
    public readonly rdn: RelativeDistinguishedName;
    /**
     * @summary `information`.
     * @description
     *
     * SEQUENCE OF (order from the member). Empty if no attrs selected.
     * `infoTypes` applies here, not to the carrier.
     *
     * @public
     * @readonly
     */
    public readonly information: FamilyEntry_information_Item[];
    /**
     * @summary `family_info`.
     * @description
     *
     * Nested families SEQUENCE SIZE (1..MAX). Split by structural OC of
     * immediately subordinate members.
     *
     * @public
     * @readonly
     */
    public readonly family_info?: OPTIONAL<FamilyEntries[]>;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        rdn: RelativeDistinguishedName,
        information: FamilyEntry_information_Item[],
        family_info?: OPTIONAL<FamilyEntries[]>,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.rdn = rdn;
        this.information = information;
        this.family_info = family_info;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a FamilyEntry
     * @description
     *
     * This takes an `object` and converts it to a `FamilyEntry`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `FamilyEntry`.
     * @returns {FamilyEntry}
     */
    public static _from_object(
        _o: { [_K in keyof FamilyEntry]: FamilyEntry[_K] }
    ): FamilyEntry {
        return new FamilyEntry(
            _o.rdn,
            _o.information,
            _o.family_info,
            _o._unrecognizedExtensionsList
        );
    }
}

/**
 * @summary The Leading Root Component Types of FamilyEntry
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_FamilyEntry: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "rdn",
        false,
        $.hasTag(_TagClass.universal, 17)
    ),
    new $.ComponentSpec(
        "information",
        false,
        $.hasTag(_TagClass.universal, 16)
    ),
    new $.ComponentSpec(
        "family-info",
        true,
        $.hasTag(_TagClass.universal, 16)
    ),
];

/**
 * @summary The Trailing Root Component Types of FamilyEntry
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_FamilyEntry: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of FamilyEntry
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_FamilyEntry: $.ComponentSpec[] = [];

let _cached_decoder_for_FamilyEntry: $.ASN1Decoder<FamilyEntry> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) FamilyEntry
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {FamilyEntry} The decoded data structure.
 */
export function _decode_FamilyEntry(el: _Element): FamilyEntry {
    if (!_cached_decoder_for_FamilyEntry) {
        _cached_decoder_for_FamilyEntry = function (el: _Element): FamilyEntry {
            let rdn!: RelativeDistinguishedName;
            let information!: FamilyEntry_information_Item[];
            let family_info: OPTIONAL<FamilyEntries[]>;
            let _unrecognizedExtensionsList: _Element[] = [];
            const callbacks: $.DecodingMap = {
                rdn: (_el: _Element): void => {
                    rdn = _decode_RelativeDistinguishedName(_el);
                },
                information: (_el: _Element): void => {
                    information = $._decodeSequenceOf<FamilyEntry_information_Item>(
                        () => _decode_FamilyEntry_information_Item
                    )(_el);
                },
                "family-info": (_el: _Element): void => {
                    family_info = $._decodeSequenceOf<FamilyEntries>(
                        () => _decode_FamilyEntries
                    )(_el);
                },
            };
            $._parse_sequence(
                el,
                callbacks,
                _root_component_type_list_1_spec_for_FamilyEntry,
                _extension_additions_list_spec_for_FamilyEntry,
                _root_component_type_list_2_spec_for_FamilyEntry,
                (ext: _Element): void => {
                    _unrecognizedExtensionsList.push(ext);
                }
            );
            return new FamilyEntry(
                rdn,
                information,
                family_info,
                _unrecognizedExtensionsList
            );
        };
    }
    return _cached_decoder_for_FamilyEntry(el);
}

let _cached_encoder_for_FamilyEntry: $.ASN1Encoder<FamilyEntry> | null = null;

/**
 * @summary Encodes a(n) FamilyEntry into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The FamilyEntry, encoded as an ASN.1 Element.
 */
export function _encode_FamilyEntry(
    value: FamilyEntry,
    elGetter: $.ASN1Encoder<FamilyEntry>
): _Element {
    if (!_cached_encoder_for_FamilyEntry) {
        _cached_encoder_for_FamilyEntry = function (
            value: FamilyEntry        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                3 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = _encode_RelativeDistinguishedName(
                value.rdn,
                $.BER
            );
            /* REQUIRED   */ components[componentIndex++] = $._encodeSequenceOf<FamilyEntry_information_Item>(
                () => _encode_FamilyEntry_information_Item,
                $.BER
            )(value.information, $.BER);
            /* IF_ABSENT  */ if (value.family_info !== undefined) {
                components[componentIndex++] = $._encodeSequenceOf<FamilyEntries>(
                    () => _encode_FamilyEntries,
                    $.BER
                )(value.family_info, $.BER);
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
    return _cached_encoder_for_FamilyEntry(value, elGetter);
}


/* eslint-enable */
