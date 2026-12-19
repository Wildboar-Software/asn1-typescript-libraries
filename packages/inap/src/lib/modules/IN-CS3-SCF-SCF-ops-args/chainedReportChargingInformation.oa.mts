/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { scfChained } from "../IN-CS3-SCF-SCF-ops-args/scfChained.oa.mjs";


import { reportChargingInformation } from "../IN-CS3-SCF-SCF-ops-args/reportChargingInformation.oa.mjs";

/**
 * @summary chainedReportChargingInformation
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * chainedReportChargingInformation OPERATION ::= scfChained{reportChargingInformation}
 * ```
 * 
 * @constant
 * @type {OPERATION}
 * @implements {OPERATION}
 */
export
const chainedReportChargingInformation: OPERATION = scfChained(reportChargingInformation);

/* eslint-enable */
