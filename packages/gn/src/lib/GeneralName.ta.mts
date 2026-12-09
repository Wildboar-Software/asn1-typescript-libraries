/* eslint-disable */
import {
    ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    External,
    type IA5String,
    type INSTANCE_OF,
    type OBJECT_IDENTIFIER,
    type OCTET_STRING,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type EDIPartyName,
    _decode_EDIPartyName,
    _encode_EDIPartyName,
} from "./EDIPartyName.ta.mjs";
import { type Name, _decode_Name, _encode_Name } from "@wildboar/dn";
import {
    type ORAddress,
    _decode_ORAddress,
    _encode_ORAddress,
} from "@wildboar/or-address";
import { decodeIA5String, requireIA5String } from "./ia5.mjs";
import { validateOtherNameElement } from "./otherNameValidation.mjs";

const encodeIA5String: $.ASN1Encoder<IA5String> = (value, elGetter) =>
    $._encodeIA5String(requireIA5String(value, "GeneralName"), elGetter);

/**
 * @summary GeneralName
 * @description
 *
 * One name form used in `subjectAltName`, `issuerAltName`, holders, issuers,
 * and similar extensions. A name of a given form together with the issuing CA
 * shall uniquely identify an entity. Unrecognized alternatives may be ignored
 * unless the containing extension is critical, in which case at least one
 * recognized form must be processed.
 *
 * Encoding and comparison gotchas:
 * - `rfc822Name`: Internet mailbox per RFC 822, as `IA5String`.
 * - `dNSName`: FQDN in LDH labels, or A-labels (`xn--` + Punycode). Not
 *   U-labels. A-labels are at most 59 octets after `xn--`.
 * - `x400Address`: X.411 OR-address, not a directory name.
 * - `directoryName`: an X.500 {@link Name}. Encoded EXPLICIT `[4]` because
 *   `Name` is a CHOICE (the other alternatives are IMPLICIT).
 * - `iPAddress`: raw address octets, not a dotted string: 4 octets for IPv4
 *   (RFC 791) or 16 octets for IPv6 (RFC 2460).
 * - `uniformResourceIdentifier`: URI per RFC 1630, as `IA5String`.
 * - `otherName`: `INSTANCE OF OTHER-NAME` (`TYPE-IDENTIFIER`). Although its
 *   TypeScript representation is `External`, it must contain a direct OID and
 *   one ASN.1 element, without indirect reference or descriptor fields.
 * - `ediPartyName`: see {@link EDIPartyName}.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * GeneralName  ::=  CHOICE {
 *   otherName                  [0]  INSTANCE OF OTHER-NAME,
 *   rfc822Name                 [1]  IA5String,
 *   dNSName                    [2]  IA5String,
 *   x400Address                [3]  ORAddress,
 *   directoryName              [4]  Name,
 *   ediPartyName               [5]  EDIPartyName,
 *   uniformResourceIdentifier  [6]  IA5String,
 *   iPAddress                  [7]  OCTET STRING,
 *   registeredID               [8]  OBJECT IDENTIFIER,
 *   ... }
 * ```
 */
export type GeneralName =
    | { otherName: INSTANCE_OF } /* CHOICE_ALT_ROOT */
    | { rfc822Name: IA5String } /* CHOICE_ALT_ROOT */
    | { dNSName: IA5String } /* CHOICE_ALT_ROOT */
    | { x400Address: ORAddress } /* CHOICE_ALT_ROOT */
    | { directoryName: Name } /* CHOICE_ALT_ROOT */
    | { ediPartyName: EDIPartyName } /* CHOICE_ALT_ROOT */
    | { uniformResourceIdentifier: IA5String } /* CHOICE_ALT_ROOT */
    | { iPAddress: OCTET_STRING } /* CHOICE_ALT_ROOT */
    | { registeredID: OBJECT_IDENTIFIER } /* CHOICE_ALT_ROOT */
    | _Element /* CHOICE_ALT_UNRECOGNIZED_EXT */;

let _cached_decoder_for_GeneralName: $.ASN1Decoder<GeneralName> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) GeneralName
 * @description
 *
 * `otherName` components are decoded with the input element's codec, so
 * constructed BER and CER open values retain their decoding semantics.
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {GeneralName} The decoded data structure.
 * @throws {ASN1CharactersError} If an IA5 alternative contains a non-IA5 octet.
 * @throws {ASN1ConstructionError} If an `otherName` has an invalid structure.
 */
