/* eslint-disable */
import {
  ASN1Element as _Element,
  ASN1TagClass as _TagClass,
  ASN1Construction as _Construction,
  ASN1UniversalType as _UniversalType,
  ObjectIdentifier as _OID,
  External as _External,
  EmbeddedPDV as _PDV,
  ASN1ConstructionError as _ConstructionError,
} from '@wildboar/asn1';
import * as $ from '@wildboar/asn1/functional';
import { requireElement } from '../../utils/requireElement.mjs';
import {
  type AttributeDescription,
  _decode_AttributeDescription,
  _encode_AttributeDescription,
} from '../Lightweight-Directory-Access-Protocol-V3/AttributeDescription.ta.mjs';
import {
  type SubstringFilter_substrings_substring,
  _decode_SubstringFilter_substrings_substring,
  _encode_SubstringFilter_substrings_substring,
} from '../Lightweight-Directory-Access-Protocol-V3/SubstringFilter-substrings-substring.ta.mjs';
import {
  ldapString,
  octetsToJSON,
  rfc4515SubstringFilter,
  type OctetsJSON,
} from '../../textual.mjs';

/**
 * JSON encoding of {@link SubstringFilter}.
 *
 * `type` is the attribute description decoded from UTF-8. Each assertion
 * value is `{ hex }`, plus `utf8` when the octets are well-formed UTF-8.
 * The choice key `any` is the ASN.1 identifier (`any_` in TypeScript).
 * Unrecognized substring choices are omitted.
 */
export type SubstringFilterJSON = {
  type: string;
  substrings: Array<
    | { initial: OctetsJSON }
    | { any: OctetsJSON }
    | { final: OctetsJSON }
  >;
};

/**
 * @summary SubstringFilter
 * @description
 *
 * `substrings` SEQUENCE SIZE(1..MAX). At most one `initial` (MUST be
 * first if present) and at most one `final` (MUST be last if present);
 * any number of `any`. Item encodings use the EQUALITY assertion
 * syntax, not SUBSTR -- the whole filter is converted into a SUBSTR
 * assertion before the rule runs. RFC 4517 Substring Assertion (which
 * forbids zero-length pieces) is for extensibleMatch only, not this
 * type.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * SubstringFilter ::= SEQUENCE {
 *   type        AttributeDescription,
 *   substrings
 *     SEQUENCE SIZE (1..MAX) OF substring
 *       CHOICE {initial  [0]  AssertionValue, -- can occur at most once--
 *               any      [1]  AssertionValue,
 *               final    [2]  AssertionValue} -- can occur at most once
 * }
 * ```
 *
 */
export class SubstringFilter {
  /**
   * @summary `type_`.
   * @description
   *
   * Attribute whose SUBSTR rule is applied.
   *
   * @public
   * @readonly
   */
  public readonly type_: AttributeDescription;
  /**
   * @summary `substrings`.
   * @description
   *
   * Ordered; SIZE(1..MAX). `initial` first if present, `final` last
   * if present; each at most once. Values use EQUALITY assertion
   * syntax.
   *
   * @public
   * @readonly
   */
  public readonly substrings: SubstringFilter_substrings_substring[];
  /**
   * @summary Extensions that are not recognized.
   * @public
   * @readonly
   */
  public readonly _unrecognizedExtensionsList: _Element[];

  constructor(
    type_: AttributeDescription,
    substrings: SubstringFilter_substrings_substring[],
    _unrecognizedExtensionsList: _Element[] = []
  ) {
    this.type_ = type_;
    this.substrings = substrings;
    this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
  }

  /**
   * @summary Restructures an object into a SubstringFilter
   * @description
   *
   * This takes an `object` and converts it to a `SubstringFilter`.
   *
   * @public
   * @static
   * @method
   * @param {Object} _o An object having all of the keys and values of a `SubstringFilter`.
   * @returns {SubstringFilter}
   */
  public static _from_object(
    _o: { [_K in keyof SubstringFilter]: SubstringFilter[_K] }
  ): SubstringFilter {
    return new SubstringFilter(
      _o.type_,
      _o.substrings,
      _o._unrecognizedExtensionsList
    );
  }

