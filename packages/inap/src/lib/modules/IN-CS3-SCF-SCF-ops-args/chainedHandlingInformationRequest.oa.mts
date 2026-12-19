/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { scfChained } from "../IN-CS3-SCF-SCF-ops-args/scfChained.oa.mjs";


import { handlingInformationRequest } from "../IN-CS3-SCF-SCF-ops-args/handlingInformationRequest.oa.mjs";

/**
 * @summary chainedHandlingInformationRequest
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * chainedHandlingInformationRequest OPERATION ::= scfChained{handlingInformationRequest}
 * ```
 * 
 * @constant
 * @type {OPERATION}
 * @implements {OPERATION}
 */
export
const chainedHandlingInformationRequest: OPERATION = scfChained(handlingInformationRequest);

/* eslint-enable */
