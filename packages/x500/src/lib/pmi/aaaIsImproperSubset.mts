import type { ASN1Element, OBJECT_IDENTIFIER } from "@wildboar/asn1";
import type {
    AllowedAttributeAssignments,
    AllowedAttributeAssignments_Item,
    AllowedAttributeAssignments_Item_attributes_Item as AAAAttrItem,
} from "../modules/AttributeCertificateDefinitions/index.mjs";
import { Attribute, AttributeTypeAndValue } from "@wildboar/pki-stub";
import { type DotDelimitedOidString } from "@wildboar/asn1";
import { GeneralNameTrie, type GeneralName } from "@wildboar/gn";
import { directoryStringToString } from "../stringifiers/directoryStringToString.mjs";
import type { EqualityMatcher } from "../types/matching.mjs";
import { Context } from "../modules/InformationFramework/Context.ta.mjs";
import {
    temporalContext,
    ldapAttributeOptionContext,
    localeContext,
    _encode_Period,
    languageContext,
} from "../modules/SelectedAttributeTypes/index.mjs";
import { subHours } from "date-fns";
import { normalizePeriod } from "../utils/normalizePeriod.mjs";
import { DER } from "@wildboar/asn1/functional";

/**
 * Produce the same string for two encodings of the same attribute value.
 * Callers that know the attribute type's equality matching rule should
 * supply an indexer that agrees with that rule.
 */
export type AttributeValueIndexer = (
    type_: OBJECT_IDENTIFIER,
    value: ASN1Element,
) => string;

/**
 * Exact-encoding fallback used when no indexer is supplied.
 *
 * Authorization checks must not use the distinguished-name heuristic
 * (`attributeTypeAndValueToKey`), which case-folds strings and applies
 * other type-guessing normalizations that can treat unequal values as
 * equal.
 */
function defaultAttributeValueIndexer(
    _type: OBJECT_IDENTIFIER,
    value: ASN1Element,
): string {
    const buf = value.toBytes();
    return Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength).toString("hex");
}

function getDistinguishedValueKey(
    type: OBJECT_IDENTIFIER,
    value: ASN1Element,
    attributeValueIndexer: AttributeValueIndexer = defaultAttributeValueIndexer,
): string {
    return attributeValueIndexer(type, value);
}

/**
 * @summary Convert context values to strings for efficient many-to-many comparisons.
 * @description
 * 
 * For a given context type, this function returns an iterable iterator of
 * string representations of context values having the property that two
 * matching context values will produce the same string. The purpose of this
 * is so that these strings can be indexed in a `Set` or `Map` for efficient
 * many-to-many comparisons, duplication checks, mapping to other data, etc.
 * 
 * This function does not handle errors that arise from decoding malformed
 * values.
 * 
 * This function has special handling for these context types:
 * 
 * - `temporalContext`: Time values need to be normalized before comparison,
 *   because the same time may be represented with different time zones, and
 *   time periods can be represented in a lot of ways.
 * - `ldapAttributeOptionContext`: LDAP attribute option values can appear in
 *   any order and with any casing, so we have to sort and case-normalize them
 *   before comparison.
 * - `localeContext`: It's too difficult to explain, but it needs normalization
 * - `languageContext`: The specification does not say to case-normalize, but I
 *   think it is maybe the right thing to do here.
 * 
 * All other context types are assumed to require byte-for-byte equality: in
 * these cases, the strings are simply the hex-encoded bytes of the value.
 * 
 * @param contextType The context type to get the value keys for.
 * @param values The values to get the keys for.
 * @returns An iterable iterator of the value keys.
 * @yields A string representation of the context value suitable for matching two
 *  context values.
 * 
 * @function
 */
