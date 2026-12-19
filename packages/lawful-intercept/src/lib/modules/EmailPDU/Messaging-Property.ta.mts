/* eslint-disable */
import {
    type GeneralizedTime,
    type OCTET_STRING,
    type UTF8String,
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    ASN1SizeError
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import { type Messaging_Property_Priority, _decode_Messaging_Property_Priority, _encode_Messaging_Property_Priority } from "../EmailPDU/Messaging-Property-Priority.ta.mjs";
import { type Messaging_Property_Greeting_Type, _decode_Messaging_Property_Greeting_Type, _encode_Messaging_Property_Greeting_Type } from "../EmailPDU/Messaging-Property-Greeting-Type.ta.mjs";
import { type Messaging_Property_Notification_Type, _decode_Messaging_Property_Notification_Type, _encode_Messaging_Property_Notification_Type } from "../EmailPDU/Messaging-Property-Notification-Type.ta.mjs";
import { type Messaging_Property_Message_Status, _decode_Messaging_Property_Message_Status, _encode_Messaging_Property_Message_Status } from "../EmailPDU/Messaging-Property-Message-Status.ta.mjs";
import { type Messaging_Property_Requested_Reports, _decode_Messaging_Property_Requested_Reports, _encode_Messaging_Property_Requested_Reports } from "../EmailPDU/Messaging-Property-Requested-Reports.ta.mjs";


/**
 * @summary Messaging_Property
 * @description
 *
 * One extra attribute of a unified-messaging event. A `MessagingIRI` carries a
 * sequence of these.
 *
 * The `voice-to-text` notification type is in table 5 and shall trigger
 * captured content. The other properties are descriptive and are not themselves
 * table 5 events.
 *
 * ETSI TS 102 232-2 V3.16.1 (2023-03), clause 8.7.
 * https://www.etsi.org/deliver/etsi_ts/102200_102299/10223202/03.16.01_60/ts_10223202v031601p.pdf
 *
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * Messaging-Property  ::=  CHOICE
 * {
 *     pincode             [0] OCTET STRING (SIZE (1..32)),
 *     ...,
 *     priority            [1] Messaging-Property-Priority,
 *     greeting-type       [2] Messaging-Property-Greeting-Type,
 *     notification-type   [3] Messaging-Property-Notification-Type,
 *     language            [4] OCTET STRING,
 *         -- Language according to RFC 4646 [24]
 *     message-identifier  [5] OCTET STRING,
 *     subject             [6] UTF8String,
 *     user-agent          [7] UTF8String,
 *     password            [8] OCTET STRING,
 *     message-status      [9] Messaging-Property-Message-Status,
 *     requested-reports   [10] Messaging-Property-Requested-Reports,
 *     expires             [11] GeneralizedTime,
 *     message-date        [12] GeneralizedTime
 * }
 * ```
 */
export
type Messaging_Property =
    /**
     * PIN used on an event where a PIN applies. 1 to 32 octets. Clause 8.3 uses
     * a PIN for box lock, PIN change, and PIN security.
     *
     * ETSI TS 102 232-2 V3.16.1 (2023-03), clause 8.7.
     */
    { pincode: OCTET_STRING } /* CHOICE_ALT_ROOT */
    /**
     * Priority of a message. Named values are low, medium, high, and private.
     * Messaging systems often use other priorities; these are the common ones
     * this specification encodes.
     *
     * ETSI TS 102 232-2 V3.16.1 (2023-03), clause 8.7.
     */
    | { priority: Messaging_Property_Priority } /* CHOICE_ALT_EXT */
    /**
     * Which greeting the box event concerns: general, name, personal, absence,
     * or number.
     *
     * ETSI TS 102 232-2 V3.16.1 (2023-03), clause 8.7.
     */
    | { greeting_type: Messaging_Property_Greeting_Type } /* CHOICE_ALT_EXT */
    /**
     * Why a notification was sent: empty call, lost call, message-to-email,
     * reports, message-waiting, voice-to-text, or a new-message alert.
     * `voice-to-text` shall trigger captured content (table 5).
     *
     * ETSI TS 102 232-2 V3.16.1 (2023-03), clauses 8.1 and 8.7.
     */
    | { notification_type: Messaging_Property_Notification_Type } /* CHOICE_ALT_EXT */
    /**
     * Language preference in the messaging system, as an IETF RFC 4646 language
     * tag.
     *
     * ETSI TS 102 232-2 V3.16.1 (2023-03), clause 8.7 and annex D.
     */
    | { language: OCTET_STRING } /* CHOICE_ALT_EXT */
    /**
     * Identifier of a message inside the messaging system.
     *
     * ETSI TS 102 232-2 V3.16.1 (2023-03), clause 8.7.
     */
    | { message_identifier: OCTET_STRING } /* CHOICE_ALT_EXT */
    /**
     * Subject of a message.
     *
     * ETSI TS 102 232-2 V3.16.1 (2023-03), clause 8.7.
     */
    | { subject: UTF8String } /* CHOICE_ALT_EXT */
    /**
     * Application that triggered the event, for example a browser. This is the
     * product string. The `Messaging_Trigger` value `user-agent` only says that
     * some application acted for the user.
     *
     * ETSI TS 102 232-2 V3.16.1 (2023-03), clause 8.7.
     */
    | { user_agent: UTF8String } /* CHOICE_ALT_EXT */
    /**
     * Password used on an event where a password applies.
     *
     * ETSI TS 102 232-2 V3.16.1 (2023-03), clause 8.7.
     */
    | { password: OCTET_STRING } /* CHOICE_ALT_EXT */
    /**
     * Disposition of a message: expired, retrieved, rejected, read, and the
     * other values of `Messaging_Property_Message_Status`.
     *
     * ETSI TS 102 232-2 V3.16.1 (2023-03), clause 8.7.
     */
    | { message_status: Messaging_Property_Message_Status } /* CHOICE_ALT_EXT */
    /**
     * Which reports the originating party requested: delivery, read, both, or
     * none.
     *
     * ETSI TS 102 232-2 V3.16.1 (2023-03), clause 8.7.
     */
    | { requested_reports: Messaging_Property_Requested_Reports } /* CHOICE_ALT_EXT */
    /**
     * Expiry time related to the event. The example is an undeliverable message
     * that the system may delete once this time has passed.
     *
     * ETSI TS 102 232-2 V3.16.1 (2023-03), clause 8.7.
     */
    | { expires: GeneralizedTime } /* CHOICE_ALT_EXT */
    /**
     * Date of the message.
     *
     * ETSI TS 102 232-2 V3.16.1 (2023-03), clause 8.7.
     */
    | { message_date: GeneralizedTime } /* CHOICE_ALT_EXT */
    | _Element /* CHOICE_ALT_UNRECOGNIZED_EXT */;

let _cached_decoder_for_Messaging_Property: $.ASN1Decoder<Messaging_Property> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) Messaging_Property
 * @function
 * @param el The element being decoded.
 * @returns The decoded data structure.
 */