export function _decode_GeneralName(el: _Element): GeneralName {
    if (!_cached_decoder_for_GeneralName) {
        _cached_decoder_for_GeneralName =
            $._decode_extensible_choice<GeneralName>({
                "CONTEXT 0": [
                    "otherName",
                    $._decode_implicit<INSTANCE_OF>(() => (element) => {
                        const [typeId, value] = validateOtherNameElement(element);
                        return new External(typeId, undefined, undefined, value);
                    }),
                ],
                "CONTEXT 1": [
                    "rfc822Name",
                    $._decode_implicit<IA5String>(() => decodeIA5String),
                ],
                "CONTEXT 2": [
                    "dNSName",
                    $._decode_implicit<IA5String>(() => decodeIA5String),
                ],
                "CONTEXT 3": [
                    "x400Address",
                    $._decode_implicit<ORAddress>(() => _decode_ORAddress),
                ],
                "CONTEXT 4": [
                    "directoryName",
                    $._decode_explicit<Name>(() => _decode_Name),
                ],
                "CONTEXT 5": [
                    "ediPartyName",
                    $._decode_implicit<EDIPartyName>(
                        () => _decode_EDIPartyName
                    ),
                ],
                "CONTEXT 6": [
                    "uniformResourceIdentifier",
                    $._decode_implicit<IA5String>(() => decodeIA5String),
                ],
                "CONTEXT 7": [
                    "iPAddress",
                    $._decode_implicit<OCTET_STRING>(
                        () => $._decodeOctetString
                    ),
                ],
                "CONTEXT 8": [
                    "registeredID",
                    $._decode_implicit<OBJECT_IDENTIFIER>(
                        () => $._decodeObjectIdentifier
                    ),
                ],
            });
    }
    return _cached_decoder_for_GeneralName(el);
}

/**
 * @summary Encodes a(n) GeneralName into an ASN.1 Element.
 * @description
 *
 * The requested element factory is used for the selected alternative and its
 * wrappers. Open values and unrecognized extensions are passed through and
 * must already conform to the requested encoding rules. The dependency's
 * EXTERNAL encoder currently encodes otherName components as DER, including
 * when CER is requested.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The GeneralName, encoded as an ASN.1 Element.
 * @throws {SyntaxError} If an IA5 alternative contains a non-IA5 character.
 * @throws {ASN1CharactersError} If a raw element with an IA5 tag contains a non-IA5 octet.
 * @throws {ASN1ConstructionError} If an `otherName` has an invalid structure.
 */
export function _encode_GeneralName(value: GeneralName, elGetter: $.ASN1Encoder<GeneralName>): _Element {
    return $._encode_choice<GeneralName>(
        {
            otherName: $._encode_implicit(
                _TagClass.context,
                0,
                () => $._encodeInstanceOf,
                elGetter,
            ),
            rfc822Name: $._encode_implicit(
                _TagClass.context,
                1,
                () => encodeIA5String,
                elGetter,
            ),
            dNSName: $._encode_implicit(
                _TagClass.context,
                2,
                () => encodeIA5String,
                elGetter,
            ),
            x400Address: $._encode_implicit(
                _TagClass.context,
                3,
                () => _encode_ORAddress,
                elGetter,
            ),
            directoryName: $._encode_explicit(
                _TagClass.context,
                4,
                () => _encode_Name,
                elGetter,
            ),
            ediPartyName: $._encode_implicit(
                _TagClass.context,
                5,
                () => _encode_EDIPartyName,
                elGetter,
            ),
            uniformResourceIdentifier: $._encode_implicit(
                _TagClass.context,
                6,
                () => encodeIA5String,
                elGetter,
            ),
            iPAddress: $._encode_implicit(
                _TagClass.context,
                7,
                () => $._encodeOctetString,
                elGetter,
            ),
            registeredID: $._encode_implicit(
                _TagClass.context,
                8,
                () => $._encodeObjectIdentifier,
                elGetter,
            ),
        },
        elGetter,
    )(value, elGetter);
}


/* eslint-enable */
