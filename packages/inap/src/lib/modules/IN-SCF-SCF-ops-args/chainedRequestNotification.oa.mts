/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { scfChained } from "../IN-SCF-SCF-ops-args/scfChained.oa.mjs";


import { requestNotification } from "../IN-SCF-SCF-ops-args/requestNotification.oa.mjs";

/**
 * @summary chainedRequestNotification
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * chainedRequestNotification OPERATION ::= scfChained{requestNotification}
 * ```
 * 
 * @constant
 * @type {OPERATION}
 * @implements {OPERATION}
 */
export
const chainedRequestNotification: OPERATION = scfChained(requestNotification);

/* eslint-enable */
