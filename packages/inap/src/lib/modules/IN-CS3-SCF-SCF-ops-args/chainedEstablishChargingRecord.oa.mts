/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { scfChained } from "../IN-CS3-SCF-SCF-ops-args/scfChained.oa.mjs";


import { establishChargingRecord } from "../IN-CS3-SCF-SCF-ops-args/establishChargingRecord.oa.mjs";

/**
 * @summary chainedEstablishChargingRecord
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * chainedEstablishChargingRecord OPERATION ::= scfChained{establishChargingRecord}
 * ```
 * 
 * @constant
 * @type {OPERATION}
 * @implements {OPERATION}
 */
export
const chainedEstablishChargingRecord: OPERATION = scfChained(establishChargingRecord);

/* eslint-enable */
