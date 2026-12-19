/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { chainedAddEntry } from "../DistributedOperations/chainedAddEntry.oa.mjs";
import { chainedRemoveEntry } from "../DistributedOperations/chainedRemoveEntry.oa.mjs";
import { chainedModifyEntry } from "../DistributedOperations/chainedModifyEntry.oa.mjs";
import { chainedSearch } from "../DistributedOperations/chainedSearch.oa.mjs";
import { chainedExecute } from "../IN-CS2-SDF-SDF-Protocol/chainedExecute.oa.mjs";


/**
 * @summary DSP_Returnable
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * DSP-Returnable OPERATION ::= {chainedAddEntry | chainedRemoveEntry | chainedModifyEntry | chainedSearch |
 *    chainedExecute}
 * ```
 * 
 * @constant
 * @type {OPERATION[]}
 * 
 */
export
const DSP_Returnable: (OPERATION)[] = [ chainedAddEntry, chainedRemoveEntry, chainedModifyEntry, chainedSearch, chainedExecute, ];

/* eslint-enable */
