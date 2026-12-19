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
  type LDAPDN,
  _decode_LDAPDN,
  _encode_LDAPDN,
} from '../Lightweight-Directory-Access-Protocol-V3/LDAPDN.ta.mjs';
import {
  type RelativeLDAPDN,
  _decode_RelativeLDAPDN,
  _encode_RelativeLDAPDN,
} from '../Lightweight-Directory-Access-Protocol-V3/RelativeLDAPDN.ta.mjs';
import {
  formatLdifAttribute,
  ldapString,
} from '../../textual.mjs';

/**
 * JSON encoding of {@link ModifyDNRequest}.
 *
 * `entry`, `newrdn`, and `newSuperior` are decoded from their UTF-8 octets.
 * `newSuperior` is omitted when absent.
 */
export type ModifyDNRequestJSON = {
  entry: string;
  newrdn: string;
  deleteoldrdn: boolean;
  newSuperior?: string;
};

/**
 * @summary ModifyDNRequest
 * @description
 *
 * Rename and/or move an entry (and its subtree). No alias deref on
 * `entry` or `newSuperior`. `newrdn` values not already in the entry
 * are added. Clients MUST NOT assume arbitrary moves across servers or
 * naming contexts (`affectsMultipleDSAs`). `newSuperior` MUST exist.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * ModifyDNRequest ::= [APPLICATION 12]  SEQUENCE {
 *   entry         LDAPDN,
 *   newrdn        RelativeLDAPDN,
 *   deleteoldrdn  BOOLEAN,
 *   newSuperior   [0]  LDAPDN OPTIONAL
 * }
 * ```
 *
 */
export class ModifyDNRequest {
  /**
   * @summary `entry`.
   * @description
   *
   * DN of the entry to rename/move. May have subordinates. No alias
   * deref.
   *
   * @public
   * @readonly
   */
  public readonly entry: LDAPDN;
  /**
   * @summary `newrdn`.
   * @description
   *
   * New RDN. When moving without renaming, supply the old RDN.
   * New AVA values are added to the entry.
   *
   * @public
   * @readonly
   */
  public readonly newrdn: RelativeLDAPDN;
  /**
   * @summary `deleteoldrdn`.
   * @description
   *
   * TRUE: drop old-RDN attribute values (that are not also in
   * `newrdn`). FALSE: keep them as non-distinguished values.
   *
   * @public
   * @readonly
   */
  public readonly deleteoldrdn: BOOLEAN;
  /**
   * @summary `newSuperior`.
   * @description
   *
   * If present, existing object that becomes the new parent. MUST
   * exist. No alias deref.
   *
   * @public
   * @readonly
   */
  public readonly newSuperior?: OPTIONAL<LDAPDN>;
  /**
   * @summary Extensions that are not recognized.
   * @public
   * @readonly
   */
  public readonly _unrecognizedExtensionsList: _Element[];

  constructor(
    entry: LDAPDN,
    newrdn: RelativeLDAPDN,
    deleteoldrdn: BOOLEAN,
    newSuperior?: OPTIONAL<LDAPDN>,
    _unrecognizedExtensionsList: _Element[] = []
  ) {
    this.entry = entry;
    this.newrdn = newrdn;
    this.deleteoldrdn = deleteoldrdn;
    this.newSuperior = newSuperior;
    this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
  }

  /**
   * @summary Restructures an object into a ModifyDNRequest
   * @description
   *
   * This takes an `object` and converts it to a `ModifyDNRequest`.
   *
   * @public
   * @static
   * @method
   * @param {Object} _o An object having all of the keys and values of a `ModifyDNRequest`.
   * @returns {ModifyDNRequest}
   */
  public static _from_object(
    _o: { [_K in keyof ModifyDNRequest]: ModifyDNRequest[_K] }
  ): ModifyDNRequest {
    return new ModifyDNRequest(
      _o.entry,
      _o.newrdn,
      _o.deleteoldrdn,
      _o.newSuperior,
      _o._unrecognizedExtensionsList
    );
  }

  /**
   * @summary LDIF moddn record (IETF RFC 2849).
   * @description
   *
   * Uses `changetype: moddn`. `newsuperior` is written only when
   * `newSuperior` is present. `deleteoldrdn` is `1` or `0`.
   * Unrecognized extensions are omitted.
   *
   * @returns The LDIF record
   * @public
   */
  public toString(): string {
    const lines: string[] = [
      formatLdifAttribute('dn', this.entry),
      'changetype: moddn',
      formatLdifAttribute('newrdn', this.newrdn),
      `deleteoldrdn: ${this.deleteoldrdn ? '1' : '0'}`,
    ];
    if (this.newSuperior) {
      lines.push(formatLdifAttribute('newsuperior', this.newSuperior));
    }
    return lines.join('\n');
  }

