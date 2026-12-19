import { type ERROR } from "../Remote-Operations-Information-Objects/ERROR.oca.mjs";
/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { type HandlingInformationRequestArg, _decode_HandlingInformationRequestArg, _encode_HandlingInformationRequestArg } from "../IN-CS2-SCF-SCF-ops-args/HandlingInformationRequestArg.ta.mjs";
import { missingCustomerRecord } from "../IN-CS2-errortypes/missingCustomerRecord.oa.mjs";
import { missingParameter } from "../IN-CS2-errortypes/missingParameter.oa.mjs";
import { parameterOutOfRange } from "../IN-CS2-errortypes/parameterOutOfRange.oa.mjs";
import { systemFailure } from "../IN-CS2-errortypes/systemFailure.oa.mjs";
import { scfTaskRefused } from "../IN-CS2-SCF-SCF-ops-args/scfTaskRefused.oa.mjs";
import { unexpectedComponentSequence } from "../IN-CS2-errortypes/unexpectedComponentSequence.oa.mjs";
import { unexpectedDataValue } from "../IN-CS2-errortypes/unexpectedDataValue.oa.mjs";
import { unexpectedParameter } from "../IN-CS2-errortypes/unexpectedParameter.oa.mjs";
import { securityError } from "../DirectoryAbstractService/securityError.oa.mjs";
import { scfReferral } from "../IN-CS2-SCF-SCF-ops-args/scfReferral.oa.mjs";
import { handlingInformationResult } from "../IN-CS2-SCF-SCF-ops-args/handlingInformationResult.oa.mjs";
import { opcode_handlingInformationRequest } from "../IN-CS2-operationcodes/opcode-handlingInformationRequest.va.mjs";


/**
 * @summary handlingInformationRequest
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * handlingInformationRequest OPERATION ::= {
 *   ARGUMENT       HandlingInformationRequestArg
 *   RETURN RESULT  FALSE
 *   ERRORS
 *     {missingCustomerRecord | missingParameter | parameterOutOfRange |
 *       systemFailure | scfTaskRefused | unexpectedComponentSequence |
 *       unexpectedDataValue | unexpectedParameter | securityError | scfReferral}
 *   LINKED         {handlingInformationResult}
 *   CODE           opcode-handlingInformationRequest
 * }
 * ```
 * 
 * @constant
 * @type {OPERATION<HandlingInformationRequestArg>}
 * @implements {OPERATION<HandlingInformationRequestArg>}
 */
export
const handlingInformationRequest: OPERATION<HandlingInformationRequestArg> = {
    class: "OPERATION",
    decoderFor: {
        "&ArgumentType": _decode_HandlingInformationRequestArg,
        "&ResultType": undefined,
    },
    encoderFor: {
        "&ArgumentType": _encode_HandlingInformationRequestArg,
        "&ResultType": undefined,
    },
    "&returnResult": false /* OBJECT_FIELD_SETTING */,
    "&Errors": [ missingCustomerRecord, missingParameter, parameterOutOfRange, systemFailure, scfTaskRefused, unexpectedComponentSequence, unexpectedDataValue, unexpectedParameter, securityError, scfReferral, ] /* OBJECT_FIELD_SETTING */,
    "&Linked": [ handlingInformationResult, ] /* OBJECT_FIELD_SETTING */,
    "&operationCode": opcode_handlingInformationRequest /* OBJECT_FIELD_SETTING *//* UNIQUE_OBJECT_FIELD_SETTING */,
    "&ArgumentType": 0 as never /* OBJECT_FIELD_SETTING OBJECT_TYPE_FIELD_SETTING */,
    "&ResultType": 0 as never /* OBJECT_FIELD_SETTING OBJECT_TYPE_FIELD_SETTING */,
    "&InvokePriority": 0 as never /* OBJECT_FIELD_SETTING OBJECT_VALUE_SET_FIELD_SETTING */,
    "&ResultPriority": 0 as never /* OBJECT_FIELD_SETTING OBJECT_VALUE_SET_FIELD_SETTING */,
    "&synchronous": false /* OBJECT_FIELD_SETTING DEFAULT_OBJECT_FIELD_SETTING */,
    "&alwaysReturns": true /* OBJECT_FIELD_SETTING DEFAULT_OBJECT_FIELD_SETTING */,
};

/* eslint-enable */
