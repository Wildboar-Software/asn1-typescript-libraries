/* eslint-disable */
import {
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type OBJECT_IDENTIFIER,
    type OPTIONAL,
    ASN1ConstructionError as _ConstructionError,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    Attribute_valuesWithContext_Item as VWC,
    _decode_Attribute_valuesWithContext_Item as _decode_VWC,
    _encode_Attribute_valuesWithContext_Item as _encode_VWC,
} from "../InformationFramework/Attribute-valuesWithContext-Item.ta.mjs";
import type { Attribute_valuesWithContext_ItemJSON } from "../InformationFramework/Attribute-valuesWithContext-Item.ta.mjs";
import type { AttributeTypeAndValue } from "../PKI-Stub/AttributeTypeAndValue.ta.mjs";

/**
 * JSON Encoding Rules encoding of {@link Attribute}.
 */
export type AttributeJSON = {
    type: string;
    values: unknown[];
    valuesWithContext?: Attribute_valuesWithContext_ItemJSON[];
};

/**
 * @summary Attribute
 * @description
 *
 * An X.500 directory attribute: an object identifier `type_` plus one or more
 * values of that type.
 *
 * `values` and `valuesWithContext` are both `SET OF` (unordered, no duplicates).
 * A given stored value appears in exactly one of the two sets. Contexts annotate
 * a value (language, locale, time, etc.) and are not part of a distinguished
 * value used in a relative distinguished name. Operational attribute values
 * shall not have contexts.
 *
 * An attribute in storage shall have at least one value, but a transferred
 * `Attribute` may have zero values (for example because access control hid
 * them). `values` therefore has `SIZE (0..MAX)`. Single-valued attribute types
 * are still encoded with these sets; the Directory merely constrains the
 * combined cardinality to one.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * Attribute {ATTRIBUTE:SupportedAttributes} ::= SEQUENCE {
 *   type                ATTRIBUTE.&id({SupportedAttributes}),
 *   values              SET SIZE (0..MAX) OF ATTRIBUTE.&Type({SupportedAttributes}{@type}),
 *   valuesWithContext   SET SIZE (1..MAX) OF SEQUENCE {
 *     value               ATTRIBUTE.&Type({SupportedAttributes}{@type}),
 *     contextList         SET SIZE (1..MAX) OF Context,
 *     ...} OPTIONAL,
 *   ... }
 * ```
 *
 */
export class Attribute {
    /**
     * @summary `type_`.
     * @public
     * @readonly
     */
    public readonly type_: OBJECT_IDENTIFIER;

    /**
     * @summary `values`.
     * @public
     * @readonly
     */
    public readonly values: _Element[];

    /**
     * @summary `valuesWithContext`.
     * @public
     * @readonly
     */
    public readonly valuesWithContext?: OPTIONAL<VWC[]>;

    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        type_: OBJECT_IDENTIFIER,
        values: _Element[],
        valuesWithContext?: OPTIONAL<VWC[]>,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.type_ = type_;
        this.values = values;
        this.valuesWithContext = valuesWithContext;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a Attribute
     * @description
     *
     * This takes an `object` and converts it to a `Attribute`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `Attribute`.
     * @returns {Attribute}
     */
    public static _from_object(
        _o: { [_K in keyof Attribute]: Attribute[_K] }
    ): Attribute {
        return new Attribute(
            _o.type_,
            _o.values,
            _o.valuesWithContext,
            _o._unrecognizedExtensionsList
        );
    }

    /**
     * @summary Convert this `Attribute` to a JSON encoding loosely following ITU-T X.697 (JER)
     * @description
     *
     * Open-type `values` are encoded with {@link _Element.toJSON}. The ASN.1
     * identifier `type` is used as the JSON member name. Absent optional
     * components are omitted.
     *
     * @returns The JSON Encoding Rules encoding of this value
     * @function
     * @public
     */
    public toJSON(): AttributeJSON {
        const json: AttributeJSON = {
            type: this.type_.toJSON(),
            values: this.values.map((v) => v.toJSON()),
        };
        if (this.valuesWithContext?.length) {
            json.valuesWithContext = this.valuesWithContext.map((item) => item.toJSON());
        }
        return json;
    }

    /**
     * @summary Iterate over this attribute's values, ignoring contexts
     * @description
     *
     * Yields each element of {@link values}, then the `value` of each
     * {@link valuesWithContext} item. Contexts themselves are not yielded: a
     * stored value appears in exactly one of the two sets, so this enumerates
     * every value of the attribute exactly once.
     *
     * Both sets are unordered, so yield order is not significant. A
     * transferred attribute may have zero values.
     *
     * @yields {_Element} One attribute value
     * @returns An iterator over this attribute's values
     * @public
     * @method
     * @generator
     */
    public *iterValuesOmittingContexts(): IterableIterator<_Element> {
        yield* this.values;
        if (this.valuesWithContext) {
            for (const item of this.valuesWithContext) {
                yield item.value;
            }
        }
    }

