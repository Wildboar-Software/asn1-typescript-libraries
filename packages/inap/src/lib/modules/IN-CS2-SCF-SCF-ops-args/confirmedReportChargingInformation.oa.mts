/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { makeConfirm } from "../IN-CS2-SCF-SCF-ops-args/makeConfirm.oa.mjs";


import { reportChargingInformation } from "../IN-CS2-SCF-SCF-ops-args/reportChargingInformation.oa.mjs";
import { opcode_confirmedReportChargingInformation } from "../IN-CS2-operationcodes/opcode-confirmedReportChargingInformation.va.mjs";

/**
 * @summary confirmedReportChargingInformation
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * confirmedReportChargingInformation OPERATION ::= makeConfirm{reportChargingInformation,
 *              opcode-confirmedReportChargingInformation}
 * ```
 * 
 * @constant
 * @type {OPERATION}
 * @implements {OPERATION}
 */
export
const confirmedReportChargingInformation: OPERATION = makeConfirm(reportChargingInformation, opcode_confirmedReportChargingInformation);

/* eslint-enable */
