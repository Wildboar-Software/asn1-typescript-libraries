/* eslint-disable */
import {
  type OPTIONAL,
  type BOOLEAN,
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
  type MatchingRuleId,
  _decode_MatchingRuleId,
  _encode_MatchingRuleId,
} from '../Lightweight-Directory-Access-Protocol-V3/MatchingRuleId.ta.mjs';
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
  rfc4515Extensible,
  type OctetsJSON,
} from '../../textual.mjs';

/**
 * JSON encoding of {@link MatchingRuleAssertion}.
 *
 * `matchingRule` and `type` are decoded from UTF-8. Absent optional
 * components are omitted. `dnAttributes` is omitted when it is not `TRUE`
 * (the DEFAULT). `matchValue` is always `{ hex }`, plus `utf8` when the
 * octets are well-formed UTF-8.
 */
export type MatchingRuleAssertionJSON = {
  matchingRule?: string;
  type?: string;
  matchValue: OctetsJSON;
  dnAttributes?: true;
};

/**
 * @summary MatchingRuleAssertion
 * @description
 *
 * Extensible match. If `matchingRule` is absent, `type_` MUST be
 * present and EQUALITY is used. If `type_` is absent, `matchValue` is
 * compared to every attribute that supports the rule. If both present,
 * compared to that type and subtypes. `dnAttributes` TRUE also matches
 * AVAs in the entry's DN. Assertion syntax is that of the matching
 * rule. Unrecognized/unsuitable rule or invalid assertion → Undefined.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * MatchingRuleAssertion ::= SEQUENCE {
 *   matchingRule  [1]  MatchingRuleId OPTIONAL,
 *   type          [2]  AttributeDescription OPTIONAL,
 *   matchValue    [3]  AssertionValue,
 *   dnAttributes  [4]  BOOLEAN DEFAULT FALSE
 * }
 * ```
 *
 */
export class MatchingRuleAssertion {
  /**
   * @summary `matchingRule`.
   * @description
   *
   * Rule id; omit to use the attribute's EQUALITY rule (`type_`
   * required then).
   *
   * @public
   * @readonly
   */
  public readonly matchingRule: OPTIONAL<MatchingRuleId>;
  /**
   * @summary `type_`.
   * @description
   *
   * Attribute to match; omit to apply the rule to all supporting
   * attributes. At least one of `matchingRule` / `type_` must be
   * usable as above.
   *
   * @public
   * @readonly
   */
  public readonly type_: OPTIONAL<AttributeDescription>;
  /**
   * @summary `matchValue`.
   * @description
   *
   * Encoded in the matching rule's assertion syntax.
   *
   * @public
   * @readonly
   */
  public readonly matchValue: AssertionValue;
  /**
   * @summary `dnAttributes`.
   * @description
   *
   * DEFAULT FALSE. TRUE: also apply against AttributeValueAssertions
   * in the entry's DN.
   *
   * @public
   * @readonly
   */
  public readonly dnAttributes?: OPTIONAL<BOOLEAN>;
  /**
   * @summary Extensions that are not recognized.
   * @public
   * @readonly
   */
  public readonly _unrecognizedExtensionsList: _Element[];

  constructor(
    matchingRule: OPTIONAL<MatchingRuleId>,
    type_: OPTIONAL<AttributeDescription>,
    matchValue: AssertionValue,
    dnAttributes?: OPTIONAL<BOOLEAN>,
    _unrecognizedExtensionsList: _Element[] = []
  ) {
    this.matchingRule = matchingRule;
    this.type_ = type_;
    this.matchValue = matchValue;
    this.dnAttributes = dnAttributes;
    this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
  }

  /**
   * @summary Restructures an object into a MatchingRuleAssertion
   * @description
   *
   * This takes an `object` and converts it to a `MatchingRuleAssertion`.
   *
   * @public
   * @static
   * @method
   * @param {Object} _o An object having all of the keys and values of a `MatchingRuleAssertion`.
   * @returns {MatchingRuleAssertion}
   */
  public static _from_object(
    _o: { [_K in keyof MatchingRuleAssertion]: MatchingRuleAssertion[_K] }
  ): MatchingRuleAssertion {
    return new MatchingRuleAssertion(
      _o.matchingRule,
      _o.type_,
      _o.matchValue,
      _o.dnAttributes,
      _o._unrecognizedExtensionsList
    );
  }

  /**
   * @summary Getter that returns the default value for `dnAttributes`.
   * @public
   * @static
   * @method
   */
  public static get _default_value_for_dnAttributes(): BOOLEAN {
    return false;
  }

  /**
   * @summary RFC 4515 extensible match.
   * @description
   *
   * Includes the surrounding parentheses: `attr:dn:rule:=value`, omitting
   * any piece that is absent. `:dn` is written only when `dnAttributes` is
   * `TRUE`.
   *
   * @returns The filter string
   * @public
   */
  public toString(): string {
    return rfc4515Extensible({
      type_: this.type_,
      matchingRule: this.matchingRule,
      matchValue: this.matchValue,
      dnAttributes: this.dnAttributes,
    });
  }

