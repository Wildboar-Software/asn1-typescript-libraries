/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { scfChained } from "../IN-SCF-SCF-ops-args/scfChained.oa.mjs";


import { notificationProvided } from "../IN-SCF-SCF-ops-args/notificationProvided.oa.mjs";

/**
 * @summary chainedNotificationProvided
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * chainedNotificationProvided OPERATION ::= scfChained{notificationProvided}
 * ```
 * 
 * @constant
 * @type {OPERATION}
 * @implements {OPERATION}
 */
export
const chainedNotificationProvided: OPERATION = scfChained(notificationProvided);

/* eslint-enable */
