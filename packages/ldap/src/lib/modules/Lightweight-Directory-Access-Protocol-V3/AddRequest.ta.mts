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
  type LDAPDN,
  _decode_LDAPDN,
  _encode_LDAPDN,
} from '../Lightweight-Directory-Access-Protocol-V3/LDAPDN.ta.mjs';
import {
  type AttributeList,
  _decode_AttributeList,
  _encode_AttributeList,
} from '../Lightweight-Directory-Access-Protocol-V3/AttributeList.ta.mjs';
import {
  formatLdifAttribute,
  ldapString,
} from '../../textual.mjs';
import type { PartialAttributeJSON } from '../Lightweight-Directory-Access-Protocol-V3/PartialAttribute.ta.mjs';

/**
 * JSON encoding of {@link AddRequest}.
 *
 * `entry` is the DN decoded from its UTF-8 octets.
 */
export type AddRequestJSON = {
  entry: string;
  attributes: PartialAttributeJSON[];
};

/**
 * @summary AddRequest
 * @description
 *
 * Create an entry. `entry` MUST NOT already exist; its immediate
 * parent MUST exist (`noSuchObject` + `matchedDN` = last existing
 * ancestor). No alias deref. Clients MAY omit RDN attributes (server
 * takes them from the DN) and MUST NOT supply NO-USER-MODIFICATION
 * operational attributes.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * AddRequest ::= [APPLICATION 8]  SEQUENCE {
 *   entry       LDAPDN,
 *   attributes  AttributeList
 * }
 * ```
 *
 */
export class AddRequest {
  /**
   * @summary `entry`.
   * @description
   *
   * DN of the new entry. MUST NOT exist; parent MUST exist. No alias
   * deref.
   *
   * @public
   * @readonly
   */
  public readonly entry: LDAPDN;
  /**
   * @summary `attributes`.
   * @description
   *
   * Entry content plus optional RDN attributes. Each Attribute needs
   * ≥1 value. Order not significant.
   *
   * @public
   * @readonly
   */
  public readonly attributes: AttributeList;
  /**
   * @summary Extensions that are not recognized.
   * @public
   * @readonly
   */
  public readonly _unrecognizedExtensionsList: _Element[];

  constructor(
    entry: LDAPDN,
    attributes: AttributeList,
    _unrecognizedExtensionsList: _Element[] = []
  ) {
    this.entry = entry;
    this.attributes = attributes;
    this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
  }

  /**
   * @summary Restructures an object into a AddRequest
   * @description
   *
   * This takes an `object` and converts it to a `AddRequest`.
   *
   * @public
   * @static
   * @method
   * @param {Object} _o An object having all of the keys and values of a `AddRequest`.
   * @returns {AddRequest}
   */
  public static _from_object(
    _o: { [_K in keyof AddRequest]: AddRequest[_K] }
  ): AddRequest {
    return new AddRequest(
      _o.entry,
      _o.attributes,
      _o._unrecognizedExtensionsList
    );
  }

  /**
   * @summary LDIF add record (IETF RFC 2849).
   * @description
   *
   * `dn`, `changetype: add`, then one line per attribute value. Attributes
   * with no values are omitted. Unrecognized extensions are omitted.
   *
   * @returns The LDIF record
   * @public
   */
  public toString(): string {
    const lines: string[] = [
      formatLdifAttribute('dn', this.entry),
      'changetype: add',
    ];
    for (const attribute of this.attributes) {
      const text: string = attribute.toString();
      if (text.length > 0) {
        lines.push(text);
      }
    }
    return lines.join('\n');
  }

  /**
   * @summary JSON encoding of this add request.
   * @description
   *
   * `entry` is the DN as a UTF-8 string. Unrecognized extensions are not
   * represented. Empty attribute value sets are kept.
   *
   * @returns The JSON encoding
   * @public
   */
  public toJSON(): AddRequestJSON {
    return {
      entry: ldapString(this.entry),
      attributes: this.attributes.map((attribute) => attribute.toJSON()),
    };
  }
}


/**
 * @summary The Leading Root Component Types of AddRequest
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_AddRequest: $.ComponentSpec[] = [
  new $.ComponentSpec(
    'entry',
    false,
    $.hasTag(_TagClass.universal, 4)
  ),
  new $.ComponentSpec(
    'attributes',
    false,
    $.hasTag(_TagClass.universal, 16)
  ),
];


/**
 * @summary The Trailing Root Component Types of AddRequest
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_AddRequest: $.ComponentSpec[] = [];


/**
 * @summary The Extension Addition Component Types of AddRequest
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_AddRequest: $.ComponentSpec[] = [];


let _cached_decoder_for_AddRequest: $.ASN1Decoder<AddRequest> | null = null;


/**
 * @summary Decodes an ASN.1 element into a(n) AddRequest
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {AddRequest} The decoded data structure.
 */
export function _decode_AddRequest(el: _Element): AddRequest {
  if (!_cached_decoder_for_AddRequest) {
    _cached_decoder_for_AddRequest = $._decode_implicit<AddRequest>(
      () =>
        function (el: _Element): AddRequest {
          const sequence: _Element[] = el.sequence;
          if (sequence.length < 2) {
            throw new _ConstructionError(
              'AddRequest contained only ' +
                sequence.length.toString() +
                ' elements.'
            );
          }
          sequence[0].name = 'entry';
          sequence[1].name = 'attributes';
          let entry!: LDAPDN;
          let attributes!: AttributeList;
          entry = _decode_LDAPDN(sequence[0]);
          attributes = _decode_AttributeList(sequence[1]);
          return new AddRequest(entry, attributes, sequence.slice(2));
        }
    );
  }
  return _cached_decoder_for_AddRequest(el);
}


let _cached_encoder_for_AddRequest: $.ASN1Encoder<AddRequest> | null = null;


/**
 * @summary Encodes a(n) AddRequest into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The AddRequest, encoded as an ASN.1 Element.
 */
export function _encode_AddRequest(
  value: AddRequest,
  elGetter: $.ASN1Encoder<AddRequest>
): _Element {
  if (!_cached_encoder_for_AddRequest) {
    _cached_encoder_for_AddRequest = $._encode_implicit(
      _TagClass.application,
      8,
      () =>
        function (
          value: AddRequest        ): _Element {
          const unrecognizedExtensions = value._unrecognizedExtensionsList;
          const components: _Element[] = new Array<_Element>(
              2 + (unrecognizedExtensions?.length ?? 0)
          );
          let componentIndex: number = 0;
          /* REQUIRED   */ components[componentIndex++] = _encode_LDAPDN(value.entry, $.BER);
          /* REQUIRED   */ components[componentIndex++] = _encode_AttributeList(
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
  return _cached_encoder_for_AddRequest(value, elGetter);
}


/* eslint-enable */
