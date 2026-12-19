/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type OBJECT_IDENTIFIER,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
/**
 * @summary WrappedProt
 * @description
 *
 * SEQUENCE `{ id, prot }`: `id` is the protected protocol’s OID;
 * `prot` is an instance of that protocol’s top-level PrPDU CHOICE.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * WrappedProt {WRAPPED-PROT:SupportedProtSet} ::= SEQUENCE {
 *   id    WRAPPED-PROT.&id({SupportedProtSet}),
 *   prot  WRAPPED-PROT.&Type({SupportedProtSet}{@id}),
 *   ... }
 * ```
 *
 */
export class WrappedProt {
    /**
     * @summary `id`.
     * @description OID of the protected protocol (`WRAPPED-PROT.&id`).
     * @public
     * @readonly
     */
    public readonly id: OBJECT_IDENTIFIER;
    /**
     * @summary `prot`.
     * @description Top-level PrPDU CHOICE of the protocol identified by `id`.
     * @public
     * @readonly
     */
    public readonly prot: _Element;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        id: OBJECT_IDENTIFIER,
        prot: _Element,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.id = id;
        this.prot = prot;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a WrappedProt
     * @description
     *
     * This takes an `object` and converts it to a `WrappedProt`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `WrappedProt`.
     * @returns {WrappedProt}
     */
    public static _from_object(
        _o: { [_K in keyof WrappedProt]: WrappedProt[_K] }
    ): WrappedProt {
        return new WrappedProt(_o.id, _o.prot, _o._unrecognizedExtensionsList);
    }
}

/**
 * @summary The Leading Root Component Types of WrappedProt
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_WrappedProt: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "id",
        false,
        $.hasTag(_TagClass.universal, 6)
    ),
    new $.ComponentSpec("prot", false, $.hasAnyTag),
];

/**
 * @summary The Trailing Root Component Types of WrappedProt
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_WrappedProt: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of WrappedProt
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_WrappedProt: $.ComponentSpec[] = [];

let _cached_decoder_for_WrappedProt: $.ASN1Decoder<WrappedProt> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) WrappedProt
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {WrappedProt} The decoded data structure.
 */
export function _decode_WrappedProt(el: _Element): WrappedProt {
    if (!_cached_decoder_for_WrappedProt) {
        _cached_decoder_for_WrappedProt = function (el: _Element): WrappedProt {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 2) {
                throw new _ConstructionError(
                    "WrappedProt contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "id";
            sequence[1].name = "prot";
            let id!: OBJECT_IDENTIFIER;
            let prot!: _Element;
            id = $._decodeObjectIdentifier(sequence[0]);
            prot = $._decodeAny(sequence[1]);
            return new WrappedProt(id, prot, sequence.slice(2));
        };
    }
    return _cached_decoder_for_WrappedProt(el);
}

let _cached_encoder_for_WrappedProt: $.ASN1Encoder<WrappedProt> | null = null;

/**
 * @summary Encodes a(n) WrappedProt into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The WrappedProt, encoded as an ASN.1 Element.
 */
export function _encode_WrappedProt(
    value: WrappedProt,
    elGetter: $.ASN1Encoder<WrappedProt>
): _Element {
    if (!_cached_encoder_for_WrappedProt) {
        _cached_encoder_for_WrappedProt = function (
            value: WrappedProt        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = $._encodeObjectIdentifier(
                value.id,
                $.DER
            );
            /* REQUIRED   */ components[componentIndex++] = $._encodeAny(value.prot, $.DER);
            if (unrecognizedExtensions) {
                for (let extensionIndex = 0; extensionIndex < unrecognizedExtensions.length; extensionIndex++) {
                    components[componentIndex++] = unrecognizedExtensions[extensionIndex];
                }
            }
            components.length = componentIndex;
            return $._encodeSequence(components, $.DER);
        };
    }
    return _cached_encoder_for_WrappedProt(value, elGetter);
}


/* eslint-enable */
