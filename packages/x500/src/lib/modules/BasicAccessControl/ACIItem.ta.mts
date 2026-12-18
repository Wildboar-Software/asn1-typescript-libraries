/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type ACIItem_itemOrUserFirst,
    _decode_ACIItem_itemOrUserFirst,
    _encode_ACIItem_itemOrUserFirst,
} from "../BasicAccessControl/ACIItem-itemOrUserFirst.ta.mjs";
import {
    type AuthenticationLevel,
    _decode_AuthenticationLevel,
    _encode_AuthenticationLevel,
} from "../BasicAccessControl/AuthenticationLevel.ta.mjs";
import {
    type Precedence,
    _decode_Precedence,
    _encode_Precedence,
} from "../BasicAccessControl/Precedence.ta.mjs";
import {
    type UnboundedDirectoryString,
    _decode_UnboundedDirectoryString,
    _encode_UnboundedDirectoryString,
} from "../SelectedAttributeTypes/UnboundedDirectoryString.ta.mjs";
/**
 * @summary ACIItem
 * @description
 *
 * One ACI value. `identificationTag` uniquely names this item among sibling ACI
 * for modify/remove (not used by the ACDF). `precedence` is 0..255; **higher
 * wins**. Equal precedence and specificity: deny beats grant. No matching ACI
 * denies. `authenticationLevel` is a *minimum*. `itemOrUserFirst` only changes
 * grouping (`itemFirst` vs `userFirst` are equivalent). SEQUENCE order is
 * significant; inner `itemPermissions` / `userPermissions` are unordered SETs
 * (empty SET grants/denies nothing).
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * ACIItem ::= SEQUENCE {
 *   identificationTag    UnboundedDirectoryString,
 *   precedence           Precedence,
 *   authenticationLevel  AuthenticationLevel,
 *   itemOrUserFirst      CHOICE {
 *     itemFirst       [0]  SEQUENCE {
 *       protectedItems       ProtectedItems,
 *       itemPermissions      SET OF ItemPermission,
 *       ...},
 *     userFirst       [1]  SEQUENCE {
 *       userClasses          UserClasses,
 *       userPermissions      SET OF UserPermission,
 *       ...},
 *     ...},
 *   ... }
 * ```
 *
 */
export class ACIItem {
    /**
     * @summary `identificationTag`.
     * @description Discriminates this ACIItem among siblings; not evaluated in access decisions.
     * @public
     * @readonly
     */
    public readonly identificationTag: UnboundedDirectoryString;
    /**
     * @summary `precedence`.
     * @description INTEGER 0..255; higher number prevails. Inner permissions may override.
     * @public
     * @readonly
     */
    public readonly precedence: Precedence;
    /**
     * @summary `authenticationLevel`.
     * @description Minimum requestor level; `none` < `simple` < `strong`.
     * @public
     * @readonly
     */
    public readonly authenticationLevel: AuthenticationLevel;
    /**
     * @summary `itemOrUserFirst`.
     * @description Outer grouping: protected items first, or user classes first.
     * @public
     * @readonly
     */
    public readonly itemOrUserFirst: ACIItem_itemOrUserFirst;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        identificationTag: UnboundedDirectoryString,
        precedence: Precedence,
        authenticationLevel: AuthenticationLevel,
        itemOrUserFirst: ACIItem_itemOrUserFirst,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.identificationTag = identificationTag;
        this.precedence = precedence;
        this.authenticationLevel = authenticationLevel;
        this.itemOrUserFirst = itemOrUserFirst;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a ACIItem
     * @description
     *
     * This takes an `object` and converts it to a `ACIItem`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `ACIItem`.
     * @returns {ACIItem}
     */
    public static _from_object(
        _o: { [_K in keyof ACIItem]: ACIItem[_K] }
    ): ACIItem {
        return new ACIItem(
            _o.identificationTag,
            _o.precedence,
            _o.authenticationLevel,
            _o.itemOrUserFirst,
            _o._unrecognizedExtensionsList
        );
    }
}

/**
 * @summary The Leading Root Component Types of ACIItem
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_ACIItem: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "identificationTag",
        false,
        $.hasAnyTag
    ),
    new $.ComponentSpec(
        "precedence",
        false,
        $.hasTag(_TagClass.universal, 2)
    ),
    new $.ComponentSpec(
        "authenticationLevel",
        false,
        $.hasAnyTag
    ),
    new $.ComponentSpec(
        "itemOrUserFirst",
        false,
        $.hasAnyTag
    ),
];

/**
 * @summary The Trailing Root Component Types of ACIItem
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_ACIItem: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of ACIItem
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_ACIItem: $.ComponentSpec[] = [];

let _cached_decoder_for_ACIItem: $.ASN1Decoder<ACIItem> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) ACIItem
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {ACIItem} The decoded data structure.
 */
export function _decode_ACIItem(el: _Element): ACIItem {
    if (!_cached_decoder_for_ACIItem) {
        _cached_decoder_for_ACIItem = function (el: _Element): ACIItem {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 4) {
                throw new _ConstructionError(
                    "ACIItem contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "identificationTag";
            sequence[1].name = "precedence";
            sequence[2].name = "authenticationLevel";
            sequence[3].name = "itemOrUserFirst";
            let identificationTag!: UnboundedDirectoryString;
            let precedence!: Precedence;
            let authenticationLevel!: AuthenticationLevel;
            let itemOrUserFirst!: ACIItem_itemOrUserFirst;
            identificationTag = _decode_UnboundedDirectoryString(sequence[0]);
            precedence = _decode_Precedence(sequence[1]);
            authenticationLevel = _decode_AuthenticationLevel(sequence[2]);
            itemOrUserFirst = _decode_ACIItem_itemOrUserFirst(sequence[3]);
            return new ACIItem(
                identificationTag,
                precedence,
                authenticationLevel,
                itemOrUserFirst,
                sequence.slice(4)
            );
        };
    }
    return _cached_decoder_for_ACIItem(el);
}

let _cached_encoder_for_ACIItem: $.ASN1Encoder<ACIItem> | null = null;

/**
 * @summary Encodes a(n) ACIItem into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The ACIItem, encoded as an ASN.1 Element.
 */
export function _encode_ACIItem(
    value: ACIItem,
    elGetter: $.ASN1Encoder<ACIItem>
): _Element {
    if (!_cached_encoder_for_ACIItem) {
        _cached_encoder_for_ACIItem = function (
            value: ACIItem        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                4 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = _encode_UnboundedDirectoryString(
                value.identificationTag,
                $.DER
            );
            /* REQUIRED   */ components[componentIndex++] = _encode_Precedence(
                value.precedence,
                $.DER
            );
            /* REQUIRED   */ components[componentIndex++] = _encode_AuthenticationLevel(
                value.authenticationLevel,
                $.DER
            );
            /* REQUIRED   */ components[componentIndex++] = _encode_ACIItem_itemOrUserFirst(
                value.itemOrUserFirst,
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
    return _cached_encoder_for_ACIItem(value, elGetter);
}


/* eslint-enable */
