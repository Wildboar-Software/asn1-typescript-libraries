/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { in_Chained } from "../IN-CS3-SDF-SDF-Operations/in-Chained.oa.mjs";


import { in_Search } from "../IN-CS3-SCF-SDF-Additional-Definitions/in-Search.oa.mjs";

/**
 * @summary in_ChainedSearch
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * in-ChainedSearch OPERATION ::= in-Chained{in-Search}
 * ```
 * 
 * @constant
 * @type {OPERATION}
 * @implements {OPERATION}
 */
export
const in_ChainedSearch: OPERATION = in_Chained(in_Search);

/* eslint-enable */
