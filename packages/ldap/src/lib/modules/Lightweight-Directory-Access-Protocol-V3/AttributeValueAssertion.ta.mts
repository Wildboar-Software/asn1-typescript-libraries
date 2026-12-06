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
import {
  type AttributeDescription,
  _decode_AttributeDescription,
  _encode_AttributeDescription,
} from '../Lightweight-Directory-Access-Protocol-V3/AttributeDescription.ta.mjs';
import {
  type AssertionValue,
  _decode_AssertionValue,
  _encode_AssertionValue,
} from '../Lightweight-Directory-Access-Protocol-V3/AssertionValue.ta.mjs';
import {
  ldapString,
  octetsToJSON,
  rfc4515Value,
  type OctetsJSON,
} from '../../textual.mjs';
import { attributeDescriptionText } from '../../identifiers.mjs';

/**
 * JSON encoding of {@link AttributeValueAssertion}.
 *
 * `attributeDesc` is the attribute description decoded from UTF-8.
 * `assertionValue` is always `{ hex }`, plus `utf8` when the octets are
 * well-formed UTF-8.
 */
export type AttributeValueAssertionJSON = {
  attributeDesc: string;
  assertionValue: OctetsJSON;
};

/**
 * @summary AttributeValueAssertion
 * @description
 *
 * Attribute description plus assertion value. Matching rule depends on
 * context: EQUALITY for Compare/`equalityMatch`, ORDERING for
 * inequalities (see Filter). Assertion syntax is that of the matching
 * rule, not necessarily the attribute's value syntax (RFC 4517).
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * AttributeValueAssertion ::= SEQUENCE {
 *   attributeDesc   AttributeDescription,
 *   assertionValue  AssertionValue
 * }
 * ```
 *
 */
export class AttributeValueAssertion {
  /**
   * @summary `attributeDesc`.
   * @description
   *
   * Attribute type (and options) whose values are asserted.
   *
   * @public
   * @readonly
   */
  public readonly attributeDesc: AttributeDescription;
  /**
   * @summary `assertionValue`.
   * @description
   *
   * Encoded in the matching rule's assertion syntax, which may differ
   * from the attribute value syntax.
   *
   * @public
   * @readonly
   */
  public readonly assertionValue: AssertionValue;
  /**
   * @summary Extensions that are not recognized.
   * @public
   * @readonly
   */
  public readonly _unrecognizedExtensionsList: _Element[];

  constructor(
    attributeDesc: AttributeDescription,
    assertionValue: AssertionValue,
    _unrecognizedExtensionsList: _Element[] = []
  ) {
    this.attributeDesc = attributeDesc;
    this.assertionValue = assertionValue;
    this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
  }

  /**
   * @summary Restructures an object into a AttributeValueAssertion
   * @description
   *
   * This takes an `object` and converts it to a `AttributeValueAssertion`.
   *
   * @public
   * @static
   * @method
   * @param {Object} _o An object having all of the keys and values of a `AttributeValueAssertion`.
   * @returns {AttributeValueAssertion}
   */
  public static _from_object(
    _o: { [_K in keyof AttributeValueAssertion]: AttributeValueAssertion[_K] }
  ): AttributeValueAssertion {
    return new AttributeValueAssertion(
      _o.attributeDesc,
      _o.assertionValue,
      _o._unrecognizedExtensionsList
    );
  }

  /**
   * @summary RFC 4515 equality spelling of this assertion.
   * @description
   *
   * `attributeDesc=assertionValue`, with the value escaped as in
   * [IETF RFC 4515](https://www.rfc-editor.org/rfc/rfc4515). The type does
   * not record whether a filter uses it for equality, ordering, or
   * approximate match, so the operator here is `=`.
   *
   * @returns The assertion text
   * @public
   */
  public toString(): string {
    return `${attributeDescriptionText(this.attributeDesc)}=${rfc4515Value(this.assertionValue)}`;
  }

  /**
   * @summary JSON encoding of this assertion.
   * @description
   *
   * Unrecognized extensions are not represented.
   *
   * @returns The JSON encoding
   * @public
   */
  public toJSON(): AttributeValueAssertionJSON {
    return {
      attributeDesc: ldapString(this.attributeDesc),
      assertionValue: octetsToJSON(this.assertionValue),
    };
  }
}


/**
 * @summary The Leading Root Component Types of AttributeValueAssertion
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_AttributeValueAssertion: $.ComponentSpec[] = [
  new $.ComponentSpec(
    'attributeDesc',
    false,
    $.hasTag(_TagClass.universal, 4)
  ),
  new $.ComponentSpec(
    'assertionValue',
    false,
    $.hasTag(_TagClass.universal, 4)
  ),
];


/**
 * @summary The Trailing Root Component Types of AttributeValueAssertion
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_AttributeValueAssertion: $.ComponentSpec[] = [];


/**
 * @summary The Extension Addition Component Types of AttributeValueAssertion
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_AttributeValueAssertion: $.ComponentSpec[] = [];


/**
 * @summary Decodes an ASN.1 element into a(n) AttributeValueAssertion
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {AttributeValueAssertion} The decoded data structure.
 */
export function _decode_AttributeValueAssertion(el: _Element): AttributeValueAssertion {
    const sequence: _Element[] = el.sequence;
    if (sequence.length < 2) {
        throw new _ConstructionError(
            'AttributeValueAssertion contained only ' +
            sequence.length.toString() +
            ' elements.'
        );
    }
    sequence[0].name = 'attributeDesc';
    sequence[1].name = 'assertionValue';
    let attributeDesc!: AttributeDescription;
    let assertionValue!: AssertionValue;
    attributeDesc = _decode_AttributeDescription(sequence[0]);
    assertionValue = _decode_AssertionValue(sequence[1]);
    return new AttributeValueAssertion(
        attributeDesc,
        assertionValue,
        sequence.slice(2)
    );
}


/**
 * @summary Encodes a(n) AttributeValueAssertion into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The AttributeValueAssertion, encoded as an ASN.1 Element.
 */
export function _encode_AttributeValueAssertion(
  value: AttributeValueAssertion,
  _elGetter: $.ASN1Encoder<AttributeValueAssertion>
): _Element {
    const components: _Element[] = [
        _encode_AttributeDescription(value.attributeDesc, $.BER),
        _encode_AssertionValue(value.assertionValue, $.BER),
        ...value._unrecognizedExtensionsList ?? [],
    ];
    return $._encodeSequence(components, $.BER);
}


/* eslint-enable */