function* getContextValueKeys(
    contextType: OBJECT_IDENTIFIER,
    values: ASN1Element[],
): IterableIterator<string> {
    // This one needs normalization before comparison, because the same time may
    // be represented with different time zones, and time periods can be
    // represented in a lot of ways.
    if (contextType.isEqualTo(temporalContext["&id"])) {
        for (const v of values) {
            const ts = temporalContext.decoderFor["&Type"]!(v);
            let s = ts.notThisTime ? "1" : "0";
            if ("absolute" in ts.time) {
                const start = ts.time.absolute.startTime
                    ? subHours(ts.time.absolute.startTime, Number(ts.timeZone ?? 0))
                    : undefined;
                const end = ts.time.absolute.endTime
                    ? subHours(ts.time.absolute.endTime, Number(ts.timeZone ?? 0))
                    : undefined;
                const startstr = start?.toISOString() ?? "";
                const endstr = end?.toISOString() ?? "";
                s += `@${startstr} until ${endstr}`;
            } else if ("periodic" in ts.time) {
                s += `${Number(ts.timeZone ?? 0)}:`;
                const normalizedPeriodHexes = ts.time.periodic
                    .map((p) => _encode_Period(normalizePeriod(p), DER).toBytes())
                    .map((p) => Buffer.from(p.buffer, p.byteOffset, p.byteLength).toString("hex"))
                    .sort()
                    .join("%");
                s += `@${normalizedPeriodHexes}`;
            }
            yield s;
        }
        return;
    }
    if (contextType.isEqualTo(ldapAttributeOptionContext["&id"])) {
        for (const v of values) {
            const opl = ldapAttributeOptionContext.decoderFor["&Type"]!(v)
                .map((s) => s.toLowerCase());
            const set = new Set(opl);
            const s = Array.from(set.values()).sort().join(";");
            yield s;
        }
        return;
    }
    if (contextType.isEqualTo(localeContext["&id"])) {
        for (const v of values) {
            const locale = localeContext.decoderFor["&Type"]!(v);
            if ("localeID1" in locale) {
                const s = "1:" + locale.localeID1.toString();
                yield s;
            } else if ("localeID2" in locale) {
                const ds = directoryStringToString(locale.localeID2);
                // The specification does NOT say that the strings are to be
                // compared case-insensitively, so we do not do that here.
                const s = "2:" + ds;
                yield s;
            }
        }
        return;
    }
    /* The syntax of languageContext allows for two-letter codes, but the
    comment next to it indicates that all values should be ISO 639-2 codes,
    which are always three letters long. I am not sure if this is for
    backwards compatibility with older implementations. The specification
    also says that two values are simply compared character-wise, mentioning no
    translation between language codes. As such, this implementation does not
    translate between code sets: it only normalizes to lowercase. */
    if (contextType.isEqualTo(languageContext["&id"])) {
        for (const v of values) {
            const lang = languageContext.decoderFor["&Type"]!(v);
            const s = lang.toLowerCase();
            yield s;
        }
        return;
    }
    // All other context types will be assumed to require byte-for-byte equality.
    for (const v of values) {
        const buf = v.toBytes();
        const s = Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength).toString("hex");
        yield s;
    }
    return;
}

/**
 * @summary Checks a list of contexts against those allowed
 * @description
 * 
 * This function checks if the `presented` contexts match the `allowed`
 * contexts. If a context type appears in `presented` but not in `allowed`,
 * then the function returns `false`. If `matchAllTypes` is `true`, then
 * all context types in `presented` must also appear in `allowed`: both
 * context lists must have the same types. If `matchAllValues` is `true`,
 * then, for a given context type present in both `allowed` and `presented`,
 * all values for that context in `allowed` must also appear in `presented`;
 * if `matchAllValues` is `false` or unset, the `presented` context may have
 * a subset of the values in the corresponding `allowed` context. In any
 * case, `fallback` must always match to return `true`.
 * 
 * @param allowed The context types and values that are allowed.
 * @param presented The context types and values that are being checked.
 * @param matchAllValues Whether all allowed context values are required to be present.
 * @param matchAllTypes Whether all allowed context types are required to be present.
 * @returns `true` if the presented context types and values are allowed,
 *  `false` if not, and `undefined` if the allowed context types or values are
 *  duplicated or malformed in some other way.
 * 
 * @function
 */
