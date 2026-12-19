/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { in_Chained } from "../IN-CS3-SDF-SDF-Operations/in-Chained.oa.mjs";


import { in_AddEntry } from "../IN-CS3-SCF-SDF-Additional-Definitions/in-AddEntry.oa.mjs";

/**
 * @summary in_ChainedAddEntry
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * in-ChainedAddEntry OPERATION ::= in-Chained{in-AddEntry}
 * ```
 * 
 * @constant
 * @type {OPERATION}
 * @implements {OPERATION}
 */
export
const in_ChainedAddEntry: OPERATION = in_Chained(in_AddEntry);

/* eslint-enable */
