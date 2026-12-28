import type {
    DistinguishedName,
} from "../modules/InformationFramework/DistinguishedName.ta.mjs";
import type { Request } from "../types/Request.mjs";
import type {
    ChainingArguments,
} from "../modules/DistributedOperations/ChainingArguments.ta.mjs";
import { getOptionallyProtectedValue } from "./getOptionallyProtectedValue.mjs";
import { asDITDescending } from "@wildboar/dn";
import { compareCode } from "./compareCode.mjs";
import { abandon } from "../modules/DirectoryAbstractService/abandon.oa.mjs";
import { administerPassword } from "../modules/DirectoryAbstractService/administerPassword.oa.mjs";
import { addEntry } from "../modules/DirectoryAbstractService/addEntry.oa.mjs";
import { changePassword } from "../modules/DirectoryAbstractService/changePassword.oa.mjs";
import { compare } from "../modules/DirectoryAbstractService/compare.oa.mjs";
import { modifyDN } from "../modules/DirectoryAbstractService/modifyDN.oa.mjs";
import { modifyEntry } from "../modules/DirectoryAbstractService/modifyEntry.oa.mjs";
import { ldapTransport } from "../modules/DirectoryAbstractService/ldapTransport.oa.mjs";
import { linkedLDAP } from "../modules/DirectoryAbstractService/linkedLDAP.oa.mjs";
import { list } from "../modules/DirectoryAbstractService/list.oa.mjs";
import { read } from "../modules/DirectoryAbstractService/read.oa.mjs";
import { removeEntry } from "../modules/DirectoryAbstractService/removeEntry.oa.mjs";
import { search } from "../modules/DirectoryAbstractService/search.oa.mjs";

/**
 * @summary Determines the target object from operation arguments
 * @description
 *
 * Determines the target object from operation arguments, returning its
 * distinguished name if the target object could be determined, or `undefined`
 * if no target object could be determined.
 *
 * @param req The X.500 directory request
 * @param chainingArguments The chaining arguments, if the request was chained
 * @returns The distinguished name of the target object, if one could be determined, or `undefined` otherwise.
 *
 * @function
 */
export
function getTargetObjectFromRequest (
    req: Request,
    chainingArguments?: ChainingArguments,
): DistinguishedName | undefined {
    if (chainingArguments?.targetObject) {
        return chainingArguments.targetObject;
    }
    if (!req.opCode || !req.argument) {
        return undefined;
    }
    else if (compareCode(abandon["&operationCode"]!, req.opCode)) {
        return undefined;
    }
    else if (compareCode(administerPassword["&operationCode"]!, req.opCode)) {
        const arg = administerPassword.decoderFor["&ArgumentType"]!(req.argument);
        const data = getOptionallyProtectedValue(arg);
        return data.object;
    }
    else if (compareCode(addEntry["&operationCode"]!, req.opCode)) {
        const arg = addEntry.decoderFor["&ArgumentType"]!(req.argument);
        const data = getOptionallyProtectedValue(arg);
        return asDITDescending(data.object.rdnSequence.slice(0, -1));
    }
    else if (compareCode(changePassword["&operationCode"]!, req.opCode)) {
        const arg = changePassword.decoderFor["&ArgumentType"]!(req.argument);
        const data = getOptionallyProtectedValue(arg);
        return data.object;
    }
    else if (compareCode(compare["&operationCode"]!, req.opCode)) {
        const arg = compare.decoderFor["&ArgumentType"]!(req.argument);
        const data = getOptionallyProtectedValue(arg);
        return data.object.rdnSequence;
    }
    else if (compareCode(modifyDN["&operationCode"]!, req.opCode)) {
        const arg = modifyDN.decoderFor["&ArgumentType"]!(req.argument);
        const data = getOptionallyProtectedValue(arg);
        return data.object;
    }
    else if (compareCode(modifyEntry["&operationCode"]!, req.opCode)) {
        const arg = modifyEntry.decoderFor["&ArgumentType"]!(req.argument);
        const data = getOptionallyProtectedValue(arg);
        return data.object.rdnSequence;
    }
    else if (compareCode(ldapTransport["&operationCode"]!, req.opCode)) {
        const arg = ldapTransport.decoderFor["&ArgumentType"]!(req.argument);
        const data = getOptionallyProtectedValue(arg);
        if ("addRequest" in data.ldapMessage.protocolOp) {
            return asDITDescending(data.object.slice(0, -1));
        }
        return data.object;
    }
    else if (compareCode(linkedLDAP["&operationCode"]!, req.opCode)) {
        const arg = linkedLDAP.decoderFor["&ArgumentType"]!(req.argument);
        const data = getOptionallyProtectedValue(arg);
        return data.object;
    }
    else if (compareCode(list["&operationCode"]!, req.opCode)) {
        const arg = list.decoderFor["&ArgumentType"]!(req.argument);
        const data = getOptionallyProtectedValue(arg);
        return data.object.rdnSequence;
    }
    else if (compareCode(read["&operationCode"]!, req.opCode)) {
        const arg = read.decoderFor["&ArgumentType"]!(req.argument);
        const data = getOptionallyProtectedValue(arg);
        return data.object.rdnSequence;
    }
    else if (compareCode(removeEntry["&operationCode"]!, req.opCode)) {
        const arg = removeEntry.decoderFor["&ArgumentType"]!(req.argument);
        const data = getOptionallyProtectedValue(arg);
        return data.object.rdnSequence;
    }
    else if (compareCode(search["&operationCode"]!, req.opCode)) {
        const arg = search.decoderFor["&ArgumentType"]!(req.argument);
        const data = getOptionallyProtectedValue(arg);
        if (chainingArguments?.relatedEntry !== undefined) {
            const relatedEntry = data.joinArguments?.[Number(chainingArguments.relatedEntry)];
            if (!relatedEntry) {
                return undefined;
            }
            return relatedEntry.joinBaseObject.rdnSequence;
        }
        return data.baseObject.rdnSequence;
    } else {
        return undefined;
    }
}

export default getTargetObjectFromRequest;
