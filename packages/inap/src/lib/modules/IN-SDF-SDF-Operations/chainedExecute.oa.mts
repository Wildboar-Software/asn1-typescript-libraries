/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { in_Chained } from "../IN-SDF-SDF-Operations/in-Chained.oa.mjs";


import { in_Execute } from "../IN-SCF-SDF-Additional-Definitions/in-Execute.oa.mjs";

/**
 * @summary chainedExecute
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * chainedExecute OPERATION ::= in-Chained{in-Execute}
 * ```
 * 
 * @constant
 * @type {OPERATION}
 * @implements {OPERATION}
 */
export
const chainedExecute: OPERATION = in_Chained(in_Execute);

/* eslint-enable */