function matchContexts(
    allowed: Context[],
    presented: Context[],
    matchAllValues: boolean = false,
    matchAllTypes: boolean = false,
): boolean | undefined {
    const allowedByType: Map<DotDelimitedOidString, Context> = new Map();
    for (const ctx of allowed) {
        const key = ctx.contextType.toString();
        if (allowedByType.has(key)) {
            // Duplicate context types not allowed per ITU X.501 Section 8.8:
            // "All contexts in an attribute value's context list shall be of
            // distinct context types."
            return undefined;
        }
        allowedByType.set(ctx.contextType.toString(), ctx);
    }
    for (const presctx of presented) {
        const key = presctx.contextType.toString();
        const allowedctx = allowedByType.get(key);
        if (!allowedctx) {
            return false; // This context type is not explicitly allowed.
        }
        allowedByType.delete(key);
        const allowedFallback = allowedctx.fallback
            ?? Context._default_value_for_fallback;
        const presentedFallback = presctx.fallback
            ?? Context._default_value_for_fallback;
        if (allowedFallback !== presentedFallback) {
            return false; // Differing fallback.
        }
        const allowedKeys = new Set(getContextValueKeys(
            allowedctx.contextType,
            allowedctx.contextValues,
        ));
        const presentedKeys = new Set(getContextValueKeys(
            presctx.contextType,
            presctx.contextValues,
        ));
        for (const key of presentedKeys) {
            if (!allowedKeys.has(key)) {
                return false; // Differing context values.
            }
            allowedKeys.delete(key);
        }
        if (matchAllValues && allowedKeys.size > 0) {
            return false; // Not all allowed context values were presented.
        }
    }
    if (matchAllTypes && allowedByType.size > 0) {
        return false; // Not all allowed context types were presented.
    }
    return true; // No non-allowed context types or values found.
}

/**
 * @summary Compares values of an attribute to those allowed by a supposed superset.
 * 
 * This function compares values of an attribute to those allowed by a supposed
 * superset of allowed attribute assignments. This function does so by using a
 * given equality matcher to compare the attribute values to the allowed values.
 *
 * This function is only safe to use when you know that the `allowed` and
 * `attr` attributes have a small number of combinations of values; while this
 * function is more accurate than `useIndexingToCompareValues`, it is
 * vulnerable to denial-of-service attacks from larger user-supplied inputs.
 * 
 * Hence, this function should never be exposed in the public API.
 * 
 * This function handles errors thrown when attempting to decode or match
 * values. Values that decode incorrectly (or throw some other error when used
 * in a match) are effectively ignored.
 * 
 * If the superset specifies that an attribute value with contexts, all of its
 * context types and context values must be present to count as being allowed.
 * 
 * @param allowed The attribute whose values are allowed.
 * @param attr The attribute whose values are being checked.
 * @param equalityMatcher The equality matcher to use.
 * @param getEqualityMatcher An optional function to get the equality matcher for
 *  the attribute type.
 * @returns `true` if all values of the attribute are allowed, `false` if not.
 * 
 * @function
 */
function useMatcherToCompareValues(
    allowed: Attribute,
    attr: Attribute,
    equalityMatcher: EqualityMatcher,
    getEqualityMatcher?: (attributeType: OBJECT_IDENTIFIER) => EqualityMatcher | undefined,
): boolean {
    for (const value of attr.values) {
        const matched: boolean = allowed.values.some((v) => {
            try {
                return equalityMatcher(value, new AttributeTypeAndValue(attr.type_, v), getEqualityMatcher) === true;
            } catch {
                return false;
            }
        });
        if (!matched) {
            return false;
        }
    }
    for (const vwc of attr.valuesWithContext ?? []) {
        const matchedContextless: boolean = allowed.values.some((v) => {
            try {
                return equalityMatcher(vwc.value, new AttributeTypeAndValue(attr.type_, v), getEqualityMatcher) === true;
            } catch {
                return false;
            }
        });
        if (matchedContextless) {
            continue; // An attribute value with any contexts is allowed. Pass.
        }
        // Otherwise, we have to check all of the allowed value
        const allowedVWCs = (allowed.valuesWithContext ?? [])
            .filter((avwc) => {
                try {
                    return equalityMatcher(vwc.value, new AttributeTypeAndValue(attr.type_, avwc.value), getEqualityMatcher) === true;
                } catch {
                    return false;
                }
            });
        const matchedWithContexts: boolean = allowedVWCs
            .some((avwc) => matchContexts(avwc.contextList, vwc.contextList, true, true));
        if (!matchedWithContexts) {
            return false; // No matching contexts.
        }
    }
    return true;
}