export
function _decode_Messaging_Property (el: _Element): Messaging_Property {
    if (!_cached_decoder_for_Messaging_Property) { _cached_decoder_for_Messaging_Property = $._decode_extensible_choice<Messaging_Property>({
    "CONTEXT 0": [ "pincode", $._decode_implicit<OCTET_STRING>(() => $._decodeOctetString) ],
    "CONTEXT 1": [ "priority", $._decode_implicit<Messaging_Property_Priority>(() => _decode_Messaging_Property_Priority) ],
    "CONTEXT 2": [ "greeting_type", $._decode_implicit<Messaging_Property_Greeting_Type>(() => _decode_Messaging_Property_Greeting_Type) ],
    "CONTEXT 3": [ "notification_type", $._decode_implicit<Messaging_Property_Notification_Type>(() => _decode_Messaging_Property_Notification_Type) ],
    "CONTEXT 4": [ "language", $._decode_implicit<OCTET_STRING>(() => $._decodeOctetString) ],
    "CONTEXT 5": [ "message_identifier", $._decode_implicit<OCTET_STRING>(() => $._decodeOctetString) ],
    "CONTEXT 6": [ "subject", $._decode_implicit<UTF8String>(() => $._decodeUTF8String) ],
    "CONTEXT 7": [ "user_agent", $._decode_implicit<UTF8String>(() => $._decodeUTF8String) ],
    "CONTEXT 8": [ "password", $._decode_implicit<OCTET_STRING>(() => $._decodeOctetString) ],
    "CONTEXT 9": [ "message_status", $._decode_implicit<Messaging_Property_Message_Status>(() => _decode_Messaging_Property_Message_Status) ],
    "CONTEXT 10": [ "requested_reports", $._decode_implicit<Messaging_Property_Requested_Reports>(() => _decode_Messaging_Property_Requested_Reports) ],
    "CONTEXT 11": [ "expires", $._decode_implicit<GeneralizedTime>(() => $._decodeGeneralizedTime) ],
    "CONTEXT 12": [ "message_date", $._decode_implicit<GeneralizedTime>(() => $._decodeGeneralizedTime) ]
}); }
    const _value = _cached_decoder_for_Messaging_Property(el);
    if ("pincode" in _value && _value.pincode !== undefined) {
        const _alt = _value.pincode;
        if (_alt.length < 1 || _alt.length > 32) {
            throw new ASN1SizeError("Messaging_Property.pincode violates SIZE constraint");
        }
    }
    return _value;
}