  /**
   * @summary RFC 4515 substring filter.
   * @description
   *
   * Includes the surrounding parentheses. `initial` is written first and
   * `final` last. Assertion values are escaped per RFC 4515, so a star
   * inside a piece is not another substring separator.
   * Empty initial or final components cannot be represented unambiguously.
   *
   * @returns The filter string
   * @throws If a component cannot be represented.
   * @public
   */
  public toString(): string {
    return rfc4515SubstringFilter(this.type_, this.substrings);
  }

  /**
   * @summary JSON encoding of this substring filter.
   * @description
   *
   * `type` is the attribute description as a UTF-8 string. Preserves the
   * SEQUENCE order. Unrecognized extensions and unrecognized substring
   * choices are omitted.
   *
   * @returns The JSON encoding
   * @public
   */
  public toJSON(): SubstringFilterJSON {
    const substrings: SubstringFilterJSON['substrings'] = [];
    for (const sub of this.substrings) {
      if ('initial' in sub) {
        substrings.push({ initial: octetsToJSON(sub.initial) });
      } else if ('any_' in sub) {
        substrings.push({ any: octetsToJSON(sub.any_) });
      } else if ('final' in sub) {
        substrings.push({ final: octetsToJSON(sub.final) });
      }
    }
    return {
      type: ldapString(this.type_),
      substrings,
    };
  }
}


/**
 * @summary The Leading Root Component Types of SubstringFilter
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_SubstringFilter: $.ComponentSpec[] = [
  new $.ComponentSpec(
    'type',
    false,
    $.hasTag(_TagClass.universal, 4)
  ),
  new $.ComponentSpec(
    'substrings',
    false,
    $.hasTag(_TagClass.universal, 16)
  ),
];


/**
 * @summary The Trailing Root Component Types of SubstringFilter
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_SubstringFilter: $.ComponentSpec[] = [];


/**
 * @summary The Extension Addition Component Types of SubstringFilter
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_SubstringFilter: $.ComponentSpec[] = [];


/**
 * @summary Decodes an ASN.1 element into a(n) SubstringFilter
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {SubstringFilter} The decoded data structure.
 */
export function _decode_SubstringFilter(el: _Element): SubstringFilter {
    const sequence: _Element[] = el.sequence;
    if (sequence.length < 2) {
        throw new _ConstructionError(
            'SubstringFilter contained only ' +
            sequence.length.toString() +
            ' elements.'
        );
    }
    requireElement(sequence[0], _TagClass.universal, _UniversalType.octetString, _Construction.primitive, 'SubstringFilter.type');
    requireElement(sequence[1], _TagClass.universal, _UniversalType.sequence, _Construction.constructed, 'SubstringFilter.substrings');
    const components = sequence[1].sequence;
    if (!components.length) {
        throw new _ConstructionError('SubstringFilter requires at least one component.', sequence[1]);
    }
    for (let i = 0; i < components.length; i++) {
        const component = components[i];
        if (component.tagClass !== _TagClass.context || component.construction !== _Construction.primitive
            || component.tagNumber < 0 || component.tagNumber > 2) {
            throw new _ConstructionError('Invalid substring component.', component);
        }
        if ((component.tagNumber === 0 && i !== 0)
            || (component.tagNumber === 2 && i !== components.length - 1)) {
            throw new _ConstructionError('Substring initial must be first and final must be last.', component);
        }
    }
    sequence[0].name = 'type';
    sequence[1].name = 'substrings';
    let type_!: AttributeDescription;
    let substrings!: SubstringFilter_substrings_substring[];
    type_ = _decode_AttributeDescription(sequence[0]);
    substrings = $._decodeSequenceOf<SubstringFilter_substrings_substring>(
      () => _decode_SubstringFilter_substrings_substring
    )(sequence[1]);
    return new SubstringFilter(type_, substrings, sequence.slice(2));
}


/**
 * @summary Encodes a(n) SubstringFilter into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The SubstringFilter, encoded as an ASN.1 Element.
 */
export function _encode_SubstringFilter(
  value: SubstringFilter
): _Element {
    const components: _Element[] = [
        _encode_AttributeDescription(value.type_, $.BER),
        $._encodeSequenceOf<SubstringFilter_substrings_substring>(
            () => _encode_SubstringFilter_substrings_substring,
            $.BER
        )(value.substrings, $.BER),
        ...value._unrecognizedExtensionsList ?? [],
    ];
    return $._encodeSequence(components, $.BER);
}


/* eslint-enable */