/**
 * @summary Index all attribute values and their contexts
 * @description
 * 
 * Convert all attribute values to strings so that they can be used as keys
 * in a `Map`. Each key has a list of alternative context lists. An empty
 * array means that the value is allowed without any context restriction.
 * Values without contexts override values with contexts.
 * 
 * @param allowed The attribute whose values are allowed.
 * @param attributeValueIndexer Function that keys attribute values for lookup.
 * @returns A map of attribute value keys to context lists.
 * 
 * @function
 */
function indexAllAllowedValues(
    allowed: Attribute,
    attributeValueIndexer: AttributeValueIndexer,
): Map<string, Context[][]> {
    const allowedAndContextLists: Map<string, Context[][]> = new Map();
    for (const value of allowed.valuesWithContext ?? []) {
        const key = getDistinguishedValueKey(allowed.type_, value.value, attributeValueIndexer);
        if (typeof key !== "string") {
            continue; // Malformed value: ignore it.
        }
        if (value.contextList.length === 0) {
            allowedAndContextLists.set(key, []);
            continue;
        }
        const existing = allowedAndContextLists.get(key);
        if (!existing) {
            allowedAndContextLists.set(key, [value.contextList]);
        } else if (existing.length > 0) {
            existing.push(value.contextList);
        }
    }
    for (const value of allowed.values) {
        const key = getDistinguishedValueKey(allowed.type_, value, attributeValueIndexer);
        if (typeof key !== "string") {
            continue; // Malformed value: ignore it.
        }
        allowedAndContextLists.set(key, []);
    }
    return allowedAndContextLists;
}

/**
 * @summary Compares values of an attribute to those allowed by a supposed superset.
 * @description
 * 
 * This function compares values of an attribute to those allowed by a supposed
 * superset of allowed attribute assignments. This function does so by
 * converting all allowed values to strings and pre-indexing them to avoid
 * O(n^2) time complexity.
 * 
 * Malformed allowed values are ignored, but malformed attribute values are
 * treated as errors.
 * 
 * If the superset specifies that an attribute value with contexts, all of its
 * context types and context values must be present to count as being allowed.
 * 
 * @param allowed The attribute whose values are allowed.
 * @param attr The attribute whose values are being checked.
 * @param attributeValueIndexer Function that keys attribute values for lookup.
 * @returns `true` if all values of the attribute are allowed, `false` if not.
 * 
 * @function
 */
function useIndexingToCompareValues(
    allowed: Attribute,
    attr: Attribute,
    attributeValueIndexer: AttributeValueIndexer,
): boolean {
    const allowedAndContextLists: Map<string, Context[][]> = indexAllAllowedValues(
        allowed,
        attributeValueIndexer,
    );
    for (const value of attr.values) {
        const key = getDistinguishedValueKey(attr.type_, value, attributeValueIndexer);
        if (typeof key !== "string") {
            return false; // Malformed value.
        }
        const contextLists = allowedAndContextLists.get(key);
        if (!contextLists || (contextLists.length > 0)) {
            // Value not allowed, or it is missing required contexts.
            return false;
        }
    }
    for (const vwc of attr.valuesWithContext ?? []) {
        const key = getDistinguishedValueKey(attr.type_, vwc.value, attributeValueIndexer);
        if (typeof key !== "string") {
            return false; // Malformed value.
        }
        const contextLists = allowedAndContextLists.get(key);
        if (!contextLists) {
            // Value not allowed.
            return false;
        }
        if (contextLists.length === 0) {
            continue; // The value is allowed with any contexts.
        }
        const matchedWithContexts: boolean = contextLists.some((contexts) => (
            matchContexts(contexts, vwc.contextList, true, true) === true
        ));
        if (!matchedWithContexts) {
            return false; // Missing required context values.
        }
    }
    return true;
}

