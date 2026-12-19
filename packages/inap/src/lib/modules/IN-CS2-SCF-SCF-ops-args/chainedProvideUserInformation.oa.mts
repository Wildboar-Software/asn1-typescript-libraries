/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { scfChained } from "../IN-CS2-SCF-SCF-ops-args/scfChained.oa.mjs";


import { provideUserInformation } from "../IN-CS2-SCF-SCF-ops-args/provideUserInformation.oa.mjs";

/**
 * @summary chainedProvideUserInformation
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * chainedProvideUserInformation OPERATION ::= scfChained{provideUserInformation}
 * ```
 * 
 * @constant
 * @type {OPERATION}
 * @implements {OPERATION}
 */
export
const chainedProvideUserInformation: OPERATION = scfChained(provideUserInformation);

/* eslint-enable */
