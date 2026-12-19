/* eslint-disable */
import {
  type BOOLEAN,
  type INTEGER,
  ASN1Element as _Element,
  ASN1TagClass as _TagClass,
  ASN1Construction as _Construction,
  ASN1UniversalType as _UniversalType,
  ObjectIdentifier as _OID,
  External as _External,
  EmbeddedPDV as _PDV,
  ASN1ConstructionError as _ConstructionError,
  ASN1OverflowError,
} from '@wildboar/asn1';
import * as $ from '@wildboar/asn1/functional';
import { requireElement } from '../../utils/requireElement.mjs';
import { maxInt } from './maxInt.va.mjs';
import {
  type LDAPDN,
  _decode_LDAPDN,
  _encode_LDAPDN,
} from '../Lightweight-Directory-Access-Protocol-V3/LDAPDN.ta.mjs';
import {
  type SearchRequest_scope,
  _enum_for_SearchRequest_scope,
  _decode_SearchRequest_scope,
  _encode_SearchRequest_scope,
} from '../Lightweight-Directory-Access-Protocol-V3/SearchRequest-scope.ta.mjs';
import {
  SearchRequest_derefAliases,
  _enum_for_SearchRequest_derefAliases,
  _decode_SearchRequest_derefAliases,
  _encode_SearchRequest_derefAliases,
} from '../Lightweight-Directory-Access-Protocol-V3/SearchRequest-derefAliases.ta.mjs';
import {
  type Filter,
  _decode_Filter,
  _encode_Filter,
} from '../Lightweight-Directory-Access-Protocol-V3/Filter.ta.mjs';
import {
  type AttributeSelection,
  _decode_AttributeSelection,
  _encode_AttributeSelection,
} from '../Lightweight-Directory-Access-Protocol-V3/AttributeSelection.ta.mjs';

/**
 * @summary SearchRequest
 * @description
 *
 * Returns zero or more SearchResultEntry/SearchResultReference then
 * one SearchResultDone. `sizeLimit`/`timeLimit` 0 = no *client* limit
 * (server may still impose one). `typesOnly` TRUE returns descriptions
 * without values. X.500 read ≈ baseObject + `(objectClass=*)`; list ≈
 * singleLevel + same filter.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * SearchRequest ::= [APPLICATION 3]  SEQUENCE {
 *   baseObject    LDAPDN,
 *   scope
 *     ENUMERATED {baseObject(0), singleLevel(1), wholeSubtree(2), ...
 *                 },
 *   derefAliases
 *     ENUMERATED {neverDerefAliases(0), derefInSearching(1),
 *                 derefFindingBaseObj(2), derefAlways(3)},
 *   sizeLimit     INTEGER(0..maxInt),
 *   timeLimit     INTEGER(0..maxInt),
 *   typesOnly     BOOLEAN,
 *   filter        Filter,
 *   attributes    AttributeSelection
 * }
 * ```
 *
 */
export class SearchRequest {
  /**
   * @summary `baseObject`.
   * @description
   *
   * Base DN (or empty for root DSE). Alias handling depends on
   * `derefAliases`.
   *
   * @public
   * @readonly
   */
  public readonly baseObject: LDAPDN;
  /**
   * @summary `scope`.
   * @description
   *
   * `baseObject` = that entry only; `singleLevel` = immediate
   * children, not the base; `wholeSubtree` = base plus all
   * subordinates. Extensible.
   *
   * @public
   * @readonly
   */
  public readonly scope: SearchRequest_scope;
  /**
   * @summary `derefAliases`.
   * @description
   *
   * Alias deref is recursive; servers MUST detect loops. Not an
   * extensible ENUMERATED in RFC 4511.
   *
   * @public
   * @readonly
   */
  public readonly derefAliases: SearchRequest_derefAliases;
  /**
   * @summary `sizeLimit`.
   * @description
   *
   * Max entries returned. 0 = no client-requested limit. Range
   * 0..maxInt.
   *
   * @public
   * @readonly
   */
  public readonly sizeLimit: INTEGER & number;
  /**
   * @summary `timeLimit`.
   * @description
   *
   * Max seconds. 0 = no client-requested limit. Range 0..maxInt.
   *
   * @public
   * @readonly
   */
  public readonly timeLimit: INTEGER & number;
  /**
   * @summary `typesOnly`.
   * @description
   *
   * TRUE: return attribute descriptions only (`vals` empty). FALSE:
   * descriptions and values.
   *
   * @public
   * @readonly
   */
  public readonly typesOnly: BOOLEAN;
  /**
   * @summary `filter`.
   * @description
   *
   * Three-valued logic (TRUE/FALSE/Undefined). FALSE or Undefined →
   * entry omitted. Unrecognized types/rules → Undefined, not an
   * error.
   *
   * @public
   * @readonly
   */
  public readonly filter: Filter;
  /**
   * @summary `attributes`.
   * @description
   *
   * Empty list = all user attributes. `"*"` = all user attrs plus
   * any listed operational. `"1.1"` alone = no attributes. Duplicates
   * and unknown names are ignored. Operational attrs only if named.
   *
   * @public
   * @readonly
   */
  public readonly attributes: AttributeSelection;
  /**
   * @summary Extensions that are not recognized.
   * @public
   * @readonly
   */
  public readonly _unrecognizedExtensionsList: _Element[];

