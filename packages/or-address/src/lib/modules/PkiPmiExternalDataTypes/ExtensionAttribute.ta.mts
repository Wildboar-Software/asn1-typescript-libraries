/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    ASN1UniversalType as _UniversalType,
    DERElement,
    type INTEGER,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import type { ExtensionAttributeJSON } from "../../types.mjs";
import { extensionAttributeId } from "../../extensionAttributeId.mjs";
import { ExtensionAttributeTable } from "./ExtensionAttributeTable.osa.mjs";

/**
 * @summary ExtensionAttribute
 * @description
 *
 * One OR-address extension: INTEGER `extension-type` (0..256) plus ANY defined by
 * `EXTENSION-ATTRIBUTE.&Type`. Unknown types with a critical need should be handled per
 * the using specification; the type table is `ExtensionAttributeTable`.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * ExtensionAttribute ::= SEQUENCE {
 *   extension-attribute-type
 *     [0]  EXTENSION-ATTRIBUTE.&id({ExtensionAttributeTable}),
 *   extension-attribute-value
 *     [1]  EXTENSION-ATTRIBUTE.&Type
 *            ({ExtensionAttributeTable}{@extension-attribute-type}) }
 * ```
 *
 */
export class ExtensionAttribute {
    /**
     * @summary `extension_attribute_type`.
     * @public
     * @readonly
     */
    public readonly extension_attribute_type: INTEGER;
    /**
     * @summary `extension_attribute_value`.
     * @public
     * @readonly
     */
    public readonly extension_attribute_value: _Element;

    constructor(
        extension_attribute_type: INTEGER,
        extension_attribute_value: _Element
    ) {
        this.extension_attribute_type = extension_attribute_type;
        this.extension_attribute_value = extension_attribute_value;
    }

    /**
     * @summary Restructures an object into a ExtensionAttribute
     * @description
     *
     * This takes an `object` and converts it to a `ExtensionAttribute`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `ExtensionAttribute`.
     * @returns {ExtensionAttribute}
     */
    public static _from_object(
        _o: { [_K in keyof ExtensionAttribute]: ExtensionAttribute[_K] }
    ): ExtensionAttribute {
        return new ExtensionAttribute(
            _o.extension_attribute_type,
            _o.extension_attribute_value
        );
    }

    /**
     * Convert to a JSON representation.
     * @returns The JSON representation of this `ExtensionAttribute`.
     * @public
     * @function
     */
    public toJSON(): ExtensionAttributeJSON {
        return {
            "extension-attribute-type": this.extension_attribute_type.toString(),
            "extension-attribute-value": this.extension_attribute_value.toJSON(),
        };
    }
}

/**
 * @summary The Leading Root Component Types of ExtensionAttribute
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_ExtensionAttribute: $.ComponentSpec[] =
    [
        new $.ComponentSpec(
            "extension-attribute-type",
            false,
            $.hasTag(_TagClass.context, 0)
        ),
        new $.ComponentSpec(
            "extension-attribute-value",
            false,
            $.hasTag(_TagClass.context, 1)
        ),
    ];

/**
 * @summary The Trailing Root Component Types of ExtensionAttribute
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_ExtensionAttribute: $.ComponentSpec[] =
    [];

/**
 * @summary The Extension Addition Component Types of ExtensionAttribute
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_ExtensionAttribute: $.ComponentSpec[] =
    [];

/**
 * @summary Decodes an ASN.1 element into a(n) ExtensionAttribute
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {ExtensionAttribute} The decoded data structure.
 */
export function _decode_ExtensionAttribute(el: _Element): ExtensionAttribute {
    const sequence: _Element[] = el.sequence;
    if (sequence.length < 2) {
        throw new _ConstructionError(
            "ExtensionAttribute contained only " +
                sequence.length.toString() +
                " elements."
        );
    }
    sequence[0].name = "extension-attribute-type";
    sequence[1].name = "extension-attribute-value";
    let extension_attribute_type!: INTEGER;
    let extension_attribute_value!: _Element;
    extension_attribute_type = $._decode_explicit<INTEGER>(
        () => $._decodeInteger
    )(sequence[0]);
    extension_attribute_value = $._decode_explicit<_Element>(
        () => $._decodeAny
    )(sequence[1]);
    return new ExtensionAttribute(
        extension_attribute_type,
        extension_attribute_value
    );
}

/**
 * @summary Encodes a(n) ExtensionAttribute into an ASN.1 Element.
 * @description
 *
 * DER output re-encodes known BER extension values using their ASN.1 type.
 * Supplied DER elements are assumed canonical; unknown extension values must
 * be supplied as DER elements.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The ExtensionAttribute, encoded as an ASN.1 Element.
 * @throws If a known value cannot be decoded or an unknown value is not a DER element.
 */
export function _encode_ExtensionAttribute(
    value: ExtensionAttribute,
    elGetter: $.ASN1Encoder<any> = $.BER,
): _Element {
    const outer = elGetter(value, elGetter);
    let extensionValue = value.extension_attribute_value;
    if (DERElement.isElement(outer)) {
        if (DERElement.isElement(extensionValue)) {
            const copy = new DERElement();
            // toBytes() already produced an independent snapshot.
            copy.fromBytes(extensionValue.toBytes(), true);
            extensionValue = copy;
        } else {
            const id = extensionAttributeId(value.extension_attribute_type);
            const attribute = ExtensionAttributeTable.find((item) => Number(item["&id"]) === id);
            const decoder = attribute?.decoderFor["&Type"];
            const encoder = attribute?.encoderFor["&Type"];
            if (!decoder || !encoder) {
                throw new Error("DER encoding an unknown extension requires a DER element");
            }
            extensionValue = encoder(decoder(extensionValue), $.DER);
            if (!DERElement.isElement(extensionValue)) {
                throw new Error(`Extension ${id} cannot be encoded as DER`);
            }
        }
    }
    const components: _Element[] = [
        /* REQUIRED   */ $._encode_explicit(
            _TagClass.context,
            0,
            () => $._encodeInteger,
            elGetter
        )(value.extension_attribute_type, elGetter),
        /* REQUIRED   */ $._encode_explicit(
            _TagClass.context,
            1,
            () => $._encodeAny,
            elGetter
        )(extensionValue, elGetter),
    ];
    outer.tagClass = _TagClass.universal;
    outer.tagNumber = _UniversalType.sequence;
    outer.sequence = components;
    return outer;
}


/* eslint-enable */
