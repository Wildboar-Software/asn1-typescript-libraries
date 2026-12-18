/* eslint-disable */
import {
    ASN1ConstructionError as _ConstructionError,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type INTEGER,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import { integerToJSON, integerToString } from "../../json.mjs";

/**
 * JSON Encoding Rules encoding of {@link DSS_Parms}.
 */
export type DSS_ParmsJSON = {
    p: number | string;
    q: number | string;
    g: number | string;
};

/**
 * @summary DSS_Parms
 * @description
 *
 * DSA domain parameters SEQUENCE `p`, `q`, `g` (modulus, subgroup order,
 * generator). Order differs from DH `DomainParameters` (`p`,`g`,`q`). All
 * INTEGERs; no optional validation fields here.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * DSS-Parms ::= SEQUENCE {
 *   p   INTEGER,
 *   q   INTEGER,
 *   g   INTEGER,
 *   ... }
 * ```
 *
 */
export class DSS_Parms {
    /**
     * @summary `p`.
     * @public
     * @readonly
     */
    public readonly p: INTEGER;
    /**
     * @summary `q`.
     * @public
     * @readonly
     */
    public readonly q: INTEGER;
    /**
     * @summary `g`.
     * @public
     * @readonly
     */
    public readonly g: INTEGER;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        p: INTEGER,
        q: INTEGER,
        g: INTEGER,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.p = p;
        this.q = q;
        this.g = g;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a DSS_Parms
     * @description
     *
     * This takes an `object` and converts it to a `DSS_Parms`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `DSS_Parms`.
     * @returns {DSS_Parms}
     */
    public static _from_object(
        _o: { [_K in keyof DSS_Parms]: DSS_Parms[_K] }
    ): DSS_Parms {
        return new DSS_Parms(_o.p, _o.q, _o.g, _o._unrecognizedExtensionsList);
    }

    /**
     * @summary ASN.1 value notation for these DSA parameters
     * @description
     *
     * `{ p ..., q ..., g ... }`. Unrecognized extensions are omitted.
     *
     * @returns The value notation
     * @function
     * @public
     */
    public toString(): string {
        return `{ p ${integerToString(this.p)}, q ${integerToString(this.q)}, g ${integerToString(this.g)} }`;
    }

    /**
     * @summary Convert this value to a JSON encoding loosely following ITU-T X.697 (JER)
     * @description
     *
     * INTEGER components are JSON numbers, or decimal strings when they
     * are not JSON-safe. Unrecognized extensions are not represented.
     *
     * @returns The JSON Encoding Rules encoding of this value
     * @function
     * @public
     */
    public toJSON(): DSS_ParmsJSON {
        return {
            p: integerToJSON(this.p),
            q: integerToJSON(this.q),
            g: integerToJSON(this.g),
        };
    }
}

/**
 * @summary The Leading Root Component Types of DSS_Parms
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_DSS_Parms: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "p",
        false,
        $.hasTag(_TagClass.universal, 2)
    ),
    new $.ComponentSpec(
        "q",
        false,
        $.hasTag(_TagClass.universal, 2)
    ),
    new $.ComponentSpec(
        "g",
        false,
        $.hasTag(_TagClass.universal, 2)
    ),
];

/**
 * @summary The Trailing Root Component Types of DSS_Parms
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_DSS_Parms: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of DSS_Parms
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_DSS_Parms: $.ComponentSpec[] = [];

let _cached_decoder_for_DSS_Parms: $.ASN1Decoder<DSS_Parms> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) DSS_Parms
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {DSS_Parms} The decoded data structure.
 */
export function _decode_DSS_Parms(el: _Element): DSS_Parms {
    if (!_cached_decoder_for_DSS_Parms) {
        _cached_decoder_for_DSS_Parms = function (el: _Element): DSS_Parms {
            const sequence: _Element[] = el.sequence;
            if (sequence.length < 3) {
                throw new _ConstructionError(
                    "DSS-Parms contained only " +
                        sequence.length.toString() +
                        " elements."
                );
            }
            sequence[0].name = "p";
            sequence[1].name = "q";
            sequence[2].name = "g";
            let p!: INTEGER;
            let q!: INTEGER;
            let g!: INTEGER;
            p = $._decodeInteger(sequence[0]);
            q = $._decodeInteger(sequence[1]);
            g = $._decodeInteger(sequence[2]);
            return new DSS_Parms(p, q, g, sequence.slice(3));
        };
    }
    return _cached_decoder_for_DSS_Parms(el);
}

let _cached_encoder_for_DSS_Parms: $.ASN1Encoder<DSS_Parms> | null = null;

/**
 * @summary Encodes a(n) DSS_Parms into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The DSS_Parms, encoded as an ASN.1 Element.
 */
export function _encode_DSS_Parms(
    value: DSS_Parms,
    elGetter: $.ASN1Encoder<DSS_Parms>
): _Element {
    if (!_cached_encoder_for_DSS_Parms) {
        _cached_encoder_for_DSS_Parms = function (
            value: DSS_Parms        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                3 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = $._encodeInteger(value.p, $.DER);
            /* REQUIRED   */ components[componentIndex++] = $._encodeInteger(value.q, $.DER);
            /* REQUIRED   */ components[componentIndex++] = $._encodeInteger(value.g, $.DER);
            if (unrecognizedExtensions) {
                for (let extensionIndex = 0; extensionIndex < unrecognizedExtensions.length; extensionIndex++) {
                    components[componentIndex++] = unrecognizedExtensions[extensionIndex];
                }
            }
            components.length = componentIndex;
            return $._encodeSequence(components, $.DER);
        };
    }
    return _cached_encoder_for_DSS_Parms(value, elGetter);
}


/* eslint-enable */