    /**
     * @summary Whether this attribute has no values.
     * @description
     *
     * A stored attribute shall have at least one value, but a transferred
     * `Attribute` may have none (for example because access control hid
     * them). Empty when both `values` and `valuesWithContext` have no
     * members.
     *
     * @public
     * @method
     * @returns {boolean} `true` if there are no values, with or without
     *  context.
     */
    public isEmpty(): boolean {
        return (
            this.values.length === 0
            && (
                this.valuesWithContext === undefined
                || this.valuesWithContext.length === 0
            )
        );
    }

    /**
     * @summary Combine this attribute with another.
     * @description
     *
     * Concatenates `values`, then `valuesWithContext`, in
     * receiver-then-argument order. The result omits
     * `valuesWithContext` when that set is empty. The result's
     * `type_` is this attribute's. Whether `other.type_` is equal
     * is unchecked, so a subtype can be combined with its
     * supertype. Unrecognized extensions are ignored. Neither
     * operand is mutated.
     *
     * Duplicate values are not removed: equality of an open type
     * depends on the attribute syntax.
     *
     * @param {Attribute} other The attribute to combine.
     * @returns {Attribute} The combined attribute.
     * @public
     * @method
     */
    public merge(other: Attribute): Attribute {
        const valuesWithContext = [
            ...(this.valuesWithContext ?? []),
            ...(other.valuesWithContext ?? []),
        ];
        return new Attribute(
            this.type_,
            [
                ...this.values,
                ...other.values,
            ],
            (valuesWithContext.length > 0)
                ? valuesWithContext
                : undefined,
        );
    }

    /**
     * @summary Convert an AttributeTypeAndValue to an Attribute.
     * @description
     *
     * This converts an `AttributeTypeAndValue` to an `Attribute` with a single
     * value.
     *
     * @param {AttributeTypeAndValue} atav The AttributeTypeAndValue to convert.
     * @returns {Attribute} The converted `Attribute`.
     * @public
     * @static
     * @method
     */
    public static fromATAV (atav: AttributeTypeAndValue): Attribute {
        return new Attribute(
            atav.type_,
            [atav.value],
            undefined,
        );
    }

    /**
     * @summary Convert an entry information item to an attribute.
     * @description
     *
     * This converts an entry information item to an attribute.
     *
     * @param item The entry information item to convert.
     * @returns The converted `Attribute`, or `undefined` if the item is not a
     *  recognized entry information item variant.
     * @public
     * @static
     * @method
     */
    public static fromEntryInfoItem (
        item: { attribute: Attribute } | { attributeType: OBJECT_IDENTIFIER } | _Element
    ): Attribute | undefined {
        if ("attribute" in item) {
            return item.attribute;
        }
        if ("attributeType" in item) {
            return new Attribute(item.attributeType, []);
        }
        return undefined;
    }
}

/**
 * @summary The Leading Root Component Types of Attribute
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_Attribute: $.ComponentSpec[] =
    [
        new $.ComponentSpec(
            "type",
            false,
            $.hasTag(_TagClass.universal, 6)
        ),
        new $.ComponentSpec(
            "values",
            false,
            $.hasTag(_TagClass.universal, 17)
        ),
        new $.ComponentSpec(
            "valuesWithContext",
            true,
            $.hasTag(_TagClass.universal, 17)
        ),
    ];

/**
 * @summary The Trailing Root Component Types of Attribute
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_Attribute: $.ComponentSpec[] =
    [];

/**
 * @summary The Extension Addition Component Types of Attribute
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_Attribute: $.ComponentSpec[] =
    [];

/**
 * @summary Decodes an ASN.1 element into a(n) Attribute
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {Attribute} The decoded data structure.
 */
export function _decode_Attribute(el: _Element): Attribute {
    const elements = el.sequence;
    if (elements.length < 2) {
        throw new _ConstructionError("Attribute contained only " + elements.length.toString() + " elements.");
    }
    let [ type_el, values_el, vwcs_el, ...extensions ] = elements;
    const vwcs: VWC[] = [];
    for (const vwc_el of vwcs_el?.setOf ?? []) {
        vwcs.push(_decode_VWC(vwc_el));
    }
    return new Attribute(
        $._decodeObjectIdentifier(type_el),
        values_el.setOf,
        vwcs.length === 0 ? undefined : vwcs,
        extensions,
    );
}

/**
 * @summary Encodes a(n) Attribute into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The Attribute, encoded as an ASN.1 Element.
 */
export function _encode_Attribute(value: Attribute): _Element {
    const components: _Element[] = [
        /* REQUIRED */ $._encodeObjectIdentifier(
            value.type_,
            $.BER
        ),
        /* REQUIRED */ $._encodeSetOf<_Element>(
            () => $._encodeAny,
            $.BER
        )(value.values, $.BER),
    ];
    if (value.valuesWithContext?.length) {
        const c = $._encodeSetOf<VWC>(() => _encode_VWC, $.BER)(value.valuesWithContext, $.BER);
        components.push(c);
    }
    for (const extension of value._unrecognizedExtensionsList) {
        components.push(extension);
    }
    return $._encodeSequence(components, $.BER);
}


/* eslint-enable */
