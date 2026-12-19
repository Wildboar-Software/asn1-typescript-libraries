/* eslint-disable */
import { type OPERATION } from "../Remote-Operations-Information-Objects/OPERATION.oca.mjs";
import { search } from "../DirectoryAbstractService/search.oa.mjs";
import { addEntry } from "../DirectoryAbstractService/addEntry.oa.mjs";
import { removeEntry } from "../DirectoryAbstractService/removeEntry.oa.mjs";
import { modifyEntry } from "../DirectoryAbstractService/modifyEntry.oa.mjs";


/**
 * @summary DAP_Invokable
 * @description
 * 
 * ### ASN.1 Definition:
 * 
 * ```asn1
 * DAP-Invokable OPERATION ::= {search | addEntry | removeEntry | modifyEntry}
 * ```
 * 
 * @constant
 * @type {OPERATION[]}
 * 
 */
export
const DAP_Invokable: (OPERATION)[] = [ search, addEntry, removeEntry, modifyEntry, ];

/* eslint-enable */