/**
 * @summary Determines if all values of an attribute are allowed.
 * @description
 * 
 * This function determines if all values of an attribute are allowed by a
 * supposed superset of allowed attribute assignments.
 * 
 * This function does not ensure that all allowed values are present.
 * When an equality matcher is available and the comparison is small, the
 * matcher is used directly. A comparison is small when either side has a
 * single value, or when the product of the two value counts is less than
 * 20. Larger many-to-many comparisons use the indexer so the check stays
 * closer to linear time.
 *
 * If `attributeValueIndexer` is omitted, values are keyed by their exact
 * encoding. The distinguished-name heuristic is not used: it case-folds
 * strings and can treat unequal values as equal.
 * 
 * @param allowed The attribute whose values are allowed.
 * @param attr The attribute whose values are being checked.
 * @param getEqualityMatcher An optional function to get the equality matcher for
 *  the attribute type. Used when the comparison is small enough that a
 *  pairwise walk will not be expensive.
 * @param attributeValueIndexer An optional function that generates the same
 *  string for two values of the same type that match according to that
 *  type's equality matching rule.
 * @returns `true` if all values of the attribute are allowed, `false` if not.
 * 
 * @function
 */
export function checkIfAllValuesAreAllowed(
    allowed: Attribute,
    attr: Attribute,
    getEqualityMatcher?: (attributeType: OBJECT_IDENTIFIER) => EqualityMatcher | undefined,
    attributeValueIndexer: AttributeValueIndexer = defaultAttributeValueIndexer,
): boolean {
    const allowedValuesCount: number = (
        allowed.values.length
        + (allowed.valuesWithContext?.length ?? 0)
    );
    if (allowedValuesCount === 0) {
        return false; // No allowed values.
    }
    const attrValuesCount: number = (
        attr.values.length
        + (attr.valuesWithContext?.length ?? 0)
    );
    // If `true`, comparing all values to all other values will run in O(n)
    // time or there will not be so many pairs that O(n^2) is a problem.
    const compareDirectly: boolean = (
        (attrValuesCount === 1)
        || (allowedValuesCount === 1)
        || ((attrValuesCount * allowedValuesCount) < 20)
    );
    if (compareDirectly && getEqualityMatcher) {
        const equalityMatcher = getEqualityMatcher(attr.type_);
        if (equalityMatcher) {
            return useMatcherToCompareValues(
                allowed,
                attr,
                equalityMatcher,
                getEqualityMatcher,
            );
        }
    }
    return useIndexingToCompareValues(allowed, attr, attributeValueIndexer);
}

/**
 * @summary Index all attribute types and values allowed by a supposed superset.
 * @description
 * 
 * Convert all attribute types and values to strings so that they can be used
 * as keys in a `Set` and `Map`. This returned `Set` has the attribute types
 * that are allowed and the returned `Map` has the attribute values allowed
 * for each attribute type.
 * 
 * @param allowed The attribute whose values are allowed.
 * @returns A set of attribute types that are allowed and a map of attribute
 *  types to their allowed values.
 * 
 * @function
 */
function isKnownAAAAllowance(
    allowance: AAAAttrItem,
): allowance is { attributeType: OBJECT_IDENTIFIER } | { attributeTypeandValues: Attribute } {
    return ("attributeType" in allowance) || ("attributeTypeandValues" in allowance);
}

function unrecognizedAllowanceKey(allowance: ASN1Element): string {
    const buf = allowance.toBytes();
    return Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength).toString("hex");
}