  constructor(
    baseObject: LDAPDN,
    scope: SearchRequest_scope,
    derefAliases: SearchRequest_derefAliases,
    sizeLimit: INTEGER & number,
    timeLimit: INTEGER & number,
    typesOnly: BOOLEAN,
    filter: Filter,
    attributes: AttributeSelection,
    _unrecognizedExtensionsList: _Element[] = []
  ) {
    this.baseObject = baseObject;
    this.scope = scope;
    this.derefAliases = derefAliases;
    this.sizeLimit = sizeLimit;
    this.timeLimit = timeLimit;
    this.typesOnly = typesOnly;
    this.filter = filter;
    this.attributes = attributes;
    this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
  }

  /**
   * @summary Restructures an object into a SearchRequest
   * @description
   *
   * This takes an `object` and converts it to a `SearchRequest`.
   *
   * @public
   * @static
   * @method
   * @param {Object} _o An object having all of the keys and values of a `SearchRequest`.
   * @returns {SearchRequest}
   */
  public static _from_object(
    _o: { [_K in keyof SearchRequest]: SearchRequest[_K] }
  ): SearchRequest {
    return new SearchRequest(
      _o.baseObject,
      _o.scope,
      _o.derefAliases,
      _o.sizeLimit,
      _o.timeLimit,
      _o.typesOnly,
      _o.filter,
      _o.attributes,
      _o._unrecognizedExtensionsList
    );
  }

  /**
   * @summary The enum used as the type of the component `scope`
   * @public
   * @static
   */

  public static _enum_for_scope: typeof _enum_for_SearchRequest_scope = _enum_for_SearchRequest_scope;
  /**
   * @summary The enum used as the type of the component `derefAliases`
   * @public
   * @static
   */

  public static _enum_for_derefAliases: typeof _enum_for_SearchRequest_derefAliases = _enum_for_SearchRequest_derefAliases;
}


/**
 * @summary The Leading Root Component Types of SearchRequest
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_SearchRequest: $.ComponentSpec[] = [
  new $.ComponentSpec(
    'baseObject',
    false,
    $.hasTag(_TagClass.universal, 4)
  ),
  new $.ComponentSpec(
    'scope',
    false,
    $.hasTag(_TagClass.universal, 10)
  ),
  new $.ComponentSpec(
    'derefAliases',
    false,
    $.hasTag(_TagClass.universal, 10)
  ),
  new $.ComponentSpec(
    'sizeLimit',
    false,
    $.hasTag(_TagClass.universal, 2)
  ),
  new $.ComponentSpec(
    'timeLimit',
    false,
    $.hasTag(_TagClass.universal, 2)
  ),
  new $.ComponentSpec(
    'typesOnly',
    false,
    $.hasTag(_TagClass.universal, 1)
  ),
  new $.ComponentSpec('filter', false, $.hasAnyTag),
  new $.ComponentSpec(
    'attributes',
    false,
    $.hasTag(_TagClass.universal, 16)
  ),
];


/**
 * @summary The Trailing Root Component Types of SearchRequest
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_SearchRequest: $.ComponentSpec[] = [];


/**
 * @summary The Extension Addition Component Types of SearchRequest
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_SearchRequest: $.ComponentSpec[] = [];


let _cached_decoder_for_SearchRequest: $.ASN1Decoder<SearchRequest> | null = null;


/**
 * @summary Decodes an ASN.1 element into a(n) SearchRequest
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {SearchRequest} The decoded data structure.
 */
