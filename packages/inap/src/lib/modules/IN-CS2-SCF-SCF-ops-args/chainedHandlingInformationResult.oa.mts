/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { scfChained } from "../IN-CS2-SCF-SCF-ops-args/scfChained.oa.mjs";


import { handlingInformationResult } from "../IN-CS2-SCF-SCF-ops-args/handlingInformationResult.oa.mjs";

/**
 * @summary chainedHandlingInformationResult
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * chainedHandlingInformationResult OPERATION ::= scfChained{handlingInformationResult}
 * ```
 * 
 * @constant
 * @type {OPERATION}
 * @implements {OPERATION}
 */
export
const chainedHandlingInformationResult: OPERATION = scfChained(handlingInformationResult);

/* eslint-enable */
