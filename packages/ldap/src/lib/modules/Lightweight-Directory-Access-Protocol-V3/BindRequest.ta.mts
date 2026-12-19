/* eslint-disable */
import {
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
import {
  type LDAPDN,
  _decode_LDAPDN,
  _encode_LDAPDN,
} from '../Lightweight-Directory-Access-Protocol-V3/LDAPDN.ta.mjs';
import {
  type AuthenticationChoice,
  _decode_AuthenticationChoice,
  _encode_AuthenticationChoice,
} from '../Lightweight-Directory-Access-Protocol-V3/AuthenticationChoice.ta.mjs';

/**
 * @summary BindRequest
 * @description
 *
 * Authenticate (not "connect"). Completes or abandons all uncompleted
 * ops first. After sending, the client MUST NOT send further PDUs until
 * BindResponse. No version negotiation: client sets `version`;
 * unsupported → `protocolError`. Empty `name` is anonymous or SASL.
 * Alias deref is NOT performed when locating `name`.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * BindRequest ::= [APPLICATION 0]  SEQUENCE {
 *   version         INTEGER(1..127),
 *   name            LDAPDN,
 *   authentication  AuthenticationChoice
 * }
 * ```
 *
 */
export class BindRequest {
  /**
   * @summary `version`.
   * @description
   *
   * LDAP message-layer version; this spec is 3. Range 1..127.
   * Unsupported version → BindResponse `protocolError`.
   *
   * @public
   * @readonly
   */
  public readonly version: INTEGER & number;
  /**
   * @summary `name`.
   * @description
   *
   * DN to bind as, or empty for anonymous (RFC 4513 §5.1) or SASL.
   * Server SHALL NOT alias-dereference when locating this object.
   *
   * @public
   * @readonly
   */
  public readonly name: LDAPDN;
  /**
   * @summary `authentication`.
   * @description
   *
   * Extensible CHOICE. Unsupported choice → `authMethodNotSupported`.
   *
   * @public
   * @readonly
   */
  public readonly authentication: AuthenticationChoice;
  /**
   * @summary Extensions that are not recognized.
   * @public
   * @readonly
   */
  public readonly _unrecognizedExtensionsList: _Element[];

  constructor(
    version: INTEGER & number,
    name: LDAPDN,
    authentication: AuthenticationChoice,
    _unrecognizedExtensionsList: _Element[] = []
  ) {
    this.version = version;
    this.name = name;
    this.authentication = authentication;
    this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
  }

  /**
   * @summary Restructures an object into a BindRequest
   * @description
   *
   * This takes an `object` and converts it to a `BindRequest`.
   *
   * @public
   * @static
   * @method
   * @param {Object} _o An object having all of the keys and values of a `BindRequest`.
   * @returns {BindRequest}
   */
  public static _from_object(
    _o: { [_K in keyof BindRequest]: BindRequest[_K] }
  ): BindRequest {
    return new BindRequest(
      _o.version,
      _o.name,
      _o.authentication,
      _o._unrecognizedExtensionsList
    );
  }
}


/**
 * @summary The Leading Root Component Types of BindRequest
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_BindRequest: $.ComponentSpec[] = [
  new $.ComponentSpec(
    'version',
    false,
    $.hasTag(_TagClass.universal, 2)
  ),
  new $.ComponentSpec(
    'name',
    false,
    $.hasTag(_TagClass.universal, 4)
  ),
  new $.ComponentSpec(
    'authentication',
    false,
    $.hasAnyTag
  ),
];


/**
 * @summary The Trailing Root Component Types of BindRequest
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_BindRequest: $.ComponentSpec[] = [];


/**
 * @summary The Extension Addition Component Types of BindRequest
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_BindRequest: $.ComponentSpec[] = [];


let _cached_decoder_for_BindRequest: $.ASN1Decoder<BindRequest> | null = null;


/**
 * @summary Decodes an ASN.1 element into a(n) BindRequest
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {BindRequest} The decoded data structure.
 */
export function _decode_BindRequest(el: _Element): BindRequest {
  if (!_cached_decoder_for_BindRequest) {
    _cached_decoder_for_BindRequest = $._decode_implicit<BindRequest>(
      () =>
        function (el: _Element): BindRequest {
          const sequence: _Element[] = el.sequence;
          if (sequence.length < 3) {
            throw new _ConstructionError(
              'BindRequest contained only ' +
                sequence.length.toString() +
                ' elements.'
            );
          }
          requireElement(sequence[0], _TagClass.universal, _UniversalType.integer, _Construction.primitive, 'BindRequest.version');
          requireElement(sequence[1], _TagClass.universal, _UniversalType.octetString, _Construction.primitive, 'BindRequest.name');
          if (sequence[2].tagClass === _TagClass.context && sequence[2].tagNumber === 0) {
            requireElement(sequence[2], _TagClass.context, 0, _Construction.primitive, 'BindRequest.simple');
          } else if (sequence[2].tagClass === _TagClass.context && sequence[2].tagNumber === 3) {
            requireElement(sequence[2], _TagClass.context, 3, _Construction.constructed, 'BindRequest.sasl');
          }
          sequence[0].name = 'version';
          sequence[1].name = 'name';
          sequence[2].name = 'authentication';
          let name!: LDAPDN;
          let authentication!: AuthenticationChoice;
          const version = $._decodeInteger(sequence[0]);
          if (version < 1 || version > 127) {
            throw new ASN1OverflowError('BindRequest.version violates INTEGER (1..127).', sequence[0]);
          }
          name = _decode_LDAPDN(sequence[1]);
          authentication = _decode_AuthenticationChoice(sequence[2]);
          return new BindRequest(
            Number(version),
            name,
            authentication,
            sequence.slice(3)
          );
        }
    );
  }
  return _cached_decoder_for_BindRequest(el);
}


let _cached_encoder_for_BindRequest: $.ASN1Encoder<BindRequest> | null = null;


/**
 * @summary Encodes a(n) BindRequest into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The BindRequest, encoded as an ASN.1 Element.
 */
export function _encode_BindRequest(
  value: BindRequest,
  elGetter: $.ASN1Encoder<BindRequest>
): _Element {
  if (!_cached_encoder_for_BindRequest) {
    _cached_encoder_for_BindRequest = $._encode_implicit(
      _TagClass.application,
      0,
      () =>
        function (
          value: BindRequest        ): _Element {
          const unrecognizedExtensions = value._unrecognizedExtensionsList;
          const components: _Element[] = new Array<_Element>(
              3 + (unrecognizedExtensions?.length ?? 0)
          );
          let componentIndex: number = 0;
          /* REQUIRED   */ components[componentIndex++] = $._encodeInteger(value.version, $.BER);
          /* REQUIRED   */ components[componentIndex++] = _encode_LDAPDN(value.name, $.BER);
          /* REQUIRED   */ components[componentIndex++] = _encode_AuthenticationChoice(
            value.authentication,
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
  return _cached_encoder_for_BindRequest(value, elGetter);
}


/* eslint-enable */
