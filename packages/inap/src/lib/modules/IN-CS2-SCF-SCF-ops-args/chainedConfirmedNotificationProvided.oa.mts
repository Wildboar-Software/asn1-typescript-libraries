/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { scfChained } from "../IN-CS2-SCF-SCF-ops-args/scfChained.oa.mjs";


import { confirmedNotificationProvided } from "../IN-CS2-SCF-SCF-ops-args/confirmedNotificationProvided.oa.mjs";

/**
 * @summary chainedConfirmedNotificationProvided
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * chainedConfirmedNotificationProvided OPERATION ::= scfChained{confirmedNotificationProvided}
 * ```
 * 
 * @constant
 * @type {OPERATION}
 * @implements {OPERATION}
 */
export
const chainedConfirmedNotificationProvided: OPERATION = scfChained(confirmedNotificationProvided);

/* eslint-enable */