function indexAAAItems(
    allowed: AAAAttrItem[],
): [Set<DotDelimitedOidString>, Map<DotDelimitedOidString, Attribute>] {
    const allowedTypes: Set<DotDelimitedOidString> = new Set();
    const allowedValues: Map<DotDelimitedOidString, Attribute> = new Map();
    for (const allowance of allowed) {
        if ("attributeType" in allowance) {
            allowedTypes.add(allowance.attributeType.toString());
        }
    }
    for (const allowance of allowed) {
        if ("attributeTypeandValues" in allowance) {
            const newAttr = allowance.attributeTypeandValues;
            const key = newAttr.type_.toString();
            /* If only specific values are allowed, the whole type becomes
            disallowed. */
            allowedTypes.delete(key);
            const existingAttr = allowedValues.get(key);
            if (existingAttr) {
                /* There could be duplicate attribute values associated with
                different levels in the holder domain. We have to merge
                these attribute values to obtain the complete set of
                attribute values allowed for this holder domain. */
                const hasContexts = (
                    existingAttr.valuesWithContext?.length
                    || newAttr.valuesWithContext?.length
                );
                const mergedAttr = new Attribute(
                    newAttr.type_,
                    [
                        ...existingAttr.values,
                        ...newAttr.values,
                    ],
                    hasContexts
                        ? [
                            ...(existingAttr.valuesWithContext ?? []),
                            ...(newAttr.valuesWithContext ?? []),
                        ]
                        : undefined,
                );
                allowedValues.set(key, mergedAttr);
            } else {
                allowedValues.set(key, newAttr);
            }
        }
    }
    return [allowedTypes, allowedValues];
}

/**
 * @summary Check if attributes comply with a list of allowed attribute types and values
 * @description
 * 
 * This function is intended for use with the `allowedAttributeAssignments`
 * X.509v3 extension to check if a list of attribute values comply with the
 * allowed attribute types and values.
 * 
 * @param allowed The attribute types and values allowed
 * @param attributes The presented attribute values
 * @param getEqualityMatcher An optional function to get the equality matcher for
 *  the attribute type. Used when the comparison is small enough that a
 *  pairwise walk will not be expensive.
 * @param attributeValueIndexer An optional function that generates the same
 *  string for two values of the same type that match according to that
 *  type's equality matching rule.
 * @returns `true` if all the presented attribute values are allowed, `false` if not.
 * 
 * @function
 */
export function checkAttributeAssignments(
    allowed: AAAAttrItem[],
    attributes: Attribute[],
    getEqualityMatcher?: (attributeType: OBJECT_IDENTIFIER) => EqualityMatcher | undefined,
    attributeValueIndexer: AttributeValueIndexer = defaultAttributeValueIndexer,
): boolean {
    const [allowedTypes, allowedValues] = indexAAAItems(allowed);
    for (const attr of attributes) {
        const key = attr.type_.toString();
        if (allowedTypes.has(key)) {
            // The whole type is allowed, so any subset of values is fine.
            continue;
        }
        const allowedAttr = allowedValues.get(key);
        if (!allowedAttr) {
            return false; // No attribute values were explicitly allowed by the superset.
        }
        if (!checkIfAllValuesAreAllowed(
            allowedAttr,
            attr,
            getEqualityMatcher,
            attributeValueIndexer,
        )) {
            return false;
        }
    }
    return true;
}

/**
 * Why a purported `allowedAttributeAssignments` value is not an improper
 * subset of a supposed superset.
 *
 * - `invalidHolderDomain`: the holder domain is not a hierarchical
 *   `GeneralName` that this implementation can index (`dNSName`,
 *   `directoryName`, or `registeredID`), or it failed keying (malformed DNS,
 *   oversized name, and so on).
 * - `holderDomainNotCovered`: the name form is indexable, but the supposed
 *   superset has no stored vertices along that name (typically a different
 *   name form than any used by the superset, or the directory/DNS/OID root
 *   with nothing stored there).
 * - `noAssignmentsAuthorized`: the name form is used by the superset, but
 *   no attribute assignments were authorized for this value of it.
 * - `forbiddenAttributeType`: the subset authorizes an attribute type that
 *   the superset does not allow at this holder domain.
 * - `forbiddenAttributeValues`: the attribute type is allowed only for
 *   specific values, and the subset includes a value (or context) that the
 *   superset does not allow.
 * - `unrecognizedAllowance`: the subset contains an unrecognized
 *   `AllowedAttributeAssignments` `CHOICE` alternative that the covering
 *   superset allowances do not also contain.
 */
export type AAASubsetFailureReason =
    | "invalidHolderDomain"
    | "holderDomainNotCovered"
    | "noAssignmentsAuthorized"
    | "forbiddenAttributeType"
    | "forbiddenAttributeValues"
    | "unrecognizedAllowance";