let _cached_encoder_for_Messaging_Property: $.ASN1Encoder<Messaging_Property> | null = null;

/**
 * @summary Encodes a(n) Messaging_Property into an ASN.1 Element.
 * @function
 * @param value The value being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The Messaging_Property, encoded as an ASN.1 Element.
 */
export
function _encode_Messaging_Property (value: Messaging_Property, elGetter: $.ASN1Encoder<any>): _Element {
    if (!_cached_encoder_for_Messaging_Property) { _cached_encoder_for_Messaging_Property = $._encode_choice<Messaging_Property>({
    "pincode": $._encode_implicit(_TagClass.context, 0, () => $._encodeOctetString, $.BER),
    "priority": $._encode_implicit(_TagClass.context, 1, () => _encode_Messaging_Property_Priority, $.BER),
    "greeting_type": $._encode_implicit(_TagClass.context, 2, () => _encode_Messaging_Property_Greeting_Type, $.BER),
    "notification_type": $._encode_implicit(_TagClass.context, 3, () => _encode_Messaging_Property_Notification_Type, $.BER),
    "language": $._encode_implicit(_TagClass.context, 4, () => $._encodeOctetString, $.BER),
    "message_identifier": $._encode_implicit(_TagClass.context, 5, () => $._encodeOctetString, $.BER),
    "subject": $._encode_implicit(_TagClass.context, 6, () => $._encodeUTF8String, $.BER),
    "user_agent": $._encode_implicit(_TagClass.context, 7, () => $._encodeUTF8String, $.BER),
    "password": $._encode_implicit(_TagClass.context, 8, () => $._encodeOctetString, $.BER),
    "message_status": $._encode_implicit(_TagClass.context, 9, () => _encode_Messaging_Property_Message_Status, $.BER),
    "requested_reports": $._encode_implicit(_TagClass.context, 10, () => _encode_Messaging_Property_Requested_Reports, $.BER),
    "expires": $._encode_implicit(_TagClass.context, 11, () => $._encodeGeneralizedTime, $.BER),
    "message_date": $._encode_implicit(_TagClass.context, 12, () => $._encodeGeneralizedTime, $.BER),
}, $.BER); }
    return _cached_encoder_for_Messaging_Property(value, elGetter);
}


/* eslint-enable */
