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
  ModifyRequest_changes_change,
  _decode_ModifyRequest_changes_change,
  _encode_ModifyRequest_changes_change,
} from '../Lightweight-Directory-Access-Protocol-V3/ModifyRequest-changes-change.ta.mjs';
import { formatLdifAttribute, ldapString } from '../../textual.mjs';
import type { ModifyRequest_changes_changeJSON } from '../Lightweight-Directory-Access-Protocol-V3/ModifyRequest-changes-change.ta.mjs';

/**
 * JSON encoding of {@link ModifyRequest}.
 *
 * `object` is the DN decoded from its UTF-8 octets.
 */
export type ModifyRequestJSON = {
  object: string;
  changes: ModifyRequest_changes_changeJSON[];
};

/**
 * @summary ModifyRequest
 * @description
 *
 * Atomic: all `changes` applied in listed order or none. Intermediate
 * states may violate schema; the final entry MUST conform. No alias
 * deref on `object`. Cannot remove distinguished (RDN) values --
 * `notAllowedOnRDN`; use ModifyDN. If no response (abandon/disconnect),
 * the client cannot tell whether it applied.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * ModifyRequest ::= [APPLICATION 6]  SEQUENCE {
 *   object   LDAPDN,
 *   changes
 *     SEQUENCE OF change
 *       SEQUENCE {operation     ENUMERATED {add(0), delete(1), replace(2), ...
 *                                           },
 *                 modification  PartialAttribute}
 * }
 * ```
 *
 */
export class ModifyRequest {
  /**
   * @summary `object`.
   * @description
   *
   * Target DN. Server SHALL NOT alias-dereference.
   *
   * @public
   * @readonly
   */
  public readonly object: LDAPDN;
  /**
   * @summary `changes`.
   * @description
   *
   * Ordered; applied as one atomic operation. Intermediate schema
   * violations are allowed; the resulting entry MUST be valid.
   *
   * @public
   * @readonly
   */
  public readonly changes: ModifyRequest_changes_change[];
  /**
   * @summary Extensions that are not recognized.
   * @public
   * @readonly
   */
  public readonly _unrecognizedExtensionsList: _Element[];

  constructor(
    object: LDAPDN,
    changes: ModifyRequest_changes_change[],
    _unrecognizedExtensionsList: _Element[] = []
  ) {
    this.object = object;
    this.changes = changes;
    this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
  }

  /**
   * @summary Restructures an object into a ModifyRequest
   * @description
   *
   * This takes an `object` and converts it to a `ModifyRequest`.
   *
   * @public
   * @static
   * @method
   * @param {Object} _o An object having all of the keys and values of a `ModifyRequest`.
   * @returns {ModifyRequest}
   */
  public static _from_object(
    _o: { [_K in keyof ModifyRequest]: ModifyRequest[_K] }
  ): ModifyRequest {
    return new ModifyRequest(
      _o.object,
      _o.changes,
      _o._unrecognizedExtensionsList
    );
  }

  /**
   * @summary LDIF modify record (IETF RFC 2849).
   * @description
   *
   * `dn`, `changetype: modify`, then each change separated by `-`.
   * Unrecognized extensions are omitted.
   *
   * @returns The LDIF record
   * @public
   */
  public toString(): string {
    const lines: string[] = [
      formatLdifAttribute('dn', this.object),
      'changetype: modify',
    ];
    if (this.changes.length > 0) {
      lines.push(this.changes.map((change) => change.toString()).join('\n-\n'));
      lines.push('-');
    }
    return lines.join('\n');
  }

  /**
   * @summary JSON encoding of this modify request.
   * @description
   *
   * `object` is the DN as a UTF-8 string. Unrecognized extensions are not
   * represented. Change order is kept.
   *
   * @returns The JSON encoding
   * @public
   */
  public toJSON(): ModifyRequestJSON {
    return {
      object: ldapString(this.object),
      changes: this.changes.map((change) => change.toJSON()),
    };
  }
}


/**
 * @summary The Leading Root Component Types of ModifyRequest
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_ModifyRequest: $.ComponentSpec[] = [
  new $.ComponentSpec(
    'object',
    false,
    $.hasTag(_TagClass.universal, 4)
  ),
  new $.ComponentSpec(
    'changes',
    false,
    $.hasTag(_TagClass.universal, 16)
  ),
];


/**
 * @summary The Trailing Root Component Types of ModifyRequest
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_ModifyRequest: $.ComponentSpec[] = [];


/**
 * @summary The Extension Addition Component Types of ModifyRequest
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_ModifyRequest: $.ComponentSpec[] = [];


let _cached_decoder_for_ModifyRequest: $.ASN1Decoder<ModifyRequest> | null = null;


/**
 * @summary Decodes an ASN.1 element into a(n) ModifyRequest
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {ModifyRequest} The decoded data structure.
 */
export function _decode_ModifyRequest(el: _Element): ModifyRequest {
  if (!_cached_decoder_for_ModifyRequest) {
    _cached_decoder_for_ModifyRequest = $._decode_implicit<ModifyRequest>(
      () =>
        function (el: _Element): ModifyRequest {
          const sequence: _Element[] = el.sequence;
          if (sequence.length < 2) {
            throw new _ConstructionError(
              'ModifyRequest contained only ' +
                sequence.length.toString() +
                ' elements.'
            );
          }
          sequence[0].name = 'object';
          sequence[1].name = 'changes';
          let object!: LDAPDN;
          let changes!: ModifyRequest_changes_change[];
          object = _decode_LDAPDN(sequence[0]);
          changes = $._decodeSequenceOf<ModifyRequest_changes_change>(
            () => _decode_ModifyRequest_changes_change
          )(sequence[1]);
          return new ModifyRequest(object, changes, sequence.slice(2));
        }
    );
  }
  return _cached_decoder_for_ModifyRequest(el);
}


let _cached_encoder_for_ModifyRequest: $.ASN1Encoder<ModifyRequest> | null = null;


/**
 * @summary Encodes a(n) ModifyRequest into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The ModifyRequest, encoded as an ASN.1 Element.
 */
export function _encode_ModifyRequest(
  value: ModifyRequest,
  elGetter: $.ASN1Encoder<ModifyRequest>
): _Element {
  if (!_cached_encoder_for_ModifyRequest) {
    _cached_encoder_for_ModifyRequest = $._encode_implicit(
      _TagClass.application,
      6,
      () =>
        function (
          value: ModifyRequest        ): _Element {
          const unrecognizedExtensions = value._unrecognizedExtensionsList;
          const components: _Element[] = new Array<_Element>(
              2 + (unrecognizedExtensions?.length ?? 0)
          );
          let componentIndex: number = 0;
          /* REQUIRED   */ components[componentIndex++] = _encode_LDAPDN(value.object, $.BER);
          /* REQUIRED   */ components[componentIndex++] = $._encodeSequenceOf<ModifyRequest_changes_change>(
            () => _encode_ModifyRequest_changes_change,
            $.BER
          )(value.changes, $.BER);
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
  return _cached_encoder_for_ModifyRequest(value, elGetter);
}


/* eslint-enable */
