import { type ERROR } from "../Remote-Operations-Information-Objects/ERROR.oca.mjs";
/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { type ProvideUserInformationArg, _decode_ProvideUserInformationArg, _encode_ProvideUserInformationArg } from "../IN-SCF-SCF-ops-args/ProvideUserInformationArg.ta.mjs";
import { type ProvideUserInformationResultArg, _decode_ProvideUserInformationResultArg, _encode_ProvideUserInformationResultArg } from "../IN-SCF-SCF-ops-args/ProvideUserInformationResultArg.ta.mjs";
import { missingCustomerRecord } from "../IN-errortypes/missingCustomerRecord.oa.mjs";
import { missingParameter } from "../IN-errortypes/missingParameter.oa.mjs";
import { systemFailure } from "../IN-errortypes/systemFailure.oa.mjs";
import { scfTaskRefused } from "../IN-errortypes/scfTaskRefused.oa.mjs";
import { unexpectedComponentSequence } from "../IN-errortypes/unexpectedComponentSequence.oa.mjs";
import { unexpectedDataValue } from "../IN-errortypes/unexpectedDataValue.oa.mjs";
import { unexpectedParameter } from "../IN-errortypes/unexpectedParameter.oa.mjs";
import { improperCallerResponse } from "../IN-errortypes/improperCallerResponse.oa.mjs";
import { parameterOutOfRange } from "../IN-errortypes/parameterOutOfRange.oa.mjs";
import { securityError } from "../DirectoryAbstractService/securityError.oa.mjs";
import { opcode_provideUserInformation } from "../IN-operationcodes/opcode-provideUserInformation.va.mjs";


/**
 * @summary provideUserInformation
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * provideUserInformation OPERATION ::= {
 *   ARGUMENT  ProvideUserInformationArg
 *   RESULT    ProvideUserInformationResultArg
 *   ERRORS
 *     {missingCustomerRecord | missingParameter | systemFailure | scfTaskRefused
 *       | unexpectedComponentSequence | unexpectedDataValue | unexpectedParameter
 *       | improperCallerResponse | parameterOutOfRange | securityError}
 *   CODE      opcode-provideUserInformation
 * }
 * ```
 * 
 * @constant
 * @type {OPERATION<ProvideUserInformationArg, ProvideUserInformationResultArg>}
 * @implements {OPERATION<ProvideUserInformationArg, ProvideUserInformationResultArg>}
 */
export
const provideUserInformation: OPERATION<ProvideUserInformationArg, ProvideUserInformationResultArg> = {
    class: "OPERATION",
    decoderFor: {
        "&ArgumentType": _decode_ProvideUserInformationArg,
        "&ResultType": _decode_ProvideUserInformationResultArg,
    },
    encoderFor: {
        "&ArgumentType": _encode_ProvideUserInformationArg,
        "&ResultType": _encode_ProvideUserInformationResultArg,
    },
    "&Errors": [ missingCustomerRecord, missingParameter, systemFailure, scfTaskRefused, unexpectedComponentSequence, unexpectedDataValue, unexpectedParameter, improperCallerResponse, parameterOutOfRange, securityError, ] /* OBJECT_FIELD_SETTING */,
    "&operationCode": opcode_provideUserInformation /* OBJECT_FIELD_SETTING *//* UNIQUE_OBJECT_FIELD_SETTING */,
    "&ArgumentType": 0 as never /* OBJECT_FIELD_SETTING OBJECT_TYPE_FIELD_SETTING */,
    "&ResultType": 0 as never /* OBJECT_FIELD_SETTING OBJECT_TYPE_FIELD_SETTING */,
    "&InvokePriority": 0 as never /* OBJECT_FIELD_SETTING OBJECT_VALUE_SET_FIELD_SETTING */,
    "&ResultPriority": 0 as never /* OBJECT_FIELD_SETTING OBJECT_VALUE_SET_FIELD_SETTING */,
    "&returnResult": true /* OBJECT_FIELD_SETTING DEFAULT_OBJECT_FIELD_SETTING */,
    "&synchronous": false /* OBJECT_FIELD_SETTING DEFAULT_OBJECT_FIELD_SETTING */,
    "&alwaysReturns": true /* OBJECT_FIELD_SETTING DEFAULT_OBJECT_FIELD_SETTING */,
};

/* eslint-enable */
