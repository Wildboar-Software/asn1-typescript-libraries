import {
    OR_ADDRESS_MAX_REPERTOIRE_FORMS,
    OR_ADDRESS_MULTI_STRING_KEYS,
    OR_ADDRESS_SCALAR_STRING_KEYS,
    type ORAddressCompareMode,
    type ORAddressInfo,
} from "@wildboar/or-address";
import { PresentationAddress } from "@wildboar/x500/SelectedAttributeTypes";
import { presentationAddressMatchTyped } from "@wildboar/x500/matching/equality";
import { MATCH_FLAG_CONSTANT_TIME, matchStringSubstrings } from "@wildboar/x500";
import { ctStringsEqual, stringsEqual } from "../constantTime.mjs";

type PersonalNameInfo = NonNullable<ORAddressInfo["personalName"]>[number];

export function matchMSSubstring(stored: string, needle: string, flags: number = 0): boolean {
    if (needle.length === 0) return stored.length === 0;
    return (flags & MATCH_FLAG_CONSTANT_TIME)
        ? matchStringSubstrings(stored, [{ any_: needle }], flags)
        : stored.indexOf(needle) >= 0;
}

function matchStringsByMode(
    asserted: string,
    stored: string,
    mode: ORAddressCompareMode,
    flags: number,
): boolean {
    return mode === "substrings"
        ? matchMSSubstring(stored, asserted, flags)
        : stringsEqual(asserted, stored, flags & MATCH_FLAG_CONSTANT_TIME);
}

function matchPersonalNameField(
    asserted: string | undefined,
    stored: string | undefined,
    mode: ORAddressCompareMode,
    flags: number,
): boolean {
    if (mode !== "exact" && (asserted === undefined || asserted === "")) return true;
    return matchStringsByMode(asserted ?? "", stored ?? "", mode, flags);
}

function personalNameMatches(
    a: PersonalNameInfo,
    b: PersonalNameInfo,
    mode: ORAddressCompareMode,
    flags: number,
): boolean {
    const surname = matchStringsByMode(a.surname, b.surname, mode, flags);
    const given = matchPersonalNameField(a.givenName, b.givenName, mode, flags);
    const initials = matchPersonalNameField(a.initials, b.initials, mode, flags);
    const qualifier = matchPersonalNameField(a.generationQualifier, b.generationQualifier, mode, flags);
    return surname && given && initials && qualifier;
}

function orderedOUsMatch(
    a: readonly string[],
    b: readonly string[],
    mode: ORAddressCompareMode,
    flags: number,
): boolean {
    if (mode === "exact") {
        let matched = a.length === b.length;
        const count = Math.max(a.length, b.length);
        for (let i = 0; i < count; i++) {
            if (!ctStringsEqual(a[i] ?? "", b[i] ?? "")) matched = false;
        }
        return matched;
    }
    let ai = 0;
    const count = Math.max(a.length, b.length);
    for (let i = 0; i < count; i++) {
        const aIdx = ai < a.length ? ai : (a.length > 0 ? a.length - 1 : 0);
        const aItem = a[aIdx] ?? "";
        const bItem = i < b.length ? b[i] : "";
        const hit = matchStringsByMode(aItem, bItem, mode, flags)
            && (i < b.length)
            && (ai < a.length);
        if (hit) ai++;
    }
    return a.length <= b.length && ai === a.length;
}

function stringCandidateSetsMatch(
    aForms: ReadonlySet<string>,
    bForms: ReadonlySet<string> | undefined,
    mode: ORAddressCompareMode,
    flags: number,
): boolean {
    let found = false;
    let ai = 0;
    for (const af of aForms) {
        if (++ai > OR_ADDRESS_MAX_REPERTOIRE_FORMS) break;
        if (!bForms || bForms.size === 0) {
            matchStringsByMode(af, "", mode, flags);
            continue;
        }
        let bi = 0;
        for (const bf of bForms) {
            if (++bi > OR_ADDRESS_MAX_REPERTOIRE_FORMS) break;
            if (matchStringsByMode(af, bf, mode, flags)) found = true;
        }
    }
    return !!bForms && found;
}

function candidateArraysMatch<T>(
    aForms: readonly T[],
    bForms: readonly T[],
    match: (a: T, b: T) => boolean,
): boolean {
    const aLimit = Math.min(aForms.length, OR_ADDRESS_MAX_REPERTOIRE_FORMS);
    const bLimit = Math.min(bForms.length, OR_ADDRESS_MAX_REPERTOIRE_FORMS);
    let found = false;
    for (let ai = 0; ai < aLimit; ai++) {
        for (let bi = 0; bi < bLimit; bi++) {
            if (match(aForms[ai], bForms[bi])) found = true;
        }
    }
    return found;
}