/**
 * Result of {@link aaaIsImproperSubset}.
 *
 * Success is `{ isSubset: true }`. Failure is `{ isSubset: false }` plus
 * `reason`, the first offending `holderDomain`, and, for attribute-level
 * failures, the `attributeType`. Unrecognized `CHOICE` alternatives in the
 * subset fail closed unless the covering superset has the same encoding.
 *
 * This replaces `boolean | undefined`, which collapsed distinct failure
 * modes and overloaded `undefined` (malformed input here, "unknown" in
 * matching rules elsewhere).
 */
export type AAASubsetResult =
    | { readonly isSubset: true }
    | {
        readonly isSubset: false;
        readonly reason:
            | "invalidHolderDomain"
            | "holderDomainNotCovered"
            | "noAssignmentsAuthorized"
            | "unrecognizedAllowance";
        readonly holderDomain: GeneralName;
    }
    | {
        readonly isSubset: false;
        readonly reason: "forbiddenAttributeType" | "forbiddenAttributeValues";
        readonly holderDomain: GeneralName;
        readonly attributeType: OBJECT_IDENTIFIER;
    };

const AAA_IS_SUBSET: AAASubsetResult = Object.freeze({ isSubset: true });

function canIndexHolderDomain(gn: GeneralName): boolean {
    return new GeneralNameTrie<null>().setValue(gn, null);
}

/**
 * @summary Determines if a single holder domain has an improper subset of allowed attribute assignments.
 * @param supersetTrie The trie of holder domains and the attribute assignments
 *  allowed to each of them.
 * @param aaaItem A single holder domain attribute assignment allowance to check.
 * @param getEqualityMatcher An optional function to get the equality matcher for
 *  the attribute type. Used when the comparison is small enough that a
 *  pairwise walk will not be expensive.
 * @param attributeValueIndexer Function that keys attribute values for lookup.
 * @returns `{ isSubset: true }` if the allowance is an improper subset of
 *  the supposed superset; otherwise a failure result identifying why not.
 */
function checkIfHolderDomainIsImproperSubset(
    supersetTrie: GeneralNameTrie<AAAAttrItem[]>,
    aaaItem: AllowedAttributeAssignments_Item,
    getEqualityMatcher: ((attributeType: OBJECT_IDENTIFIER) => EqualityMatcher | undefined) | undefined,
    attributeValueIndexer: AttributeValueIndexer,
): AAASubsetResult {
    /** The attributes allowed by the supposed superset. */
    const nodes = Array.from(supersetTrie.descendOptionalValues(aaaItem.holderDomain));
    if (nodes.length === 0) {
        if (!canIndexHolderDomain(aaaItem.holderDomain)) {
            return {
                isSubset: false,
                reason: "invalidHolderDomain",
                holderDomain: aaaItem.holderDomain,
            };
        }
        // Holder domain in subset is not even a name form used by the superset.
        return {
            isSubset: false,
            reason: "holderDomainNotCovered",
            holderDomain: aaaItem.holderDomain,
        };
    }
    if (nodes.every((node) => node === undefined)) {
        // Holder domain has a name form used by the superset,
        // but no attribute assignments were authorized for this value
        // of this name form.
        return {
            isSubset: false,
            reason: "noAssignmentsAuthorized",
            holderDomain: aaaItem.holderDomain,
        };
    }
    const nodesWithAAAs = nodes.filter((node) => node !== undefined);
    const allowed = nodesWithAAAs.flat();
    const [allowedTypes, allowedValues] = indexAAAItems(allowed);
    const allowedUnrecognized: Set<string> = new Set();
    for (const allowance of allowed) {
        if (!isKnownAAAAllowance(allowance)) {
            allowedUnrecognized.add(unrecognizedAllowanceKey(allowance));
        }
    }
    for (const allowance of aaaItem.attributes) {
        if ("attributeType" in allowance) {
            const key = allowance.attributeType.toString();
            if (!allowedTypes.has(key)) {
                return {
                    isSubset: false,
                    reason: "forbiddenAttributeType",
                    holderDomain: aaaItem.holderDomain,
                    attributeType: allowance.attributeType,
                };
            }
        } else if ("attributeTypeandValues" in allowance) {
            const attr = allowance.attributeTypeandValues;
            const key = attr.type_.toString();
            if (allowedTypes.has(key)) {
                // The whole type is allowed, so any subset of values is fine.
                continue;
            }
            const allowedAttr = allowedValues.get(key);
            if (!allowedAttr) {
                return {
                    isSubset: false,
                    reason: "forbiddenAttributeType",
                    holderDomain: aaaItem.holderDomain,
                    attributeType: attr.type_,
                };
            }
            if (!checkIfAllValuesAreAllowed(
                allowedAttr,
                attr,
                getEqualityMatcher,
                attributeValueIndexer,
            )) {
                return {
                    isSubset: false,
                    reason: "forbiddenAttributeValues",
                    holderDomain: aaaItem.holderDomain,
                    attributeType: attr.type_,
                };
            }
        } else if (
            !allowedUnrecognized.has(unrecognizedAllowanceKey(allowance))
        ) {
            // Unknown CHOICE alternatives cannot be interpreted. Fail closed
            // unless the covering superset authorized the same encoding.
            return {
                isSubset: false,
                reason: "unrecognizedAllowance",
                holderDomain: aaaItem.holderDomain,
            };
        }
    }
    return AAA_IS_SUBSET;
}

