/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { in_Chained } from "../IN-CS3-SDF-SDF-Operations/in-Chained.oa.mjs";


import { in_ModifyEntry } from "../IN-CS3-SCF-SDF-Additional-Definitions/in-ModifyEntry.oa.mjs";

/**
 * @summary in_ChainedModifyEntry
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * in-ChainedModifyEntry OPERATION ::= in-Chained{in-ModifyEntry}
 * ```
 * 
 * @constant
 * @type {OPERATION}
 * @implements {OPERATION}
 */
export
const in_ChainedModifyEntry: OPERATION = in_Chained(in_ModifyEntry);

/* eslint-enable */
