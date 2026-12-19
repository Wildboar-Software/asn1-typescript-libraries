/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { scfChained } from "../IN-CS2-SCF-SCF-ops-args/scfChained.oa.mjs";


import { confirmedReportChargingInformation } from "../IN-CS2-SCF-SCF-ops-args/confirmedReportChargingInformation.oa.mjs";

/**
 * @summary chainedConfirmedReportChargingInformation
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * chainedConfirmedReportChargingInformation OPERATION ::= scfChained{confirmedReportChargingInformation}
 * ```
 * 
 * @constant
 * @type {OPERATION}
 * @implements {OPERATION}
 */
export
const chainedConfirmedReportChargingInformation: OPERATION = scfChained(confirmedReportChargingInformation);

/* eslint-enable */