/**
 * @summary Determines if a purported subset is an improper subset of a supposed superset.
 * @description
 * 
 * This function determines if a purported subset of allowed attribute
 * assignments is an improper subset of a supposed superset of them. The
 * purpose of this function is for comparing two values of the
 * `allowedAttributeAssignments` X.509v3 extension to ensure that an
 * Attribute Authority (AA) has not illicitly authorized a subordinate AA to
 * assign attributes that the issuer itself cannot assign; this is done by
 * checking that the subject AA's `allowedAttributeAssignments` is a subset of
 * the issuer AA's `allowedAttributeAssignments`.
 * 
 * One AAA value is a subset of another if and only if each holder domain in
 * the list has an improper subset of all AAA values granted by the superset.
 * So we index the superset into a trie of holder domains and what attribute
 * types and values are authorized beneath each vertex, then we iterate over
 * each holder domain in the subset and check if it only contains allowed
 * attributes, given where it falls in the trie.
 * 
 * @param superset The supposed superset of the purported subset.
 * @param subset The purported subset of the supposed superset.
 * @param getEqualityMatcher An optional function to get the equality matcher for
 *  the attribute type. Used when a holder domain's value comparison is
 *  small enough that a pairwise walk will not be expensive.
 * @param attributeValueIndexer An optional function that generates the same
 *  string for two values of the same type that match according to that
 *  type's equality matching rule.
 * @returns `{ isSubset: true }` if the purported subset is an improper
 *  subset of the supposed superset; otherwise `{ isSubset: false }` with
 *  `reason` and the first offending `holderDomain`.
 * 
 * @function
 */
export
function aaaIsImproperSubset (
    superset: AllowedAttributeAssignments,
    subset: AllowedAttributeAssignments,
    getEqualityMatcher?: (attributeType: OBJECT_IDENTIFIER) => EqualityMatcher | undefined,
    attributeValueIndexer: AttributeValueIndexer = defaultAttributeValueIndexer,
): AAASubsetResult {
    const supersetTrie = new GeneralNameTrie<AAAAttrItem[]>();
    for (const s of superset) {
        const existing = supersetTrie.getValue(s.holderDomain);
        if (existing) {
            for (const attribute of s.attributes) {
                existing.push(attribute);
            }
        } else if (!supersetTrie.setValue(s.holderDomain, [...s.attributes])) {
            return {
                isSubset: false,
                reason: "invalidHolderDomain",
                holderDomain: s.holderDomain,
            };
        }
    }

    for (const s of subset) {
        const result = checkIfHolderDomainIsImproperSubset(
            supersetTrie,
            s,
            getEqualityMatcher,
            attributeValueIndexer,
        );
        if (!result.isSubset) {
            return result;
        }
    }

    // None of the `subset` items were a superset of the purported `superset`,
    // meaning that the purported `subset` is indeed an improper subset.
    return AAA_IS_SUBSET;
}

export default aaaIsImproperSubset;