  /**
   * @summary JSON encoding of this modify-DN request.
   * @description
   *
   * The DNs are UTF-8 strings. Unrecognized extensions are not represented.
   *
   * @returns The JSON encoding
   * @public
   */
  public toJSON(): ModifyDNRequestJSON {
    const json: ModifyDNRequestJSON = {
      entry: ldapString(this.entry),
      newrdn: ldapString(this.newrdn),
      deleteoldrdn: this.deleteoldrdn,
    };
    if (this.newSuperior) {
      json.newSuperior = ldapString(this.newSuperior);
    }
    return json;
  }
}


/**
 * @summary The Leading Root Component Types of ModifyDNRequest
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_ModifyDNRequest: $.ComponentSpec[] = [
  new $.ComponentSpec(
    'entry',
    false,
    $.hasTag(_TagClass.universal, 4)
  ),
  new $.ComponentSpec(
    'newrdn',
    false,
    $.hasTag(_TagClass.universal, 4)
  ),
  new $.ComponentSpec(
    'deleteoldrdn',
    false,
    $.hasTag(_TagClass.universal, 1)
  ),
  new $.ComponentSpec(
    'newSuperior',
    true,
    $.hasTag(_TagClass.context, 0)
  ),
];


/**
 * @summary The Trailing Root Component Types of ModifyDNRequest
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_ModifyDNRequest: $.ComponentSpec[] = [];


/**
 * @summary The Extension Addition Component Types of ModifyDNRequest
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_ModifyDNRequest: $.ComponentSpec[] = [];


let _cached_decoder_for_ModifyDNRequest: $.ASN1Decoder<ModifyDNRequest> | null = null;


/**
 * @summary Decodes an ASN.1 element into a(n) ModifyDNRequest
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {ModifyDNRequest} The decoded data structure.
 */
export function _decode_ModifyDNRequest(el: _Element): ModifyDNRequest {
  if (!_cached_decoder_for_ModifyDNRequest) {
    _cached_decoder_for_ModifyDNRequest = $._decode_implicit<ModifyDNRequest>(
      () =>
        function (el: _Element): ModifyDNRequest {
          let entry!: LDAPDN;
          let newrdn!: RelativeLDAPDN;
          let deleteoldrdn!: BOOLEAN;
          let newSuperior: OPTIONAL<LDAPDN>;
          let _unrecognizedExtensionsList: _Element[] = [];
          const callbacks: $.DecodingMap = {
            entry: (_el: _Element): void => {
              entry = _decode_LDAPDN(_el);
            },
            newrdn: (_el: _Element): void => {
              newrdn = _decode_RelativeLDAPDN(_el);
            },
            deleteoldrdn: (_el: _Element): void => {
              deleteoldrdn = $._decodeBoolean(_el);
            },
            newSuperior: (_el: _Element): void => {
              newSuperior = $._decode_implicit<LDAPDN>(() => _decode_LDAPDN)(
                _el
              );
            },
          };
          $._parse_sequence(
            el,
            callbacks,
            _root_component_type_list_1_spec_for_ModifyDNRequest,
            _extension_additions_list_spec_for_ModifyDNRequest,
            _root_component_type_list_2_spec_for_ModifyDNRequest,
            (ext: _Element): void => {
              _unrecognizedExtensionsList.push(ext);
            }
          );
          return new ModifyDNRequest (
            entry,
            newrdn,
            deleteoldrdn,
            newSuperior,
            _unrecognizedExtensionsList
          );
        }
    );
  }
  return _cached_decoder_for_ModifyDNRequest(el);
}


let _cached_encoder_for_ModifyDNRequest: $.ASN1Encoder<ModifyDNRequest> | null = null;


/**
 * @summary Encodes a(n) ModifyDNRequest into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The ModifyDNRequest, encoded as an ASN.1 Element.
 */
export function _encode_ModifyDNRequest(
  value: ModifyDNRequest,
  elGetter: $.ASN1Encoder<ModifyDNRequest>
): _Element {
  if (!_cached_encoder_for_ModifyDNRequest) {
    _cached_encoder_for_ModifyDNRequest = $._encode_implicit(
      _TagClass.application,
      12,
      () =>
        function (
          value: ModifyDNRequest        ): _Element {
          const unrecognizedExtensions = value._unrecognizedExtensionsList;
          const components: _Element[] = new Array<_Element>(
              4 + (unrecognizedExtensions?.length ?? 0)
          );
          let componentIndex: number = 0;
          /* REQUIRED   */ components[componentIndex++] = _encode_LDAPDN(value.entry, $.BER);
          /* REQUIRED   */ components[componentIndex++] = _encode_RelativeLDAPDN(value.newrdn, $.BER);
          /* REQUIRED   */ components[componentIndex++] = $._encodeBoolean(value.deleteoldrdn, $.BER);
          /* IF_ABSENT  */ if (value.newSuperior !== undefined) {
              components[componentIndex++] = $._encode_implicit(
                _TagClass.context,
                0,
                () => _encode_LDAPDN,
                $.BER
              )(value.newSuperior, $.BER);
          }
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
  return _cached_encoder_for_ModifyDNRequest(value, elGetter);
}


/* eslint-enable */
