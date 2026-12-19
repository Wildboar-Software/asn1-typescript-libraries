/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { in_Chained } from "../IN-CS3-SDF-SDF-Operations/in-Chained.oa.mjs";


import { in_RemoveEntry } from "../IN-CS3-SCF-SDF-Additional-Definitions/in-RemoveEntry.oa.mjs";

/**
 * @summary in_ChainedRemoveEntry
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * in-ChainedRemoveEntry OPERATION ::= in-Chained{in-RemoveEntry}
 * ```
 * 
 * @constant
 * @type {OPERATION}
 * @implements {OPERATION}
 */
export
const in_ChainedRemoveEntry: OPERATION = in_Chained(in_RemoveEntry);

/* eslint-enable */