export function _decode_SearchRequest(el: _Element): SearchRequest {
  if (!_cached_decoder_for_SearchRequest) {
    _cached_decoder_for_SearchRequest = $._decode_implicit<SearchRequest>(
      () =>
        function (el: _Element): SearchRequest {
          const sequence: _Element[] = el.sequence;
          if (sequence.length < 8) {
            throw new _ConstructionError(
              'SearchRequest contained only ' +
                sequence.length.toString() +
                ' elements.'
            );
          }
          requireElement(sequence[0], _TagClass.universal, _UniversalType.octetString, _Construction.primitive, 'SearchRequest.baseObject');
          requireElement(sequence[1], _TagClass.universal, _UniversalType.enumerated, _Construction.primitive, 'SearchRequest.scope');
          requireElement(sequence[2], _TagClass.universal, _UniversalType.enumerated, _Construction.primitive, 'SearchRequest.derefAliases');
          requireElement(sequence[3], _TagClass.universal, _UniversalType.integer, _Construction.primitive, 'SearchRequest.sizeLimit');
          requireElement(sequence[4], _TagClass.universal, _UniversalType.integer, _Construction.primitive, 'SearchRequest.timeLimit');
          requireElement(sequence[5], _TagClass.universal, _UniversalType.boolean, _Construction.primitive, 'SearchRequest.typesOnly');
          requireElement(sequence[7], _TagClass.universal, _UniversalType.sequence, _Construction.constructed, 'SearchRequest.attributes');
          sequence[0].name = 'baseObject';
          sequence[1].name = 'scope';
          sequence[2].name = 'derefAliases';
          sequence[3].name = 'sizeLimit';
          sequence[4].name = 'timeLimit';
          sequence[5].name = 'typesOnly';
          sequence[6].name = 'filter';
          sequence[7].name = 'attributes';
          let baseObject!: LDAPDN;
          let scope!: SearchRequest_scope;
          let derefAliases!: SearchRequest_derefAliases;
          let typesOnly!: BOOLEAN;
          let filter!: Filter;
          let attributes!: AttributeSelection;
          baseObject = _decode_LDAPDN(sequence[0]);
          scope = _decode_SearchRequest_scope(sequence[1]);
          derefAliases = _decode_SearchRequest_derefAliases(sequence[2]);
          const sizeLimit = $._decodeInteger(sequence[3]);
          const timeLimit = $._decodeInteger(sequence[4]);
          if (sizeLimit < 0 || sizeLimit > maxInt) {
            throw new ASN1OverflowError('SearchRequest.sizeLimit violates INTEGER (0..maxInt).', sequence[3]);
          }
          if (timeLimit < 0 || timeLimit > maxInt) {
            throw new ASN1OverflowError('SearchRequest.timeLimit violates INTEGER (0..maxInt).', sequence[4]);
          }
          typesOnly = $._decodeBoolean(sequence[5]);
          if (sequence[5].value.length !== 1 || (typesOnly && sequence[5].value[0] !== 0xFF)) {
            throw new _ConstructionError('Invalid LDAP BOOLEAN encoding for SearchRequest.typesOnly.', sequence[5]);
          }
          filter = _decode_Filter(sequence[6]);
          attributes = _decode_AttributeSelection(sequence[7]);
          return new SearchRequest(
            baseObject,
            scope,
            derefAliases,
            Number(sizeLimit),
            Number(timeLimit),
            typesOnly,
            filter,
            attributes,
            sequence.slice(8)
          );
        }
    );
  }
  return _cached_decoder_for_SearchRequest(el);
}


let _cached_encoder_for_SearchRequest: $.ASN1Encoder<SearchRequest> | null = null;


/**
 * @summary Encodes a(n) SearchRequest into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The SearchRequest, encoded as an ASN.1 Element.
 */
export function _encode_SearchRequest(
  value: SearchRequest,
  elGetter: $.ASN1Encoder<SearchRequest>
): _Element {
  if (!_cached_encoder_for_SearchRequest) {
    _cached_encoder_for_SearchRequest = $._encode_implicit(
      _TagClass.application,
      3,
      () =>
        function (
          value: SearchRequest        ): _Element {
          const unrecognizedExtensions = value._unrecognizedExtensionsList;
          const components: _Element[] = new Array<_Element>(
              8 + (unrecognizedExtensions?.length ?? 0)
          );
          let componentIndex: number = 0;
          /* REQUIRED   */ components[componentIndex++] = _encode_LDAPDN(value.baseObject, $.BER);
          /* REQUIRED   */ components[componentIndex++] = _encode_SearchRequest_scope(
            value.scope,
            $.BER
          );
          /* REQUIRED   */ components[componentIndex++] = _encode_SearchRequest_derefAliases(
            value.derefAliases,
            $.BER
          );
          /* REQUIRED   */ components[componentIndex++] = $._encodeInteger(value.sizeLimit, $.BER);
          /* REQUIRED   */ components[componentIndex++] = $._encodeInteger(value.timeLimit, $.BER);
          /* REQUIRED   */ components[componentIndex++] = $._encodeBoolean(value.typesOnly, $.BER);
          /* REQUIRED   */ components[componentIndex++] = _encode_Filter(value.filter, $.BER);
          /* REQUIRED   */ components[componentIndex++] = _encode_AttributeSelection(
            value.attributes,
            $.BER
          );
          if (unrecognizedExtensions) {
              for (let extensionIndex = 0; extensionIndex < unrecognizedExtensions.length; extensionIndex++) {
                  components[componentIndex++] = unrecognizedExtensions[extensionIndex];
              }
          }
          components.length = componentIndex;
          return $._encodeSequence(components, $.BER);
        },
      $.BER
    );
  }
  return _cached_encoder_for_SearchRequest(value, elGetter);
}


/* eslint-enable */