function ddaMapsMatch(
    aMap: ReadonlyMap<string, string>,
    bMap: ReadonlyMap<string, string>,
    mode: ORAddressCompareMode,
    flags: number,
): boolean {
    let allMatched = (mode !== "exact") || (aMap.size === bMap.size);
    for (const [ak, av] of aMap) {
        if (bMap.size === 0) {
            ctStringsEqual(ak, "");
            matchStringsByMode(av, "", mode, flags);
            allMatched = false;
            continue;
        }
        let found = false;
        for (const [bk, bv] of bMap) {
            const keyOk = ctStringsEqual(ak, bk);
            const valOk = matchStringsByMode(av, bv, mode, flags);
            if (keyOk && valOk) found = true;
        }
        if (!found) allMatched = false;
    }
    return allMatched;
}

function isPsapAddress(
    value: NonNullable<ORAddressInfo["extendedNetworkAddress"]>,
): value is PresentationAddress {
    return !Array.isArray(value);
}

const DUMMY_PERSONAL_NAMES: readonly PersonalNameInfo[] = [{ surname: "" }];
const DUMMY_OU_LISTS: readonly (readonly string[])[] = [[]];
const DUMMY_DDA_MAPS: readonly ReadonlyMap<string, string>[] = [new Map()];
const DUMMY_PSAP = new PresentationAddress(undefined, undefined, undefined, []);

/** X.400's matcher-specific constant-time comparison path. */
export function compareORAddressInfoConstantTime(
    aInfo: ORAddressInfo,
    bInfo: ORAddressInfo,
    mode: ORAddressCompareMode,
    flags: number,
): boolean {
    const exact = mode === "exact";
    let matched = true;
    for (const key of OR_ADDRESS_SCALAR_STRING_KEYS) {
        const av = aInfo[key];
        const bv = bInfo[key];
        if (av !== undefined) {
            const contentOk = matchStringsByMode(av, bv ?? "", mode, flags);
            if (bv === undefined || !contentOk) matched = false;
        } else if (exact && bv !== undefined) {
            matched = false;
        }
    }
    for (const key of OR_ADDRESS_MULTI_STRING_KEYS) {
        const aForms = aInfo[key];
        const bForms = bInfo[key];
        if (aForms) {
            if (!stringCandidateSetsMatch(aForms, bForms, mode, flags)) matched = false;
        } else if (exact && bForms) {
            matched = false;
        }
    }
    if (aInfo.personalName) {
        const bPNs = bInfo.personalName ?? DUMMY_PERSONAL_NAMES;
        const pnOk = candidateArraysMatch(
            aInfo.personalName, bPNs, (a, b) => personalNameMatches(a, b, mode, flags),
        );
        if (!bInfo.personalName || !pnOk) matched = false;
    } else if (exact && bInfo.personalName) {
        matched = false;
    }
    if (aInfo.organizationalUnitNames) {
        const bOUs = bInfo.organizationalUnitNames ?? DUMMY_OU_LISTS;
        const ouOk = candidateArraysMatch(
            aInfo.organizationalUnitNames, bOUs, (a, b) => orderedOUsMatch(a, b, mode, flags),
        );
        if (!bInfo.organizationalUnitNames || !ouOk) matched = false;
    } else if (exact && bInfo.organizationalUnitNames) {
        matched = false;
    }
    if (aInfo.builtInDomainDefinedAttributes) {
        const bDDAs = bInfo.builtInDomainDefinedAttributes ?? DUMMY_DDA_MAPS;
        const ddaOk = candidateArraysMatch(
            aInfo.builtInDomainDefinedAttributes, bDDAs, (a, b) => ddaMapsMatch(a, b, mode, flags),
        );
        if (!bInfo.builtInDomainDefinedAttributes || !ddaOk) matched = false;
    } else if (exact && bInfo.builtInDomainDefinedAttributes) {
        matched = false;
    }
    if (aInfo.terminalType !== undefined) {
        if (bInfo.terminalType === undefined || aInfo.terminalType != bInfo.terminalType) matched = false;
    } else if (exact && bInfo.terminalType !== undefined) {
        matched = false;
    }
    const aExt = aInfo.extendedNetworkAddress;
    const bExt = bInfo.extendedNetworkAddress;
    if (aExt) {
        if (isPsapAddress(aExt)) {
            const bIsPsap = !!bExt && isPsapAddress(bExt);
            const bPsap = bIsPsap ? bExt : DUMMY_PSAP;
            const psapOk = presentationAddressMatchTyped(aExt, bPsap, undefined, flags) === true;
            if (!bIsPsap || !psapOk) matched = false;
        } else {
            const bTuple = (bExt && !isPsapAddress(bExt)) ? bExt : undefined;
            const numOk = matchStringsByMode(aExt[0], bTuple ? bTuple[0] : "", mode, flags);
            let subOk = true;
            if (aExt[1] !== undefined) {
                const subContentOk = matchStringsByMode(aExt[1], bTuple?.[1] ?? "", mode, flags);
                subOk = (bTuple?.[1] !== undefined) && subContentOk;
            } else if (exact && bTuple?.[1] !== undefined) {
                subOk = false;
            }
            if (!bTuple || !numOk || !subOk) matched = false;
        }
    } else if (exact && bExt) {
        matched = false;
    }
    return matched;
}
