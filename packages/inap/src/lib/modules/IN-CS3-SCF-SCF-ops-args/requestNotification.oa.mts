import { type ERROR } from "../Remote-Operations-Information-Objects/ERROR.oca.mjs";
/* eslint-disable */
import {
    type NULL
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { type RequestNotificationArg, _decode_RequestNotificationArg, _encode_RequestNotificationArg } from "../IN-CS3-SCF-SCF-ops-args/RequestNotificationArg.ta.mjs";
import { missingParameter } from "../IN-CS3-errortypes/missingParameter.oa.mjs";
import { systemFailure } from "../IN-CS3-errortypes/systemFailure.oa.mjs";
import { scfTaskRefused } from "../IN-CS3-errortypes/scfTaskRefused.oa.mjs";
import { unexpectedComponentSequence } from "../IN-CS3-errortypes/unexpectedComponentSequence.oa.mjs";
import { unexpectedDataValue } from "../IN-CS3-errortypes/unexpectedDataValue.oa.mjs";
import { unexpectedParameter } from "../IN-CS3-errortypes/unexpectedParameter.oa.mjs";
import { parameterOutOfRange } from "../IN-CS3-errortypes/parameterOutOfRange.oa.mjs";
import { missingCustomerRecord } from "../IN-CS3-errortypes/missingCustomerRecord.oa.mjs";
import { securityError } from "../DirectoryAbstractService/securityError.oa.mjs";
import { opcode_requestNotification } from "../IN-CS3-operationcodes/opcode-requestNotification.va.mjs";


/**
 * @summary requestNotification
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * requestNotification OPERATION ::= {
 *   ARGUMENT         RequestNotificationArg
 *   RESULT
 *     NULL --EDITOR: &ResultType has to be defined because it is used in scfChained
 *   RETURN RESULT    FALSE
 *   ERRORS
 *     {missingParameter | systemFailure | scfTaskRefused |
 *       unexpectedComponentSequence | unexpectedDataValue | unexpectedParameter |
 *       parameterOutOfRange | missingCustomerRecord | securityError}
 *   ALWAYS RESPONDS  FALSE
 *   CODE             opcode-requestNotification
 * }
 * ```
 * 
 * @constant
 * @type {OPERATION<RequestNotificationArg, NULL>}
 * @implements {OPERATION<RequestNotificationArg, NULL>}
 */
export
const requestNotification: OPERATION<RequestNotificationArg, NULL> = {
    class: "OPERATION",
    decoderFor: {
        "&ArgumentType": _decode_RequestNotificationArg,
        "&ResultType": $._decodeNull,
    },
    encoderFor: {
        "&ArgumentType": _encode_RequestNotificationArg,
        "&ResultType": $._encodeNull,
    },
    "&returnResult": false /* OBJECT_FIELD_SETTING */,
    "&Errors": [ missingParameter, systemFailure, scfTaskRefused, unexpectedComponentSequence, unexpectedDataValue, unexpectedParameter, parameterOutOfRange, missingCustomerRecord, securityError, ] /* OBJECT_FIELD_SETTING */,
    "&alwaysReturns": false /* OBJECT_FIELD_SETTING */,
    "&operationCode": opcode_requestNotification /* OBJECT_FIELD_SETTING *//* UNIQUE_OBJECT_FIELD_SETTING */,
    "&ArgumentType": 0 as never /* OBJECT_FIELD_SETTING OBJECT_TYPE_FIELD_SETTING */,
    "&ResultType": 0 as never /* OBJECT_FIELD_SETTING OBJECT_TYPE_FIELD_SETTING */,
    "&InvokePriority": 0 as never /* OBJECT_FIELD_SETTING OBJECT_VALUE_SET_FIELD_SETTING */,
    "&ResultPriority": 0 as never /* OBJECT_FIELD_SETTING OBJECT_VALUE_SET_FIELD_SETTING */,
    "&synchronous": false /* OBJECT_FIELD_SETTING DEFAULT_OBJECT_FIELD_SETTING */,
};

/* eslint-enable */
