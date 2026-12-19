/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { scfChained } from "../IN-CS2-SCF-SCF-ops-args/scfChained.oa.mjs";


import { networkCapability } from "../IN-CS2-SCF-SCF-ops-args/networkCapability.oa.mjs";

/**
 * @summary chainedNetworkCapability
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * chainedNetworkCapability OPERATION ::= scfChained{networkCapability}
 * ```
 * 
 * @constant
 * @type {OPERATION}
 * @implements {OPERATION}
 */
export
const chainedNetworkCapability: OPERATION = scfChained(networkCapability);

/* eslint-enable */
