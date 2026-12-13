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
import { maxInt } from './maxInt.va.mjs';

/**
 * @summary MessageID
 * @description
 *
 * INTEGER 0..`maxInt` (2^31−1). 0 is reserved for unsolicited
 * notifications; request IDs MUST be non-zero and unique among
 * in-progress operations. Typical clients increment a counter.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * MessageID  ::=  INTEGER(0..maxInt)
 * ```
 */
export type MessageID = INTEGER & number;

/**
 * @summary Decodes an ASN.1 element into a(n) MessageID
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {MessageID} The decoded data structure.
 * @throws {ASN1OverflowError} If the value is outside 0..maxInt.
 */
export const _decode_MessageID: $.ASN1Decoder<MessageID> = (el) => {
  const value = $._decodeInteger(el);
  if (value < 0 || value > maxInt) {
    throw new ASN1OverflowError('MessageID violates INTEGER (0..maxInt)', el);
  }
  return Number(value);
};

/**
 * @summary Encodes a(n) MessageID into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns The MessageID, encoded as an ASN.1 Element.
 */
export const _encode_MessageID: $.ASN1Encoder<MessageID> = (value, elGetter) =>
  $._encodeInteger(value, () => elGetter(value, elGetter));

/* eslint-enable */
