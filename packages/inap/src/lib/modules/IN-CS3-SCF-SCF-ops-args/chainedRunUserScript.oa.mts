/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { scfChained } from "../IN-CS3-SCF-SCF-ops-args/scfChained.oa.mjs";


import { runUserScript } from "../IN-CS3-SCF-SCF-ops-args/runUserScript.oa.mjs";

/**
 * @summary chainedRunUserScript
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * chainedRunUserScript OPERATION ::= scfChained{runUserScript}
 * ```
 * 
 * @constant
 * @type {OPERATION}
 * @implements {OPERATION}
 */
export
const chainedRunUserScript: OPERATION = scfChained(runUserScript);

/* eslint-enable */
