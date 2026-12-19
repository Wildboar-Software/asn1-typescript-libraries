import { execute } from "../IN-CS3-SCF-SDF-Operations/execute.oa.mjs";
/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { chained } from "../DistributedOperations/chained.oa.mjs";


/**
 * @summary chainedExecute
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * chainedExecute OPERATION ::= chained{execute}
 * ```
 * 
 * @constant
 * @type {OPERATION}
 * @implements {OPERATION}
 */
export
const chainedExecute: OPERATION = chained(execute);

/* eslint-enable */