  /**
   * @summary JSON encoding of this extensible match.
   * @description
   *
   * `matchingRule` and `type` are UTF-8 strings. Unrecognized extensions
   * are not represented.
   *
   * @returns The JSON encoding
   * @public
   */
  public toJSON(): MatchingRuleAssertionJSON {
    const json: MatchingRuleAssertionJSON = {
      matchValue: octetsToJSON(this.matchValue),
    };
    if (this.matchingRule) {
      json.matchingRule = ldapString(this.matchingRule);
    }
    if (this.type_) {
      json.type = ldapString(this.type_);
    }
    if (this.dnAttributes) {
      json.dnAttributes = true;
    }
    return json;
  }
}


/**
 * @summary The Leading Root Component Types of MatchingRuleAssertion
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_MatchingRuleAssertion: $.ComponentSpec[] = [
  new $.ComponentSpec(
    'matchingRule',
    true,
    $.hasTag(_TagClass.context, 1)
  ),
  new $.ComponentSpec(
    'type',
    true,
    $.hasTag(_TagClass.context, 2)
  ),
  new $.ComponentSpec(
    'matchValue',
    false,
    $.hasTag(_TagClass.context, 3)
  ),
  new $.ComponentSpec(
    'dnAttributes',
    true,
    $.hasTag(_TagClass.context, 4)
  ),
];


/**
 * @summary The Trailing Root Component Types of MatchingRuleAssertion
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_MatchingRuleAssertion: $.ComponentSpec[] = [];


/**
 * @summary The Extension Addition Component Types of MatchingRuleAssertion
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_MatchingRuleAssertion: $.ComponentSpec[] = [];


/**
 * @summary Decodes an ASN.1 element into a(n) MatchingRuleAssertion
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {MatchingRuleAssertion} The decoded data structure.
 */
export function _decode_MatchingRuleAssertion(el: _Element): MatchingRuleAssertion {
    let matchingRule: OPTIONAL<MatchingRuleId>;
    let type_: OPTIONAL<AttributeDescription>;
    let matchValue!: AssertionValue;
    let dnAttributes: OPTIONAL<BOOLEAN> =
    MatchingRuleAssertion._default_value_for_dnAttributes;
    let _unrecognizedExtensionsList: _Element[] = [];
    const callbacks: $.DecodingMap = {
        matchingRule: (_el: _Element): void => {
            matchingRule = $._decode_implicit<MatchingRuleId>(
            () => _decode_MatchingRuleId
            )(_el);
        },
        type: (_el: _Element): void => {
            type_ = $._decode_implicit<AttributeDescription>(
            () => _decode_AttributeDescription
            )(_el);
        },
        matchValue: (_el: _Element): void => {
            matchValue = $._decode_implicit<AssertionValue>(
            () => _decode_AssertionValue
            )(_el);
        },
        dnAttributes: (_el: _Element): void => {
            dnAttributes = $._decode_implicit<BOOLEAN>(() => $._decodeBoolean)(
            _el
            );
        },
    };
    $._parse_sequence(
        el,
        callbacks,
        _root_component_type_list_1_spec_for_MatchingRuleAssertion,
        _extension_additions_list_spec_for_MatchingRuleAssertion,
        _root_component_type_list_2_spec_for_MatchingRuleAssertion,
        (ext: _Element): void => {
            _unrecognizedExtensionsList.push(ext);
        }
    );
    return new MatchingRuleAssertion (
        matchingRule,
        type_,
        matchValue,
        dnAttributes,
        _unrecognizedExtensionsList
    );
}


/**
 * @summary Encodes a(n) MatchingRuleAssertion into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The MatchingRuleAssertion, encoded as an ASN.1 Element.
 */
export function _encode_MatchingRuleAssertion(
  value: MatchingRuleAssertion
): _Element {
    const components: _Element[] = [];
    if (value.matchingRule) {
        const c = $._encode_implicit(
            _TagClass.context,
            1,
            () => _encode_MatchingRuleId,
            $.BER
        )(value.matchingRule, $.BER);
        components.push(c);
    }
    if (value.type_) {
        const c = $._encode_implicit(
            _TagClass.context,
            2,
            () => _encode_AttributeDescription,
            $.BER
        )(value.type_, $.BER);
        components.push(c);
    }
    components.push($._encode_implicit(
        _TagClass.context,
        3,
        () => _encode_AssertionValue,
        $.BER
    )(value.matchValue, $.BER));
    if (value.dnAttributes) {
        const c = $._encode_implicit(
            _TagClass.context,
            4,
            () => $._encodeBoolean,
            $.BER
        )(value.dnAttributes, $.BER);
        components.push(c);
    }
    for (const extension of value._unrecognizedExtensionsList ?? []) {
        components.push(extension);
    }
    return $._encodeSequence(components, $.BER);
}


/* eslint-enable */
