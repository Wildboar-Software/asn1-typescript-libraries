/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { makeConfirm } from "../IN-CS2-SCF-SCF-ops-args/makeConfirm.oa.mjs";


import { notificationProvided } from "../IN-CS2-SCF-SCF-ops-args/notificationProvided.oa.mjs";
import { opcode_confirmedNotificationProvided } from "../IN-CS2-operationcodes/opcode-confirmedNotificationProvided.va.mjs";

/**
 * @summary confirmedNotificationProvided
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * confirmedNotificationProvided OPERATION ::= makeConfirm{notificationProvided,
 *              opcode-confirmedNotificationProvided}
 * ```
 * 
 * @constant
 * @type {OPERATION}
 * @implements {OPERATION}
 */
export
const confirmedNotificationProvided: OPERATION = makeConfirm(notificationProvided, opcode_confirmedNotificationProvided);

/* eslint-enable */
