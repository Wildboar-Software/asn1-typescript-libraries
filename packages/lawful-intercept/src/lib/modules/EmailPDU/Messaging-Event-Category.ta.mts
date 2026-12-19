/* eslint-disable */
import {
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import { type Messaging_Event, _decode_Messaging_Event, _encode_Messaging_Event } from "../EmailPDU/Messaging-Event.ta.mjs";
import { type Messaging_Box_Event, _decode_Messaging_Box_Event, _encode_Messaging_Box_Event } from "../EmailPDU/Messaging-Box-Event.ta.mjs";
import { type Messaging_Notification_Event, _decode_Messaging_Notification_Event, _encode_Messaging_Notification_Event } from "../EmailPDU/Messaging-Notification-Event.ta.mjs";
import { type Messaging_Call_Event, _decode_Messaging_Call_Event, _encode_Messaging_Call_Event } from "../EmailPDU/Messaging-Call-Event.ta.mjs";


/**
 * @summary Messaging_Event_Category
 * @description
 *
 * Which family of unified-messaging operation a `MessagingIRI` reports. The UM
 * system's own event is translated into one of these alternatives. The choice
 * is extensible.
 *
 * ETSI TS 102 232-2 V3.16.1 (2023-03), clause 8.0 to 8.5.
 * https://www.etsi.org/deliver/etsi_ts/102200_102299/10223202/03.16.01_60/ts_10223202v031601p.pdf
 *
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * Messaging-Event-Category  ::=  CHOICE
 * {
 *     message                     [0] Messaging-Event,
 *     message-box                 [1] Messaging-Box-Event,
 *     message-notification        [2] Messaging-Notification-Event,
 *     call                        [3] Messaging-Call-Event,
 *     ...
 * }
 * ```
 */
export
type Messaging_Event_Category =
    /**
     * A message was manipulated in the UM system: deposit, retrieve, delete,
     * save, slamdown, calendar, or contact. Clause 8.2.
     *
     * ETSI TS 102 232-2 V3.16.1 (2023-03), clause 8.2.
     */
    { message: Messaging_Event } /* CHOICE_ALT_ROOT */
    /**
     * An operation on the target's message box, including login, greeting, PIN,
     * and notification settings. Clause 8.3.
     *
     * ETSI TS 102 232-2 V3.16.1 (2023-03), clause 8.3.
     */
    | { message_box: Messaging_Box_Event } /* CHOICE_ALT_ROOT */
    /**
     * A notification was sent to the target. Clause 8.4.
     *
     * ETSI TS 102 232-2 V3.16.1 (2023-03), clause 8.4.
     */
    | { message_notification: Messaging_Notification_Event } /* CHOICE_ALT_ROOT */
    /**
     * A call event related to the messaging system. The only named event is
     * `callout`. Clause 8.5.
     *
     * ETSI TS 102 232-2 V3.16.1 (2023-03), clause 8.5.
     */
    | { call: Messaging_Call_Event } /* CHOICE_ALT_ROOT */
    | _Element /* CHOICE_ALT_UNRECOGNIZED_EXT */;

let _cached_decoder_for_Messaging_Event_Category: $.ASN1Decoder<Messaging_Event_Category> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) Messaging_Event_Category
 * @function
 * @param el The element being decoded.
 * @returns The decoded data structure.
 */
export
function _decode_Messaging_Event_Category (el: _Element): Messaging_Event_Category {
    if (!_cached_decoder_for_Messaging_Event_Category) { _cached_decoder_for_Messaging_Event_Category = $._decode_extensible_choice<Messaging_Event_Category>({
    "CONTEXT 0": [ "message", $._decode_implicit<Messaging_Event>(() => _decode_Messaging_Event) ],
    "CONTEXT 1": [ "message_box", $._decode_implicit<Messaging_Box_Event>(() => _decode_Messaging_Box_Event) ],
    "CONTEXT 2": [ "message_notification", $._decode_implicit<Messaging_Notification_Event>(() => _decode_Messaging_Notification_Event) ],
    "CONTEXT 3": [ "call", $._decode_implicit<Messaging_Call_Event>(() => _decode_Messaging_Call_Event) ]
}); }
    return _cached_decoder_for_Messaging_Event_Category(el);
}

let _cached_encoder_for_Messaging_Event_Category: $.ASN1Encoder<Messaging_Event_Category> | null = null;

/**
 * @summary Encodes a(n) Messaging_Event_Category into an ASN.1 Element.
 * @function
 * @param value The value being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The Messaging_Event_Category, encoded as an ASN.1 Element.
 */
export
function _encode_Messaging_Event_Category (value: Messaging_Event_Category, elGetter: $.ASN1Encoder<any>): _Element {
    if (!_cached_encoder_for_Messaging_Event_Category) { _cached_encoder_for_Messaging_Event_Category = $._encode_choice<Messaging_Event_Category>({
    "message": $._encode_implicit(_TagClass.context, 0, () => _encode_Messaging_Event, $.BER),
    "message_box": $._encode_implicit(_TagClass.context, 1, () => _encode_Messaging_Box_Event, $.BER),
    "message_notification": $._encode_implicit(_TagClass.context, 2, () => _encode_Messaging_Notification_Event, $.BER),
    "call": $._encode_implicit(_TagClass.context, 3, () => _encode_Messaging_Call_Event, $.BER),
}, $.BER); }
    return _cached_encoder_for_Messaging_Event_Category(value, elGetter);
}


/* eslint-enable */
