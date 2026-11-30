import type {
    Filter,
} from "../modules/DirectoryAbstractService/Filter.ta.mjs";
import type {
    FilterItem,
} from "../modules/DirectoryAbstractService/FilterItem.ta.mjs";
import type {
    AttributeValueAssertion,
} from "../modules/InformationFramework/AttributeValueAssertion.ta.mjs";
import type {
    ContextAssertion,
} from "../modules/InformationFramework/ContextAssertion.ta.mjs";
import type {
    AttributeType,
} from "../modules/InformationFramework/AttributeType.ta.mjs";
import type {
    AttributeValue,
} from "../modules/InformationFramework/AttributeValue.ta.mjs";
import type {
    AttributeTypeAssertion,
} from "../modules/InformationFramework/AttributeTypeAssertion.ta.mjs";
import type {
    MatchingRuleAssertion,
} from "../modules/DirectoryAbstractService/MatchingRuleAssertion.ta.mjs";
import {
    Attribute,
} from "../modules/InformationFramework/Attribute.ta.mjs";
import type {
    Attribute_valuesWithContext_Item,
} from "../modules/InformationFramework/Attribute-valuesWithContext-Item.ta.mjs";
import {
    EntryInformation,
} from "../modules/DirectoryAbstractService/EntryInformation.ta.mjs";
import type {
    FilterItem_substrings,
} from "../modules/DirectoryAbstractService/FilterItem-substrings.ta.mjs";
import type { ASN1Element, DotDelimitedOidString, OBJECT_IDENTIFIER } from "@wildboar/asn1";
import type {
    FilterItem_substrings_strings_Item,
} from "../modules/DirectoryAbstractService/FilterItem-substrings-strings-Item.ta.mjs";
import {
    MATCH_FLAG_APPROXIMATE,
    MATCH_FLAG_CONSTANT_TIME,
    MATCH_FLAG_DEBUG,
    MATCH_FLAG_HIGH_WORK_BUDGET,
    MATCH_FLAG_ORDERING_GREATER,
    MATCH_FLAG_ORDERING_OR_EQUAL,
    MATCH_FLAG_USED_FOR_NAME,
    type ContextMatcher,
    type Matcher,
    type MatchFlags,
} from "../types/matching.mjs";
import evaluateContextAssertion from "./evaluateContextAssertion.mjs";
import { id_mr_nullMatch } from "../modules/SelectedAttributeTypes/id-mr-nullMatch.va.mjs";
import { id_mr_approximateStringMatch } from "../modules/SelectedAttributeTypes/id-mr-approximateStringMatch.va.mjs";
import { CannotPerformExactly } from "../errors.mjs";
import type { Context } from "../modules/InformationFramework/Context.ta.mjs";
import getAttributeTypesFromFilterItem from "./getAttributeTypesFromFilterItem.mjs";
import { RequestAttribute } from "../modules/ServiceAdministration/RequestAttribute.ta.mjs";

/**
 * Matched attributes supplied by one family member.
 *
 * `entryIndex` is that member's index in the array passed to
 * {@link evaluateFilter}. `attributes` are the whole attributes from that
 * member whose values contributed to the match. Each attribute keeps its
 * stored type and contains only the values that matched.
 */
export
class MatchedEntryInfo {
    public readonly entryIndex: number;
    public readonly attributes: Attribute[];

    constructor (entryIndex: number, attributes: Attribute[]) {
        this.entryIndex = entryIndex;
        this.attributes = attributes;
    }
}

export
interface EvaluateFilterReturn {
    matched: boolean | undefined;
    /**
     * One {@link MatchedEntryInfo} per family member that supplied matched
     * attributes, when `matchedValuesOnly` is set. Empty when no values were
     * collected. Omitted for results that do not report values, such as a
     * negated item.
     */
    matchedValues?: MatchedEntryInfo[];
    contributingEntries: Set<number>;
}

export
interface EvaluateFilterSettings {
    /**
     * The maximum number of contexts to consider for a single value.
     *
     * @readonly
     * @property
     */
    readonly maxValueContexts?: number;

    /**
     * A function that accepts an attribute type and returns a function
     * that can perform an equality comparison on an asserted value against an
     * attribute value.
     *
     * @readonly
     * @property
     */
    readonly getEqualityMatcher: (attributeType: OBJECT_IDENTIFIER) => Matcher | undefined;

    /**
     * A function that accepts an attribute type and returns a function
     * that can perform a ordering matching on an asserted value against an
     * attribute value.
     *
     * @readonly
     * @property
     */
    readonly getOrderingMatcher: (attributeType: OBJECT_IDENTIFIER) => Matcher | undefined;

    /**
     * A function that accepts an attribute type and returns a function
     * that can perform a substrings matching on an asserted value against an
     * attribute value.
     *
     * @readonly
     * @property
     */
    readonly getSubstringsMatcher: (attributeType: OBJECT_IDENTIFIER) => Matcher | undefined;

    /**
     * A function that accepts an attribute type and returns a function
     * that can perform an approximate matching on an asserted value against an
     * attribute value. When this returns `undefined`, approximate matching
     * falls back to the equality matcher with `MATCH_FLAG_APPROXIMATE`.
     */
    readonly getApproximateMatcher: (attributeType: OBJECT_IDENTIFIER) => Matcher | undefined;

    /**
     * A function that takes a context type object identifier and returns a
     * function that can perform a context matching with an asserted context
     * value and the actual context value.
     *
     * @readonly
     * @property
     */
    readonly getContextMatcher: (contextType: OBJECT_IDENTIFIER) => ContextMatcher | undefined;

    /**
     * A function that takes a context type object identifier and returns a
     * `boolean` that corresponds to the `&absentMatch` field of the context
     * type definition.
     *
     * @readonly
     * @property
     */
    readonly determineAbsentMatch: (contextType: OBJECT_IDENTIFIER) => boolean;

    /**
     * A function that takes a matching rule object identifier and an attribute
     * type object identifier and returns `true` if the attribute type is
     * compatible with the identified matching rule and `false` if it is not.
     *
     * @readonly
     * @property
     */
    readonly isMatchingRuleCompatibleWithAttributeType: (mr: OBJECT_IDENTIFIER, at: OBJECT_IDENTIFIER) => boolean;

    /**
     * A function that accepts two attribute types, one for an attribute
     * and one for a potential parent attribute type. This function returns a
     * `boolean` indicating whether the attribute type is a subtype of `parent`.
     *
     * WARNING: This MUST also return `true` if the types are equal.
     *
     * @readonly
     * @property
     */
    readonly isAttributeSubtype: (attributeType: OBJECT_IDENTIFIER, parentType: OBJECT_IDENTIFIER) => boolean;

    /**
     * A function that accepts an attribute type and returns an array of object
     * identifiers of all attribute types that are friends. If the
     * `dontMatchFriends` option is used, this should always return an empty
     * array.
     *
     * @readonly
     * @property
     */
    readonly getFriends?: (attributeType: OBJECT_IDENTIFIER) => OBJECT_IDENTIFIER[];

    /**
     * A function that accepts an attribute description and optionally an
     * attribute value. If only an attribute type is supplied, this function
     * returns a `boolean` indicating whether the user is permitted to filter
     * on that attribute type. If the attribute value is supplied as well, this
     * function returns a `boolean` indicating whether the user is permitted to
     * filter on that attribute type and value.
     *
     * @readonly
     * @property
     */
    readonly permittedToMatch: (attributeType: OBJECT_IDENTIFIER, value?: AttributeValue) => boolean;

    /**
     * Referenced in ITU Recommendation X.511, Section 7.8.2.g, this option
     * determines whether the filter should return UNDEFINED or throw an error
     * if none of the matching rules specified in a `FilterItem.extensibleMatch`
     * can be understood or if none are compatible with the specified attribute
     * type.
     *
     * @readonly
     * @property
     */
    readonly performExactly?: boolean;

    /**
     * Referenced in ITU Recommendation X.511, Section 11.2.2, this option
     * determines whether the filter should only return values that contributed
     * to a match for attribute types that contributed to the match.
     * (Unrelated attribute types or attribute types that did not match are not
     * affected by this option.)
     *
     * Within this implementation, this option matters for performance: it
     * determines whether this function bails out as soon as it finds a match
     * for a given filter item. If this option is set, every attribute of
     * interest is evaluated so that each whole matched attribute can be
     * returned.
     *
     * @readonly
     * @property
     */
    readonly matchedValuesOnly?: boolean;

    /**
     * Referenced in ITU Recommendation X.511, Section 11.2.2, this option
     * determines whether the filter should include values from the
     * distinguished name.
     *
     * @readonly
     * @property
     */
    readonly dnAttribute?: boolean;

    /**
     * Referenced in ITU Recommendation X.501 (2019), Section 16.10.2, this is
     * an index of request attribute profiles by the string-form object
     * identifier of the attribute type. This is primarily used for its
     * `defaultValues` property, which fills in values for attribute types if
     * not present in the entry.
     *
     * @readonly
     * @property
     */
    readonly requestAttributes?: Map<DotDelimitedOidString, RequestAttribute>;

    /**
     * A function that determines whether an entry possesses the specified
     * object class, used to evaluate `entryType` on items in
     * `RequestAttribute.defaultValues`.
     *
     * Entries passed to {@link evaluateFilter} are not guaranteed to contain
     * all of their attributes (including `objectClass`), so this callback
     * provides authoritative object class membership rather than inspecting
     * entry attributes.
     *
     * When evaluating a multi-member family grouping, this callback is called
     * with each member entry and its index in `family`; an `entryType` applies
     * if any member has that object class. Returning `undefined`, throwing, or
     * omitting this callback treats `entryType` membership as unknown, which
     * evaluates to `undefined` if the scoped default values could match or are
     * indeterminate, and `false` if they definitely do not match.
     *
     * @readonly
     * @property
     */
    readonly entryHasObjectClass?: (
        objectClass: OBJECT_IDENTIFIER,
        entry: EntryInformation,
        entryIndex: number,
    ) => boolean | undefined;

    /**
     * Referenced in ITU-T Recommendation X.511, Section 11.2.2
     * (`checkOverspecified` / `overspecFilter`), when a `Set<Filter>` is
     * provided, every `Filter` node (`item`, `and`, `or`, or `not`) that
     * evaluates to `true` for the evaluated entry (or family) is added to this
     * set by object reference.
     *
     * Tracking whole `Filter` nodes (rather than only `FilterItem` leaves)
     * distinguishes whether compound combinations (`and`, `or`, `not`)
     * actually succeeded as a whole, even when their individual leaf items
     * matched separate entries.
     *
     * Supply the same `Set<Filter>` across all candidate entries in a search
     * scope; if the search returns zero results, pass the original `Filter`
     * and this set to `getOverspecFilter` to construct the `overspecFilter`.
     *
     * When this property is provided, `and` subfilters do not short-circuit on
     * `false` so that remaining subfilters can still be evaluated and recorded.
     *
     * @readonly
     * @property
     */
    readonly matchedFilters?: Set<Filter>;

    /**
     * Bitmask of {@link MatchFlags} forwarded to underlying matchers and
     * context evaluation, and also respected by filter evaluation itself:
     *
     * - `MATCH_FLAG_CONSTANT_TIME`: evaluates all subfilters in `and`/`or`
     *   nodes, all family members, all candidate attributes, and all context
     *   assertions without data-dependent early returns, in addition to
     *   enabling constant-time matching in downstream matchers.
     * - `MATCH_FLAG_DEBUG`: logs unusual code paths (caught matcher/context
     *   errors, missing/incompatible matchers, iteration/depth limits,
     *   unrecognized filter alternatives, and stripped disallowed flags) to
     *   `stderr` via `console.error`, in addition to enabling debug logging
     *   in downstream matchers.
     * - `MATCH_FLAG_HIGH_WORK_BUDGET`: raises the default `maxValueContexts`
     *   loop limit from 100 to 1000 when `maxValueContexts` is omitted, and
     *   is forwarded to matchers and context evaluation. (It does **not**
     *   raise `recursionTTL`, which guards against call-stack overflow.)
     * - Other shared operational flags (such as
     *   `MATCH_FLAG_READ_ASSERTION_CACHE`, `MATCH_FLAG_WRITE_ASSERTION_CACHE`,
     *   `MATCH_FLAG_ASSERTION_NORMALIZED`, `MATCH_FLAG_VALUE_NORMALIZED`,
     *   `MATCH_FLAG_ASSERTION_VALIDATED`, `MATCH_FLAG_VALUE_VALIDATED`) are
     *   forwarded directly to matchers.
     *
     * Item-semantic and name-only flags (`MATCH_FLAG_USED_FOR_NAME`,
     * `MATCH_FLAG_ORDERING_GREATER`, `MATCH_FLAG_ORDERING_OR_EQUAL`,
     * `MATCH_FLAG_APPROXIMATE`) as well as the upper 16 bits (`0xFFFF0000`,
     * reserved for private per-matching-rule usage) are stripped and ignored.
     *
     * @readonly
     * @property
     */
    readonly matchFlags?: MatchFlags;
}

type AnyFunction = (...args: any[]) => any;

// Default maximum number of filter nodes on one recursive path, including the root.
const MAX_FILTER_DEPTH = 128;

/**
 * Shared operational flags permitted in `EvaluateFilterSettings.matchFlags`.
 * Clears the upper 16 bits (reserved for private per-matching-rule flags) as
 * well as the four name/item-semantic flags owned by individual match sites.
 */
const ALLOWED_FILTER_MATCH_FLAGS: MatchFlags = 0xFFFF & ~(
    MATCH_FLAG_USED_FOR_NAME
    | MATCH_FLAG_ORDERING_GREATER
    | MATCH_FLAG_ORDERING_OR_EQUAL
    | MATCH_FLAG_APPROXIMATE
);

/**
 * Clear private upper-16-bit flags and item/name-semantic flags from a
 * caller-supplied `matchFlags` bitmask.
 *
 * @internal
 */
export
function sanitizeFilterMatchFlags (matchFlags: MatchFlags | undefined): MatchFlags {
    return (matchFlags ?? 0) & ALLOWED_FILTER_MATCH_FLAGS;
}

/**
 * Emit a debug message to stderr if `MATCH_FLAG_DEBUG` is enabled and the
 * caller supplied any disallowed semantic or private (upper-16-bit) flag bits.
 *
 * @internal
 */
export
function warnIfDisallowedMatchFlags (
    rawFlags: MatchFlags | undefined,
    baseFlags: MatchFlags,
    caller: string = "evaluateFilter",
): void {
    if (
        rawFlags
        && (baseFlags & MATCH_FLAG_DEBUG)
        && ((rawFlags & ~ALLOWED_FILTER_MATCH_FLAGS) !== 0)
    ) {
        const stripped = ((rawFlags & ~ALLOWED_FILTER_MATCH_FLAGS) >>> 0).toString(16);
        console.error(
            `@wildboar/x500: debug: ${caller}: ignoring disallowed or private matchFlags bits (0x${stripped})`,
        );
    }
}

function handleErrors (
    matcher: AnyFunction | undefined,
    debug: boolean = false,
    label?: string,
): AnyFunction | undefined {
    if (!matcher) {
        return undefined;
    }
    return (...args: any[]): any => {
        try {
            const result = matcher(...args);
            if (result === undefined) {
                return undefined;
            }
            if (typeof result === "number" && Number.isNaN(result)) {
                if (debug) {
                    console.error(
                        `@wildboar/x500: debug: evaluateFilter: matcher returned NaN${label ? ` for ${label}` : ""}`,
                    );
                }
                return undefined;
            }
            return result;
        } catch (e) {
            if (debug) {
                console.error(
                    `@wildboar/x500: debug: evaluateFilter: matcher threw error${label ? ` for ${label}` : ""}: ${e}`,
                );
            }
            return undefined;
        }
    };
}

export
function getAttributesFromEntry (entry: EntryInformation, dnAttributes: boolean = false): Attribute[] {
    return [
        ...(entry
            .information
            ?.map((info): Attribute | undefined => (("attribute" in info) ? info.attribute : undefined))
            .filter((attr: Attribute | undefined): attr is Attribute => !!attr) ?? []),
        ...(dnAttributes
            ? entry.name.rdnSequence.flatMap((rdn) => rdn.flatMap((atav) => new Attribute(
                atav.type_,
                [
                    atav.value,
                ],
                undefined,
            )))
            : []),
    ];
}

const NO_CONTEXTS: readonly Context[] = [];

/**
 * Cache of whether any value of an Attribute already satisfied a
 * ContextAssertion via X.501 §8.9.2.4 (a) or (b). Keyed by object identity
 * of the Attribute and the ContextAssertion so each pair is scanned once.
 */
type DirectContextMatchCache = WeakMap<Attribute, Map<ContextAssertion, boolean | undefined>>;

/** A context evaluation error means that selection is uncertain, not FALSE. */
function contextAssertionMatches (
    ca: ContextAssertion,
    contexts: readonly Context[],
    options: EvaluateFilterSettings,
    baseFlags: MatchFlags,
): Context | boolean | null | undefined {
    try {
        return evaluateContextAssertion(
            ca,
            contexts,
            options.getContextMatcher,
            options.determineAbsentMatch,
            options.getEqualityMatcher,
            baseFlags,
        );
    } catch (e) {
        if (baseFlags & MATCH_FLAG_DEBUG) {
            console.error(
                `@wildboar/x500: debug: evaluateFilter: context assertion evaluation error for context type ${ca.contextType.toString()}: ${e}`,
            );
        }
        return undefined;
    }
}

/**
 * Whether **any** value of `attribute` already satisfies `ca` via
 * X.501 §8.9.2.4 (a) or (b). Used only to decide whether fallback (c) is
 * still available. Stops at the first such value unless
 * `MATCH_FLAG_CONSTANT_TIME` is set. Results are cached on `(attribute, ca)`
 * so a later value of the same attribute does not repeat the sibling scan.
 */
function attributeHasDirectContextMatch (
    attribute: Attribute,
    ca: ContextAssertion,
    options: EvaluateFilterSettings,
    cache: DirectContextMatchCache,
    baseFlags: MatchFlags,
): boolean | undefined {
    let byAssertion = cache.get(attribute);
    if (!byAssertion) {
        byAssertion = new Map();
        cache.set(attribute, byAssertion);
    } else if (byAssertion.has(ca)) {
        return byAssertion.get(ca);
    }
    const constantTime = Boolean(baseFlags & MATCH_FLAG_CONSTANT_TIME);
    let directMatched = false;
    let indeterminate = false;
    if (attribute.values.length > 0) {
        // With no contexts, the assertion is governed by the context type's
        // absentMatch setting; the encoded attribute values are not examined.
        const result = contextAssertionMatches(ca, NO_CONTEXTS, options, baseFlags);
        if (result) {
            directMatched = true;
            if (!constantTime) {
                byAssertion.set(ca, true);
                return true;
            }
        } else if (result === undefined) {
            indeterminate = true;
        }
    }
    for (const vwc of attribute.valuesWithContext ?? []) {
        const result = contextAssertionMatches(ca, vwc.contextList, options, baseFlags);
        if (result) {
            directMatched = true;
            if (!constantTime) {
                byAssertion.set(ca, true);
                return true;
            }
        } else if (result === undefined) {
            indeterminate = true;
        }
    }
    const matched = directMatched ? true : (indeterminate ? undefined : false);
    byAssertion.set(ca, matched);
    return matched;
}

/**
 * Whether **one** attribute value, whose contexts are `valueContexts`,
 * satisfies every selected context assertion.
 *
 * `attribute` is the containing Attribute. It is not the subject of the
 * match; fallback (c) is defined in terms of the *other* values of that
 * same attribute, so the sibling scan needs the whole Attribute.
 * `directMatchCache` memoizes that sibling scan per `(attribute, assertion)`.
 */
function valueSatisfiesSelectedContexts (
    selectedContexts: ContextAssertion[] | undefined,
    valueContexts: readonly Context[],
    attribute: Attribute,
    options: EvaluateFilterSettings,
    directMatchCache: DirectContextMatchCache,
    baseFlags: MatchFlags,
): boolean | undefined {
    if (!selectedContexts) {
        return true;
    }
    const constantTime = Boolean(baseFlags & MATCH_FLAG_CONSTANT_TIME);
    const debug = Boolean(baseFlags & MATCH_FLAG_DEBUG);
    const max = options.maxValueContexts ?? ((baseFlags & MATCH_FLAG_HIGH_WORK_BUDGET) ? 1000 : 100);
    const tooManyContexts = selectedContexts.length > max;
    const assertionsOutnumberContexts = selectedContexts.length > valueContexts.length;
    if (!constantTime && tooManyContexts && assertionsOutnumberContexts) {
        if (debug) {
            console.error(
                `@wildboar/x500: debug: evaluateFilter: selectedContexts count (${selectedContexts.length}) exceeds maxValueContexts (${max})`,
            );
        }
        /* Since all of them have to match, there are too many of them to match,
        and the number of assertions outnumbers of the number of contexts that
        even could possibly match (assuming the assertions match 1:1 to
        contexts), we just give up immediately and return `undefined`. */
        return undefined;
    }
    let failed = false;
    let indeterminate = false;
    for (let i = 0; i < selectedContexts.length; i++) {
        if (i >= max) {
            if (debug) {
                console.error(
                    `@wildboar/x500: debug: evaluateFilter: exceeded maxValueContexts (${max}) while evaluating selectedContexts`,
                );
            }
            /* Denial-of-service handling: this is handled here rather than
            before the loop ever runs so we can return an explicit `FALSE` if
            we determine that a context definitely does not match. In other
            words, we still try matching to have a chance to return `FALSE`. */
            return failed ? false : undefined;
        }
        const ca = selectedContexts[i];
        // (a) stored context of this type matches, or (b) no context of this type.
        const directMatch = contextAssertionMatches(ca, valueContexts, options, baseFlags);
        if (directMatch) {
            continue;
        }
        // If this value has no fallback of this type, do not consult siblings.
        const hasFallback = (directMatch === null);
        // X.501 §8.9.2.4 (c): fallback applies only if **none** of the
        // attribute's values already satisfied the assertion via (a) or (b).
        if (hasFallback) {
            const siblingMatch = attributeHasDirectContextMatch(
                attribute,
                ca,
                options,
                directMatchCache,
                baseFlags,
            );
            if (siblingMatch === false) {
                continue;
            }
            if (siblingMatch === undefined) {
                indeterminate = true;
                continue;
            }
        }
        if (directMatch === false || directMatch === null) {
            if (!constantTime) {
                return false;
            }
            failed = true;
            continue;
        }
        // Continue checking: a definite FALSE assertion dominates UNDEFINED.
        indeterminate = true;
    }
    if (failed) {
        return false;
    }
    return indeterminate ? undefined : true;
}

type FilterAssertion = ASN1Element | FilterItem_substrings_strings_Item[];

/**
 * Adopt the attribute the matcher filled in. Nothing was collected when that
 * attribute is empty. An empty `valuesWithContext` is omitted so a
 * values-only result has the same shape as a stored attribute.
 */
function takeMatchedAttribute (collected: Attribute): Attribute | undefined {
    if (collected.isEmpty()) {
        return undefined;
    }
    if (collected.valuesWithContext?.length) {
        return collected;
    }
    return new Attribute(collected.type_, collected.values);
}

interface AttributeValuesAccumulator {
    readonly type_: AttributeType;
    values?: Set<ASN1Element>;
    valuesWithContext?: Set<Attribute_valuesWithContext_Item>;
}

/**
 * @summary Lazily promoted accumulator entry for matched values of one attribute type.
 * @description
 * - {@link Attribute}: Only one matched `Attribute` of this type has been encountered so far.
 *   It is kept as-is to avoid allocating `Set`s unless another attribute of the same type is merged.
 * - {@link AttributeValuesAccumulator}: Two or more matched `Attribute`s of this type have been
 *   combined; plain and/or contextual values are deduplicated by reference in lazily allocated `Set`s.
 * @internal
 * @author Gemini 4 Neon
 */
type AccumulatedAttribute = Attribute | AttributeValuesAccumulator;

/**
 * @summary Lazily promoted accumulator entry for matched attributes of one family member.
 * @description
 * - {@link MatchedEntryInfo}: Only one `MatchedEntryInfo` for this `entryIndex` has been
 *   encountered so far. It is kept as-is to avoid allocating a per-attribute-type `Map` unless
 *   another match for the same family member is merged.
 * - `Map<DotDelimitedOidString, AccumulatedAttribute>`: Two or more `MatchedEntryInfo`s for this
 *   `entryIndex` have been combined, indexing that member's matched attributes by dot-delimited
 *   attribute type OID.
 * @internal
 * @author Gemini 4 Neon
 */
type AccumulatedEntry = MatchedEntryInfo | Map<DotDelimitedOidString, AccumulatedAttribute>;

/**
 * @summary Deduplicate plain and contextual values within a single {@link Attribute} by reference.
 * @param attr The matched attribute whose value lists may contain duplicate object references.
 * @returns The original `attr` if no duplicate references were present, or a new {@link Attribute}
 *  with duplicate plain and contextual value references removed.
 * @function
 * @internal
 * @author Gemini 4 Neon
 */
function deduplicateSingleAttribute (attr: Attribute): Attribute {
    const vals = attr.values;
    const vwcs = attr.valuesWithContext;
    const hasManyVals = vals.length > 1;
    const hasManyVwcs = (vwcs?.length ?? 0) > 1;
    if (!hasManyVals && !hasManyVwcs) {
        return attr;
    }
    let dedupedVals = vals;
    let changed = false;
    if (hasManyVals) {
        const set = new Set(vals);
        if (set.size !== vals.length) {
            dedupedVals = Array.from(set);
            changed = true;
        }
    }
    let dedupedVwcs = vwcs;
    if (hasManyVwcs) {
        const set = new Set(vwcs);
        if (set.size !== vwcs!.length) {
            dedupedVwcs = Array.from(set);
            changed = true;
        }
    }
    if (!changed) {
        return attr;
    }
    return dedupedVwcs?.length
        ? new Attribute(attr.type_, dedupedVals, dedupedVwcs)
        : new Attribute(attr.type_, dedupedVals);
}

/**
 * @summary Append an attribute's plain and contextual values into a reference-deduplicating accumulator.
 * @param acc The target accumulator for a single attribute type.
 * @param attr The matched attribute whose values should be merged into `acc`.
 * @returns Nothing.
 * @function
 * @internal
 * @author Gemini 4 Neon
 */
function addValuesToAccumulator (
    acc: AttributeValuesAccumulator,
    attr: Attribute,
): void {
    if (attr.values.length > 0) {
        let values = acc.values;
        if (!values) {
            values = new Set();
            acc.values = values;
        }
        for (const v of attr.values) {
            values.add(v);
        }
    }
    if (attr.valuesWithContext?.length) {
        let vwcs = acc.valuesWithContext;
        if (!vwcs) {
            vwcs = new Set();
            acc.valuesWithContext = vwcs;
        }
        for (const vwc of attr.valuesWithContext) {
            vwcs.add(vwc);
        }
    }
}

/**
 * @summary Merge a matched {@link Attribute} into a per-type map, lazily promoting to sets on collision.
 * @param byType Map keyed by dot-delimited attribute type OID holding either a single {@link Attribute}
 *  or an {@link AttributeValuesAccumulator}.
 * @param attr The matched attribute to insert or merge.
 * @returns Nothing.
 * @function
 * @internal
 * @author Gemini 4 Neon
 */
function addAttributeToAccumulator (
    byType: Map<DotDelimitedOidString, AccumulatedAttribute>,
    attr: Attribute,
): void {
    const key = attr.type_.toString();
    const existing = byType.get(key);
    if (!existing) {
        byType.set(key, attr);
        return;
    }
    if (existing instanceof Attribute) {
        const acc: AttributeValuesAccumulator = {
            type_: existing.type_,
            values: existing.values.length > 0 ? new Set(existing.values) : undefined,
            valuesWithContext: existing.valuesWithContext?.length
                ? new Set(existing.valuesWithContext)
                : undefined,
        };
        addValuesToAccumulator(acc, attr);
        byType.set(key, acc);
        return;
    }
    addValuesToAccumulator(existing, attr);
}

/**
 * @summary Materialize a per-type accumulator map into deduplicated {@link Attribute} instances.
 * @param byType Map of accumulated attributes keyed by dot-delimited attribute type OID.
 * @returns An array of non-empty, reference-deduplicated {@link Attribute} instances with empty
 *  `valuesWithContext` omitted.
 * @function
 * @internal
 * @author Gemini 4 Neon
 */
function finalizeAccumulatedAttributes (
    byType: Map<DotDelimitedOidString, AccumulatedAttribute>,
): Attribute[] {
    const result: Attribute[] = [];
    for (const entry of byType.values()) {
        if (entry instanceof Attribute) {
            if (!entry.isEmpty()) {
                result.push(deduplicateSingleAttribute(entry));
            }
            continue;
        }
        const hasValues = (entry.values?.size ?? 0) > 0;
        const hasVwcs = (entry.valuesWithContext?.size ?? 0) > 0;
        if (!hasValues && !hasVwcs) {
            continue;
        }
        const values = hasValues ? Array.from(entry.values!) : [];
        result.push(
            hasVwcs
                ? new Attribute(entry.type_, values, Array.from(entry.valuesWithContext!))
                : new Attribute(entry.type_, values),
        );
    }
    return result;
}

/**
 * @summary Merge matched attributes of the same type and deduplicate their plain and contextual values by reference.
 * @param attributes Matched attributes collected for a single entry.
 * @returns An array containing at most one {@link Attribute} per attribute type, with duplicate
 *  plain and contextual value references removed.
 * @function
 * @internal
 * @author Gemini 4 Neon
 */
function deduplicateMatchedAttributes (attributes: Attribute[]): Attribute[] {
    if (attributes.length === 0) {
        return attributes;
    }
    if (attributes.length === 1) {
        const deduped = deduplicateSingleAttribute(attributes[0]);
        return deduped === attributes[0] ? attributes : [deduped];
    }
    const byType = new Map<DotDelimitedOidString, AccumulatedAttribute>();
    for (const attr of attributes) {
        addAttributeToAccumulator(byType, attr);
    }
    return finalizeAccumulatedAttributes(byType);
}

/**
 * @summary Merge matched entries by `entryIndex` and deduplicate their attributes and values by reference in a single pass.
 * @param infos Raw {@link MatchedEntryInfo} items collected during {@link evaluateFilter} traversal.
 * @returns An array containing at most one {@link MatchedEntryInfo} per family member, with each
 *  member's attributes merged by type and values deduplicated by object identity.
 * @function
 * @internal
 * @author Gemini 4 Neon
 */
function deduplicateMatchedEntryInfos (infos: MatchedEntryInfo[]): MatchedEntryInfo[] {
    if (infos.length === 0) {
        return infos;
    }
    if (infos.length === 1) {
        const info = infos[0];
        const deduped = deduplicateMatchedAttributes(info.attributes);
        return deduped === info.attributes ? infos : [new MatchedEntryInfo(info.entryIndex, deduped)];
    }
    const byEntry = new Map<number, AccumulatedEntry>();
    for (const info of infos) {
        const existing = byEntry.get(info.entryIndex);
        if (!existing) {
            byEntry.set(info.entryIndex, info);
            continue;
        }
        if (existing instanceof MatchedEntryInfo) {
            const byType = new Map<DotDelimitedOidString, AccumulatedAttribute>();
            for (const attr of existing.attributes) {
                addAttributeToAccumulator(byType, attr);
            }
            for (const attr of info.attributes) {
                addAttributeToAccumulator(byType, attr);
            }
            byEntry.set(info.entryIndex, byType);
            continue;
        }
        for (const attr of info.attributes) {
            addAttributeToAccumulator(existing, attr);
        }
    }
    const result: MatchedEntryInfo[] = [];
    for (const [entryIndex, entry] of byEntry.entries()) {
        if (entry instanceof MatchedEntryInfo) {
            const deduped = deduplicateMatchedAttributes(entry.attributes);
            if (deduped.length > 0) {
                result.push(
                    deduped === entry.attributes
                        ? entry
                        : new MatchedEntryInfo(entryIndex, deduped),
                );
            }
            continue;
        }
        const attributes = finalizeAccumulatedAttributes(entry);
        if (attributes.length > 0) {
            result.push(new MatchedEntryInfo(entryIndex, attributes));
        }
    }
    return result;
}

/**
 * Select permitted values before value matching. An attribute value assertion
 * applies only to values satisfying all selected context assertions. Plain
 * values share one context check; fallback always consults the original
 * attribute, including denied and non-matching siblings.
 *
 * Context errors are kept separately: these values cannot establish TRUE,
 * but a possible value match on them can make the result UNDEFINED.
 */
function selectAttributeValues (
    attribute: Attribute,
    options: EvaluateFilterSettings,
    selectedContexts: ContextAssertion[] | undefined,
    directMatchCache: DirectContextMatchCache,
    baseFlags: MatchFlags,
): { selected: Attribute; indeterminate?: Attribute } {
    const permitted = new Attribute(
        attribute.type_,
        attribute.values.filter((value) => options.permittedToMatch(attribute.type_, value)),
        attribute.valuesWithContext?.filter((vwc) => options.permittedToMatch(attribute.type_, vwc.value)),
    );
    if (!selectedContexts?.length || permitted.isEmpty()) {
        return { selected: permitted };
    }
    let selectedValues = permitted.values;
    let indeterminate: Attribute | undefined;
    if (permitted.values.length > 0) {
        // We still have to check this for context-less values, due to absent
        // match settings.
        const result = valueSatisfiesSelectedContexts(
            selectedContexts,
            NO_CONTEXTS,
            attribute,
            options,
            directMatchCache,
            baseFlags,
        );
        if (!result) {
            selectedValues = [];
            if (result === undefined) {
                indeterminate = new Attribute(attribute.type_, permitted.values, []);
            }
        }
    }
    const selected = new Attribute(attribute.type_, selectedValues, []);
    for (const vwc of permitted.valuesWithContext ?? []) {
        const result = valueSatisfiesSelectedContexts(
            selectedContexts,
            vwc.contextList,
            attribute,
            options,
            directMatchCache,
            baseFlags,
        );
        if (result === true) {
            selected.valuesWithContext!.push(vwc);
        } else if (result === undefined) {
            indeterminate ??= new Attribute(attribute.type_, [], []);
            indeterminate.valuesWithContext!.push(vwc);
        }
    }
    return { selected, indeterminate };
}

/**
 * Match selected values as a batch, decoding/preparing the assertion once.
 * Collect whole attributes only when requested, so normal matching can stop
 * at TRUE. `matcher` is wrapped by `handleErrors` to return UNDEFINED on
 * errors. An absent `matchedValues` array suppresses output collection, even
 * with `matchedValuesOnly`, for defaults that are never returned to the caller.
 */
function matchAttribute (
    matcher: Matcher,
    assertion: FilterAssertion,
    attribute: Attribute,
    options: EvaluateFilterSettings,
    matchedValues: Attribute[] | undefined,
    flags: number = 0,
    selectedContexts?: ContextAssertion[],
    directMatchCache: DirectContextMatchCache = new WeakMap(),
    baseFlags: MatchFlags = sanitizeFilterMatchFlags(options.matchFlags),
): boolean | undefined {
    const { selected, indeterminate } = selectAttributeValues(
        attribute,
        options,
        selectedContexts,
        directMatchCache,
        baseFlags,
    );
    const constantTime = Boolean(flags & MATCH_FLAG_CONSTANT_TIME);
    let result: boolean | undefined = false;
    // Empty/entirely denied or context-rejected attributes are FALSE. Do not
    // call a matcher whose empty-input result might instead be UNDEFINED.
    if (!selected.isEmpty()) {
        if (options.matchedValuesOnly && matchedValues) {
            // An empty valuesWithContext array asks the matcher to keep
            // contexts on the values it records.
            const valueMatches = new Attribute(attribute.type_, [], []);
            result = matcher(assertion, selected, options.getEqualityMatcher, flags, valueMatches);
            if (result === true) {
                const matched = takeMatchedAttribute(valueMatches);
                if (matched) {
                    matchedValues.push(matched);
                }
            }
        } else {
            result = matcher(assertion, selected, options.getEqualityMatcher, flags);
        }
    }
    if (!indeterminate) {
        return result;
    }
    if (result !== false) {
        if (constantTime && !indeterminate.isEmpty()) {
            matcher(assertion, indeterminate, options.getEqualityMatcher, flags);
        }
        return result;
    }
    // No selected value matched. Uncertain context selection can only make
    // the result UNDEFINED, never TRUE; a definite value non-match stays FALSE.
    const uncertainMatch = matcher(assertion, indeterminate, options.getEqualityMatcher, flags);
    return uncertainMatch === false ? false : undefined;
}

function assertedContexts (ava: AttributeValueAssertion): ContextAssertion[] | undefined {
    return (ava.assertedContexts && ("selectedContexts" in ava.assertedContexts))
        ? ava.assertedContexts.selectedContexts
        : undefined;
}

/**
 * The ordering and approximate flags select which rule is applied. A
 * substrings item is recognized by its `strings` sequence rather than a flag.
 */
function matcherForItem (
    type_: AttributeType,
    assertion: FilterAssertion,
    options: EvaluateFilterSettings,
    flags: number,
): Matcher | undefined {
    if (Array.isArray(assertion)) {
        return options.getSubstringsMatcher(type_);
    }
    if (flags & (MATCH_FLAG_ORDERING_GREATER | MATCH_FLAG_ORDERING_OR_EQUAL)) {
        return options.getOrderingMatcher(type_);
    }
    if (flags & MATCH_FLAG_APPROXIMATE) {
        // X.511 7.8.2: an unsupported approximate rule uses the equality
        // rule, still with MATCH_FLAG_APPROXIMATE, never raw encoding equality.
        return options.getApproximateMatcher(type_) ?? options.getEqualityMatcher(type_);
    }
    return options.getEqualityMatcher(type_);
}

/**
 * Look up the governing `RequestAttribute` profile for an asserted `type_` per
 * ITU-T Rec. X.501 (2019), Sections 16.6 and 16.10.2:
 * - First check for a direct profile for `type_`.
 * - Otherwise, check for a supertype profile with `includeSubtypes: TRUE`,
 *   preferring the most specific supertype if multiple supertypes match.
 * - Friend attributes do not inherit or supply `RequestAttribute` profiles
 *   (X.501 Section 8.7).
 */
function findRequestAttributeProfile (
    type_: AttributeType,
    reqAttrs: Map<DotDelimitedOidString, RequestAttribute>,
    options: EvaluateFilterSettings,
): RequestAttribute | undefined {
    const direct = reqAttrs.get(type_.toString());
    if (direct) {
        return direct;
    }
    let best: RequestAttribute | undefined;
    for (const candidate of reqAttrs.values()) {
        if (candidate.attributeType.isEqualTo(type_)) {
            return candidate;
        }
        if (
            !candidate.includeSubtypes
            || !options.isAttributeSubtype(type_, candidate.attributeType)
        ) {
            continue;
        }
        if (
            !best
            || (
                options.isAttributeSubtype(candidate.attributeType, best.attributeType)
                && !options.isAttributeSubtype(best.attributeType, candidate.attributeType)
            )
        ) {
            best = candidate;
        }
    }
    return best;
}

function familyHasObjectClass (
    entryType: OBJECT_IDENTIFIER,
    familyMembers: readonly EntryInformation[],
    options: EvaluateFilterSettings,
    baseFlags: MatchFlags,
): boolean | undefined {
    const check = options.entryHasObjectClass;
    if (!check) {
        return undefined;
    }
    const constantTime = Boolean(baseFlags & MATCH_FLAG_CONSTANT_TIME);
    const debug = Boolean(baseFlags & MATCH_FLAG_DEBUG);
    let matched = false;
    let indeterminate = false;
    for (let i = 0; i < familyMembers.length; i++) {
        let hasClass: boolean | undefined;
        try {
            hasClass = check(entryType, familyMembers[i], i);
        } catch (e) {
            if (debug) {
                console.error(
                    `@wildboar/x500: debug: evaluateFilter: entryHasObjectClass threw error for object class ${entryType.toString()}: ${e}`,
                );
            }
            hasClass = undefined;
        }
        if (hasClass === true) {
            matched = true;
            if (!constantTime) {
                return true;
            }
        } else if (hasClass === undefined) {
            indeterminate = true;
        }
    }
    if (matched) {
        return true;
    }
    return indeterminate ? undefined : false;
}

function evaluateProfileDefaults (
    profile: RequestAttribute,
    matcher: Matcher,
    assertion: FilterAssertion,
    options: EvaluateFilterSettings,
    flags: number,
    familyMembers: readonly EntryInformation[],
    baseFlags: MatchFlags,
): boolean | undefined {
    if (!profile.defaultValues) {
        return false;
    }
    if (profile.defaultValues.length === 0) {
        // X.501 §16.10.2.d: an empty defaultValues sequence takes all possible values.
        return true;
    }
    const constantTime = Boolean(baseFlags & MATCH_FLAG_CONSTANT_TIME);
    const applicableValues: AttributeValue[] = [];
    let uncertainValues: AttributeValue[] | undefined;
    for (const dv of profile.defaultValues) {
        if (dv.values.length === 0) {
            continue;
        }
        if (!dv.entryType) {
            for (const v of dv.values) {
                applicableValues.push(v);
            }
            continue;
        }
        const hasClass = familyHasObjectClass(dv.entryType, familyMembers, options, baseFlags);
        if (hasClass === true) {
            for (const v of dv.values) {
                applicableValues.push(v);
            }
        } else if (hasClass === undefined) {
            uncertainValues ??= [];
            for (const v of dv.values) {
                uncertainValues.push(v);
            }
        }
    }
    let result: boolean | undefined = false;
    if (applicableValues.length > 0) {
        result = matchAttribute(
            matcher,
            assertion,
            new Attribute(profile.attributeType, applicableValues),
            options,
            undefined,
            flags,
            undefined,
            undefined,
            baseFlags,
        );
    }
    if (!uncertainValues?.length) {
        return result;
    }
    if (result !== false) {
        if (constantTime) {
            matchAttribute(
                matcher,
                assertion,
                new Attribute(profile.attributeType, uncertainValues),
                options,
                undefined,
                flags,
                undefined,
                undefined,
                baseFlags,
            );
        }
        return result;
    }
    // No applicable default matched. Uncertain entryType membership can only
    // make the result UNDEFINED, never TRUE; a definite value non-match stays FALSE.
    const uncertainMatch = matchAttribute(
        matcher,
        assertion,
        new Attribute(profile.attributeType, uncertainValues),
        options,
        undefined,
        flags,
        undefined,
        undefined,
        baseFlags,
    );
    return uncertainMatch === false ? false : undefined;
}

type FilterItemEvalMode = "all" | "stored" | "defaults";

/**
 * Evaluate an equality, ordering, substrings, or approximate filter item.
 *
 * `flags` is what distinguishes the element assertions:
 * `lessOrEqual` sets `MATCH_FLAG_ORDERING_OR_EQUAL`, `greaterOrEqual` also
 * sets `MATCH_FLAG_ORDERING_GREATER`, and `approximateMatch` sets
 * `MATCH_FLAG_APPROXIMATE`. Equality passes no flags. A substrings item
 * passes its `strings` sequence as `assertion`.
 *
 * Substrings items have no asserted contexts. Request-attribute defaults
 * apply only when the attribute is absent, never to replace stored values
 * that fail to match.
 */
function evaluateFilterAssertion (
    type_: AttributeType,
    assertion: FilterAssertion,
    entry: EntryInformation,
    options: EvaluateFilterSettings,
    flags: number,
    selectedContexts?: ContextAssertion[],
    mode: FilterItemEvalMode = "all",
    collectMatchedValues: boolean = Boolean(options.matchedValuesOnly),
    deduplicate: boolean = true,
    familyMembers: readonly EntryInformation[] = [entry],
    baseFlags: MatchFlags = sanitizeFilterMatchFlags(options.matchFlags),
): Attribute[] | boolean | undefined {
    const effectiveFlags = baseFlags | flags;
    const constantTime = Boolean(baseFlags & MATCH_FLAG_CONSTANT_TIME);
    const debug = Boolean(baseFlags & MATCH_FLAG_DEBUG);
    let indeterminate = false;
    const rawMatcher = matcherForItem(type_, assertion, options, flags);
    const matcher: Matcher | undefined = handleErrors(rawMatcher, debug, `attribute type ${type_.toString()}`);
    // X.511 7.8.2: an unavailable matching rule makes the item UNDEFINED,
    // even if the presented and stored encodings happen to be identical.
    if (!matcher) {
        if (debug) {
            console.error(
                `@wildboar/x500: debug: evaluateFilter: no matcher found for attribute type ${type_.toString()}`,
            );
        }
        return undefined;
    }
    // A substrings item names one attribute type. Denying that type is
    // UNDEFINED, so NOT cannot turn the denial into a match.
    if (Array.isArray(assertion) && !options.permittedToMatch(type_)) {
        return undefined;
    }
    const attributes = getAttributesFromEntry(entry, options.dnAttribute);
    const friendTypes: OBJECT_IDENTIFIER[] = [
        type_,
        ...(options.getFriends?.(type_) ?? []),
    ];
    const relevantAttributes = attributes
        .filter((attr): boolean => friendTypes.some((f) => options.isAttributeSubtype(attr.type_, f)));
    const matchedValues: Attribute[] | undefined = collectMatchedValues ? [] : undefined;
    let matched = false;
    const substrings = Array.isArray(assertion);
    if (mode !== "defaults") {
        const directMatchCache: DirectContextMatchCache = new WeakMap();
        for (const attr of relevantAttributes) {
            // Substrings checks permission per value. The other items also
            // require permission on the stored attribute type.
            if (!substrings && !options.permittedToMatch(attr.type_)) {
                continue;
            }
            const result = matchAttribute(
                matcher,
                assertion,
                attr,
                options,
                matchedValues,
                effectiveFlags,
                selectedContexts,
                directMatchCache,
                baseFlags,
            );
            indeterminate ||= result === undefined;
            if (result === true) {
                matched = true;
                if (!collectMatchedValues && !constantTime) {
                    return true;
                }
            }
        }
        if (matched && !constantTime) {
            if (!matchedValues?.length) {
                return true;
            }
            return deduplicate ? deduplicateMatchedAttributes(matchedValues) : matchedValues;
        }
    }
    // Determine presence before value permissions and context selection:
    // an unusable stored attribute of `type_` (or subtype) is still present
    // and cannot use defaults, whereas a non-matching friend attribute does
    // not count as presence of `type_` (X.501 §16.10.2.d, X.511 §7.8.2).
    if (
        (mode !== "stored")
        && (!matched || constantTime)
        && options?.requestAttributes?.size
        && !attributes.some((attr) => options.isAttributeSubtype(attr.type_, type_))
    ) {
        const profile = findRequestAttributeProfile(type_, options.requestAttributes, options);
        if (profile && (substrings || options.permittedToMatch(profile.attributeType))) {
            const result = evaluateProfileDefaults(
                profile,
                matcher,
                assertion,
                options,
                effectiveFlags,
                familyMembers,
                baseFlags,
            );
            if (!matched) {
                indeterminate ||= result === undefined;
                if (result === true) {
                    // No matched values are returned intentionally, since these are defaults.
                    return true;
                }
            }
        }
    }
    if (matched) {
        if (!matchedValues?.length) {
            return true;
        }
        return deduplicate ? deduplicateMatchedAttributes(matchedValues) : matchedValues;
    }
    return indeterminate ? undefined : [];
}

export
function evaluateEquality (
    ava: AttributeValueAssertion,
    entry: EntryInformation,
    options: EvaluateFilterSettings,
    mode: FilterItemEvalMode = "all",
): Attribute[] | boolean | undefined {
    const baseFlags = sanitizeFilterMatchFlags(options.matchFlags);
    warnIfDisallowedMatchFlags(options.matchFlags, baseFlags, "evaluateEquality");
    return evaluateFilterAssertion(
        ava.type_,
        ava.assertion,
        entry,
        options,
        0,
        assertedContexts(ava),
        mode,
        Boolean(options.matchedValuesOnly),
        true,
        [entry],
        baseFlags,
    );
}

export
function evaluateApprox (
    ava: AttributeValueAssertion,
    entry: EntryInformation,
    options: EvaluateFilterSettings,
    mode: FilterItemEvalMode = "all",
): Attribute[] | boolean | undefined {
    const baseFlags = sanitizeFilterMatchFlags(options.matchFlags);
    warnIfDisallowedMatchFlags(options.matchFlags, baseFlags, "evaluateApprox");
    return evaluateFilterAssertion(
        ava.type_,
        ava.assertion,
        entry,
        options,
        MATCH_FLAG_APPROXIMATE,
        assertedContexts(ava),
        mode,
        Boolean(options.matchedValuesOnly),
        true,
        [entry],
        baseFlags,
    );
}

export
function evaluateOrdering (
    gte: boolean,
    ava: AttributeValueAssertion,
    entry: EntryInformation,
    options: EvaluateFilterSettings,
    mode: FilterItemEvalMode = "all",
): Attribute[] | boolean | undefined {
    const baseFlags = sanitizeFilterMatchFlags(options.matchFlags);
    warnIfDisallowedMatchFlags(options.matchFlags, baseFlags, "evaluateOrdering");
    const flags = MATCH_FLAG_ORDERING_OR_EQUAL
        | (gte ? MATCH_FLAG_ORDERING_GREATER : 0);
    return evaluateFilterAssertion(
        ava.type_,
        ava.assertion,
        entry,
        options,
        flags,
        assertedContexts(ava),
        mode,
        Boolean(options.matchedValuesOnly),
        true,
        [entry],
        baseFlags,
    );
}

export
function evaluateSubstring (
    sub: FilterItem_substrings,
    entry: EntryInformation,
    options: EvaluateFilterSettings,
    mode: FilterItemEvalMode = "all",
): Attribute[] | boolean | undefined {
    const baseFlags = sanitizeFilterMatchFlags(options.matchFlags);
    warnIfDisallowedMatchFlags(options.matchFlags, baseFlags, "evaluateSubstring");
    return evaluateFilterAssertion(
        sub.type_,
        sub.strings,
        entry,
        options,
        0,
        undefined,
        mode,
        Boolean(options.matchedValuesOnly),
        true,
        [entry],
        baseFlags,
    );
}

export
function evaluateAttributePresence (
    attributeType: AttributeType,
    entry: EntryInformation,
    options: EvaluateFilterSettings,
): boolean {
    const baseFlags = sanitizeFilterMatchFlags(options.matchFlags);
    warnIfDisallowedMatchFlags(options.matchFlags, baseFlags, "evaluateAttributePresence");
    return evaluateAttributePresenceInternal(attributeType, entry, options, baseFlags);
}

function evaluateAttributePresenceInternal (
    attributeType: AttributeType,
    entry: EntryInformation,
    options: EvaluateFilterSettings,
    baseFlags: MatchFlags,
): boolean {
    const constantTime = Boolean(baseFlags & MATCH_FLAG_CONSTANT_TIME);
    const attributes = getAttributesFromEntry(entry, options.dnAttribute);
    const friendTypes: OBJECT_IDENTIFIER[] = [
        attributeType,
        ...(options.getFriends?.(attributeType) ?? []),
    ];
    let matched = false;
    for (const attr of attributes) {
        if (!friendTypes.some((f) => options.isAttributeSubtype(attr.type_, f))) {
            continue;
        }
        if (options.permittedToMatch(attr.type_)) {
            matched = true;
            if (!constantTime) {
                return true; // The attribute matched and was permitted to match.
            }
        }
    }
    return matched;
}

export
function evaluateMatchingRuleAssertion (
    mra: MatchingRuleAssertion,
    entry: EntryInformation,
    options: EvaluateFilterSettings,
    mode: FilterItemEvalMode = "all",
): Attribute[] | boolean | undefined {
    const baseFlags = sanitizeFilterMatchFlags(options.matchFlags);
    warnIfDisallowedMatchFlags(options.matchFlags, baseFlags, "evaluateMatchingRuleAssertion");
    return evaluateMatchingRuleAssertionInternal(
        mra,
        entry,
        options,
        mode,
        Boolean(options.matchedValuesOnly),
        true,
        [entry],
        baseFlags,
    );
}

/**
 * @summary Internal implementation of {@link evaluateMatchingRuleAssertion} with explicit collection and deduplication controls.
 * @param mra The `MatchingRuleAssertion` to evaluate.
 * @param entry The directory entry against which to evaluate the assertion.
 * @param options Filter evaluation settings and matcher callbacks.
 * @param mode Whether to evaluate stored attributes, default values, or both.
 * @param collectMatchedValues Whether to collect all matched attribute values instead of short-circuiting.
 * @param deduplicate Whether to deduplicate collected attributes before returning; `evaluateFilter`
 *  passes `false` and deduplicates once at the root.
 * @returns Matched {@link Attribute} instances when collecting values, `true` on a value-less match,
 *  an empty array on non-match, or `undefined` when indeterminate.
 * @function
 * @internal
 * @author Gemini 4 Neon
 */
function evaluateMatchingRuleAssertionInternal (
    mra: MatchingRuleAssertion,
    entry: EntryInformation,
    options: EvaluateFilterSettings,
    mode: FilterItemEvalMode,
    collectMatchedValues: boolean,
    deduplicate: boolean,
    familyMembers: readonly EntryInformation[] = [entry],
    baseFlags: MatchFlags = sanitizeFilterMatchFlags(options.matchFlags),
): Attribute[] | boolean | undefined {
    const constantTime = Boolean(baseFlags & MATCH_FLAG_CONSTANT_TIME);
    const debug = Boolean(baseFlags & MATCH_FLAG_DEBUG);
    if (mra.type_ && !options.permittedToMatch(mra.type_)) {
        return undefined;
    }
    if (mra.matchingRule.length !== 1) {
        if (options.performExactly) {
            throw new CannotPerformExactly(
                "FFC8B875-4CE5-4FC8-B84A-2D10D9AC4AA1: CANNOT_PERFORM_EXACTLY_TOO_MANY_MATCHING_RULES: "
                + mra.matchingRule.map((mr) => mr.toString()).join(", ")
            );
        }
        if (debug) {
            console.error(
                `@wildboar/x500: debug: evaluateFilter: extensibleMatch expected exactly 1 matching rule, got ${mra.matchingRule.length}`,
            );
        }
        return undefined; // DSA does not know how to combine rules.
    }
    let indeterminate = false;
    let matcher: Matcher | undefined = (
        options.getEqualityMatcher(mra.matchingRule[0])
        ?? options.getSubstringsMatcher(mra.matchingRule[0])
    );
    if (!matcher) {
        if (options.performExactly) {
            throw new CannotPerformExactly(
                "7F3567B5-59F4-407C-81C5-4AF37D58559A: CANNOT_PERFORM_EXACTLY_UNRECOGNIZED_MATCHING_RULE: "
                + mra.matchingRule[0].toString()
            );
        }
        if (debug) {
            console.error(
                `@wildboar/x500: debug: evaluateFilter: unrecognized extensibleMatch matching rule ${mra.matchingRule[0].toString()}`,
            );
        }
        return undefined;
    }
    const rule = mra.matchingRule[0];
    matcher = handleErrors(matcher, debug, `matching rule ${rule.toString()}`)!;
    // Applicability is required even if the asserted type is absent from the
    // entry, or a friend/subtype would otherwise supply a matching value.
    if (mra.type_ && !options.isMatchingRuleCompatibleWithAttributeType(rule, mra.type_)) {
        if (options.performExactly) {
            throw new CannotPerformExactly(rule.toString());
        }
        if (debug) {
            console.error(
                `@wildboar/x500: debug: evaluateFilter: matching rule ${rule.toString()} is incompatible with attribute type ${mra.type_.toString()}`,
            );
        }
        return undefined;
    }
    /**
     * From ITU Recommendation X.511, Section 11.2.2:
     *
     * > If [dnAttribute is] set, it overrides any possible dnAttribute
     * > specification in extensibleMatch filter items.
     */
    const attributes = getAttributesFromEntry(entry, options.dnAttribute || mra.dnAttributes);
    const friendTypes: OBJECT_IDENTIFIER[] = mra.type_
        ? [
            mra.type_,
            ...(options.getFriends?.(mra.type_) ?? []),
        ]
        : [];
    let incompatibleCandidateFound = false;
    const isCompatibleCandidate = (type: AttributeType): boolean => {
        const compatible = options.isMatchingRuleCompatibleWithAttributeType(rule, type);
        incompatibleCandidateFound ||= !compatible;
        return compatible;
    };
    // X.511 7.8.2: validate each selected attribute's actual type as well as
    // the asserted type, including friends, subtypes, and DN attributes.
    // X.501 16.6: when `type_` is omitted under a governing search-rule,
    // restrict evaluation to attributes represented by a request-attribute-profile.
    const selectedAttributes = mra.type_
        ? attributes
            .filter((attr): boolean => friendTypes.some((f) => options.isAttributeSubtype(attr.type_, f)))
        : options.requestAttributes
            ? attributes
                .filter((attr): boolean => findRequestAttributeProfile(attr.type_, options.requestAttributes!, options) !== undefined)
            : attributes;
    const relevantAttributes = selectedAttributes.filter((attr) => (
        options.permittedToMatch(attr.type_) && isCompatibleCandidate(attr.type_)
    ));
    const matchedValues: Attribute[] | undefined = collectMatchedValues ? [] : undefined;
    let matched = false;
    if (mode !== "defaults") {
        for (const attr of relevantAttributes) {
            const result = matchAttribute(
                matcher,
                mra.matchValue,
                attr,
                options,
                matchedValues,
                baseFlags,
                undefined,
                undefined,
                baseFlags,
            );
            indeterminate ||= result === undefined;
            if (result === true) {
                matched = true;
                if (!collectMatchedValues && !constantTime) {
                    return true;
                }
            }
        }
        if (matched && !constantTime) {
            if (!matchedValues?.length) {
                return true;
            }
            return deduplicate ? deduplicateMatchedAttributes(matchedValues) : matchedValues;
        }
    }

    let defaultMatched = false;
    let compatibleProfileFound = false;
    if (mra.type_) {
        // If the attribute (and its subtypes) is absent from the entry, AND there are request-attribute profiles,
        if (
            options.requestAttributes?.size
            && !attributes.some((attr) => options.isAttributeSubtype(attr.type_, mra.type_!))
        ) {
            const profile = findRequestAttributeProfile(mra.type_, options.requestAttributes, options);
            if (profile && options.permittedToMatch(profile.attributeType)) {
                if (mode === "stored") {
                    if (
                        (profile.defaultValues !== undefined)
                        && options.isMatchingRuleCompatibleWithAttributeType(rule, profile.attributeType)
                    ) {
                        compatibleProfileFound = true;
                    }
                } else if (isCompatibleCandidate(profile.attributeType)) {
                    compatibleProfileFound = true;
                    const result = evaluateProfileDefaults(
                        profile,
                        matcher,
                        mra.matchValue,
                        options,
                        baseFlags,
                        familyMembers,
                        baseFlags,
                    );
                    if (!matched) {
                        indeterminate ||= result === undefined;
                        if (result === true) {
                            defaultMatched = true;
                        }
                    }
                }
            }
        }
    // If the user did not specify a type, but there are request attribute
    // profiles that can supply defaults, check if they are compatible and use
    // them if so.
    } else if (options.requestAttributes) {
        for (const profile of options.requestAttributes.values()) {
            if (
                !options.permittedToMatch(profile.attributeType)
                || !isCompatibleCandidate(profile.attributeType)
            ) {
                continue;
            }
            compatibleProfileFound = true;
            if (mode === "stored") {
                continue;
            }
            const presentInEntry = selectedAttributes.some((attr) => (
                profile.includeSubtypes
                    ? options.isAttributeSubtype(attr.type_, profile.attributeType)
                    : attr.type_.isEqualTo(profile.attributeType)
            ));
            if (presentInEntry) {
                continue;
            }
            const result = evaluateProfileDefaults(
                profile,
                matcher,
                mra.matchValue,
                options,
                baseFlags,
                familyMembers,
                baseFlags,
            );
            if (!matched && !defaultMatched) {
                indeterminate ||= result === undefined;
                if (result === true) {
                    defaultMatched = true;
                    if (!constantTime) {
                        // No matched values are returned intentionally, since these are defaults.
                        return true;
                    }
                }
            }
        }
    }

    if (matched) {
        if (!matchedValues?.length) {
            return true;
        }
        return deduplicate ? deduplicateMatchedAttributes(matchedValues) : matchedValues;
    }
    if (defaultMatched) {
        // No matched values are returned intentionally, since these are defaults.
        return true;
    }

    if (
        // All attributes were filtered out by compatibility or access control
        (relevantAttributes.length === 0)
        // No compatible profile was found
        && !compatibleProfileFound
        // An incompatible candidate was found, or no type was specified
        && (incompatibleCandidateFound || !mra.type_)
    ) {
        if (
            options.performExactly
            && (
                incompatibleCandidateFound
                // Only reachable if all were not permitted to match
                || (selectedAttributes.length > 0)
            )
        ) {
            throw new CannotPerformExactly(
                "01a20d41-27a5-7257-962f-77A363F4630A: CANNOT_PERFORM_EXACTLY_INDETERMINATE: "
                + rule.toString());
        }
        if (debug) {
            console.error(
                `@wildboar/x500: debug: evaluateFilter: extensibleMatch rule ${rule.toString()} had no compatible permitted candidates`,
            );
        }
        return undefined;
    }
    return indeterminate ? undefined : [];
}

export
function evaluateAttributeTypeAssertion (
    ata: AttributeTypeAssertion,
    entry: EntryInformation,
    options: EvaluateFilterSettings,
): Attribute[] | boolean | undefined {
    const baseFlags = sanitizeFilterMatchFlags(options.matchFlags);
    warnIfDisallowedMatchFlags(options.matchFlags, baseFlags, "evaluateAttributeTypeAssertion");
    return evaluateAttributeTypeAssertionInternal(
        ata,
        entry,
        options,
        Boolean(options.matchedValuesOnly),
        true,
        baseFlags,
    );
}

/**
 * @summary Internal implementation of {@link evaluateAttributeTypeAssertion} with explicit collection and deduplication controls.
 * @param ata The `AttributeTypeAssertion` (`contextPresent`) to evaluate.
 * @param entry The directory entry against which to evaluate the assertion.
 * @param options Filter evaluation settings and context matcher callbacks.
 * @param collectMatchedValues Whether to collect all context-matching attribute values instead of short-circuiting.
 * @param deduplicate Whether to deduplicate collected attributes before returning; `evaluateFilter`
 *  passes `false` and deduplicates once at the root.
 * @returns Matched {@link Attribute} instances when collecting values, `true` on a value-less match,
 *  `false` on non-match, or `undefined` when indeterminate.
 * @function
 * @internal
 * @author Gemini 4 Neon
 */
function evaluateAttributeTypeAssertionInternal (
    ata: AttributeTypeAssertion,
    entry: EntryInformation,
    options: EvaluateFilterSettings,
    collectMatchedValues: boolean,
    deduplicate: boolean,
    baseFlags: MatchFlags = sanitizeFilterMatchFlags(options.matchFlags),
): Attribute[] | boolean | undefined {
    const constantTime = Boolean(baseFlags & MATCH_FLAG_CONSTANT_TIME);
    if (!options.permittedToMatch(ata.type_)) {
        return undefined;
    }
    const attributes = getAttributesFromEntry(entry, options.dnAttribute);
    const friendTypes: OBJECT_IDENTIFIER[] = [
        ata.type_,
        ...(options.getFriends?.(ata.type_) ?? []),
    ];
    const relevantAttributes = attributes
        .filter((attr): boolean =>
            options.permittedToMatch(attr.type_)
            && friendTypes.some((f) => options.isAttributeSubtype(attr.type_, f))
        );
    if (relevantAttributes.length === 0) {
        return false;
    }
    const noAssertedContexts = !ata.assertedContexts?.length;
    const matchedValues: Attribute[] | undefined = collectMatchedValues ? [] : undefined;
    let matched = false;
    let sawIndeterminate = false;
    const directMatchCache: DirectContextMatchCache = new WeakMap();
    for (const attr of relevantAttributes) {
        if (noAssertedContexts && attr.isEmpty()) {
            matched = true;
            if (!collectMatchedValues && !constantTime) {
                return true;
            }
            continue;
        }
        const { selected, indeterminate } = selectAttributeValues(
            attr,
            options,
            ata.assertedContexts,
            directMatchCache,
            baseFlags,
        );
        const taken = takeMatchedAttribute(selected);
        if (taken) {
            matched = true;
            if (!collectMatchedValues && !constantTime) {
                return true;
            }
            if (collectMatchedValues) {
                matchedValues!.push(taken);
            }
        }
        sawIndeterminate ||= !!indeterminate && !indeterminate.isEmpty();
    }
    if (matched) {
        if (!matchedValues?.length) {
            return true;
        }
        return deduplicate ? deduplicateMatchedAttributes(matchedValues) : matchedValues;
    }
    return sawIndeterminate ? undefined : false;
}

export
function evaluateFilterItem (
    filterItem: FilterItem,
    entry: EntryInformation,
    options: EvaluateFilterSettings,
    mode: FilterItemEvalMode = "all",
): Attribute[] | boolean | undefined {
    const baseFlags = sanitizeFilterMatchFlags(options.matchFlags);
    warnIfDisallowedMatchFlags(options.matchFlags, baseFlags, "evaluateFilterItem");
    return evaluateFilterItemInternal(
        filterItem,
        entry,
        options,
        mode,
        Boolean(options.matchedValuesOnly),
        true,
        [entry],
        baseFlags,
    );
}

/**
 * @summary Internal implementation of {@link evaluateFilterItem} with explicit collection and deduplication controls.
 * @param filterItem The `FilterItem` to evaluate.
 * @param entry The directory entry against which to evaluate the item.
 * @param options Filter evaluation settings and matcher callbacks.
 * @param mode Whether to evaluate stored attributes, default values, or both.
 * @param collectMatchedValues Whether to collect all matched attribute values instead of short-circuiting.
 * @param deduplicate Whether to deduplicate collected attributes before returning; `evaluateFilter`
 *  passes `false` and deduplicates once at the root.
 * @returns Matched {@link Attribute} instances when collecting values, a boolean match outcome,
 *  an empty array on non-match, or `undefined` when indeterminate.
 * @function
 * @internal
 * @author Gemini 4 Neon
 */
function evaluateFilterItemInternal (
    filterItem: FilterItem,
    entry: EntryInformation,
    options: EvaluateFilterSettings,
    mode: FilterItemEvalMode,
    collectMatchedValues: boolean,
    deduplicate: boolean,
    familyMembers: readonly EntryInformation[] = [entry],
    baseFlags: MatchFlags = sanitizeFilterMatchFlags(options.matchFlags),
): Attribute[] | boolean | undefined {
    if ("equality" in filterItem) {
        const flags = filterItem.equality.type_.isEqualTo(id_mr_approximateStringMatch)
            ? MATCH_FLAG_APPROXIMATE
            : 0;
        return evaluateFilterAssertion(
            filterItem.equality.type_,
            filterItem.equality.assertion,
            entry,
            options,
            flags,
            assertedContexts(filterItem.equality),
            mode,
            collectMatchedValues,
            deduplicate,
            familyMembers,
            baseFlags,
        );
    } else if ("substrings" in filterItem) {
        return evaluateFilterAssertion(
            filterItem.substrings.type_,
            filterItem.substrings.strings,
            entry,
            options,
            0,
            undefined,
            mode,
            collectMatchedValues,
            deduplicate,
            familyMembers,
            baseFlags,
        );
    } else if ("greaterOrEqual" in filterItem) {
        return evaluateFilterAssertion(
            filterItem.greaterOrEqual.type_,
            filterItem.greaterOrEqual.assertion,
            entry,
            options,
            MATCH_FLAG_ORDERING_OR_EQUAL | MATCH_FLAG_ORDERING_GREATER,
            assertedContexts(filterItem.greaterOrEqual),
            mode,
            collectMatchedValues,
            deduplicate,
            familyMembers,
            baseFlags,
        );
    } else if ("lessOrEqual" in filterItem) {
        return evaluateFilterAssertion(
            filterItem.lessOrEqual.type_,
            filterItem.lessOrEqual.assertion,
            entry,
            options,
            MATCH_FLAG_ORDERING_OR_EQUAL,
            assertedContexts(filterItem.lessOrEqual),
            mode,
            collectMatchedValues,
            deduplicate,
            familyMembers,
            baseFlags,
        );
    } else if ("present" in filterItem) {
        return mode === "defaults"
            ? false
            : evaluateAttributePresenceInternal(filterItem.present, entry, options, baseFlags);
    } else if ("approximateMatch" in filterItem) {
        return evaluateFilterAssertion(
            filterItem.approximateMatch.type_,
            filterItem.approximateMatch.assertion,
            entry,
            options,
            MATCH_FLAG_APPROXIMATE,
            assertedContexts(filterItem.approximateMatch),
            mode,
            collectMatchedValues,
            deduplicate,
            familyMembers,
            baseFlags,
        );
    } else if ("extensibleMatch" in filterItem) {
        if (filterItem.extensibleMatch.matchingRule[0]?.isEqualTo(id_mr_nullMatch)) {
            return mode === "defaults" ? false : true;
        }
        return evaluateMatchingRuleAssertionInternal(
            filterItem.extensibleMatch,
            entry,
            options,
            mode,
            collectMatchedValues,
            deduplicate,
            familyMembers,
            baseFlags,
        );
    } else if ("contextPresent" in filterItem) {
        return mode === "defaults"
            ? false
            : evaluateAttributeTypeAssertionInternal(
                filterItem.contextPresent,
                entry,
                options,
                collectMatchedValues,
                deduplicate,
                baseFlags,
            );
    } else {
        if (baseFlags & MATCH_FLAG_DEBUG) {
            console.error("@wildboar/x500: debug: evaluateFilter: unrecognized FilterItem alternative");
        }
        return undefined;
    }
}

/**
 * @summary Implementation of X.500 filtering
 * @description
 *
 * This function filters a group of directory entries that are supposed to
 * represent a subset of the members of a compound entry, or the non-compound
 * entry alone. If multiple entries are supplied, all of their attributes are
 * treated as though they were all merged into a single "pseudo-entry" before
 * matching. In other words, this function will treat all of the entries as a
 * single entry (but still keeps them separate for the sake of tracking which
 * of them supplied matching values and hence "contributed" to the match, per
 * ITU Recommendation X.511 (2016), Section 7.13).
 *
 * `matched` is `true` when the attributes match the filter, `false` when
 * they do not, and `undefined` when it cannot be determined. When
 * `matchedValuesOnly` is set, `matchedValues` contains one
 * {@link MatchedEntryInfo} for each family member that supplied a match.
 * That object carries the member's index and the whole attributes whose
 * values matched. An empty `matchedValues` array means nothing was
 * collected; `matched` is what decides the result. `contributingEntries`
 * records the same members.
 *
 * Features:
 *
 * - Attribute subtyping
 * - `nullMatch`
 * - `performExactly`
 * - `matchedValuesOnly`
 * - `dnAttributes`
 * - Family contribution tracking
 * - `overspecFilter` tracking (`options.matchedFilters`)
 *
 * Though this implementation does not explicitly include support for the
 * `dontMatchFriends` and `noSubtypesMatch` service control options, these can
 * be trivially implemented through the use of the parameters.
 * `dontMatchFriends` can be implemented by simply not including friend
 * attributes in the entry (these can be added after filtering to complete the
 * entry, if needed). `noSubtypesMatch` can be implemented by supplying an
 * `options.isAttributeSubtype()` function that only returns `true` if both
 * object identifiers are equal.
 *
 * NOTE: ITU Recommendation X.511, Section 7.8.2.{b,c,d} does not specify to consider contexts.
 *
 * Evaluation defaults to a limit of 128 nested filter nodes per branch.
 * Exhaustion evaluates to UNDEFINED, including under NOT, rather than treating
 * incomplete evaluation as FALSE. Very large custom limits may exceed the
 * JavaScript runtime's call stack.
 *
 * @param {Filter} filter The filter against which the entry is to be evaluated.
 * @param {EntryInformation[]} family The entries of the family that is to be evaluated by the filter.
 * @param {Object} options An options object containing. Despite the name, this
 *  parameter, and most of its properties, are required.
 * @param {Set} contributingEntries The contributing entries. Do not supply this
 *  argument. Just leave this `undefined`.
 * @param recursionTTL Maximum filter nodes on a recursive path, including the
 *  root. Defaults to MAX_FILTER_DEPTH (128). Non-positive or non-safe-integer
 *  budgets evaluate to UNDEFINED.
 * @returns Whether the family matched, which members contributed, and one
 *  {@link MatchedEntryInfo} per contributing member when `matchedValuesOnly`
 *  is set.
 * @function
 */
export
function evaluateFilter (
    filter: Filter,
    family: EntryInformation[],
    options: EvaluateFilterSettings,
    contributingEntries: Set<number> = new Set(),
    recursionTTL: number = MAX_FILTER_DEPTH,
): EvaluateFilterReturn {
    const baseFlags = sanitizeFilterMatchFlags(options.matchFlags);
    const debug = Boolean(baseFlags & MATCH_FLAG_DEBUG);
    warnIfDisallowedMatchFlags(options.matchFlags, baseFlags, "evaluateFilter");
    if (!Number.isSafeInteger(recursionTTL)) {
        if (debug) {
            console.error(
                `@wildboar/x500: debug: evaluateFilter: invalid recursionTTL (${recursionTTL})`,
            );
        }
        return { matched: undefined, contributingEntries, matchedValues: [] };
    }
    const matchedValuesSink: MatchedEntryInfo[] | undefined = options.matchedValuesOnly
        ? []
        : undefined;
    const result = evaluateFilterAtDepth(
        filter,
        family,
        options,
        contributingEntries,
        recursionTTL,
        matchedValuesSink,
        false,
        baseFlags,
    );
    if (matchedValuesSink && result.matchedValues !== undefined) {
        result.matchedValues = result.matched === true
            ? deduplicateMatchedEntryInfos(matchedValuesSink)
            : [];
    }
    return result;
}

/**
 * @summary Evaluate one filter node, passing a decreasing depth budget to its children.
 * @param filter The current `Filter` node to evaluate.
 * @param family The entries of the family grouping being evaluated.
 * @param options Filter evaluation settings and matcher callbacks.
 * @param contributingEntries Set of family member indices contributing to a match.
 * @param remainingDepth Remaining node depth budget on the current recursive path.
 * @param matchedValuesSink Shared sink for `matchedValuesOnly` collection, or `undefined`
 *  when values should not be collected for this branch.
 * @param speculative Whether an enclosing `and` filter has already resolved to `false`,
 *  meaning this subtree cannot affect the overall match outcome and is only being probed
 *  to populate `options.matchedFilters` (or to maintain constant-time evaluation). When
 *  `true`, this node still computes its own exact three-valued `matched` result (so
 *  compound `and`, `or`, and `not` nodes can be accurately recorded in
 *  `options.matchedFilters`), while `matchedValues` and `contributingEntries` are not
 *  updated, leaf family-member loops stop at the first match unless
 *  `MATCH_FLAG_CONSTANT_TIME` is set, leaf children already in `options.matchedFilters`
 *  are skipped once their parent `and`/`or` result is settled unless
 *  `MATCH_FLAG_CONSTANT_TIME` is set, and `CannotPerformExactly` is suppressed so
 *  `matchedFilters` tracking or constant-time evaluation cannot change whether
 *  `evaluateFilter` returns `false` or throws.
 * @param baseFlags Sanitized matcher flags derived from `options.matchFlags`.
 * @returns Evaluation outcome for this filter node.
 * @function
 * @internal
 */
function evaluateFilterAtDepth (
    filter: Filter,
    family: EntryInformation[],
    options: EvaluateFilterSettings,
    contributingEntries: Set<number>,
    remainingDepth: number,
    matchedValuesSink: MatchedEntryInfo[] | undefined,
    speculative: boolean = false,
    baseFlags: MatchFlags = sanitizeFilterMatchFlags(options.matchFlags),
): EvaluateFilterReturn {
    const constantTime = Boolean(baseFlags & MATCH_FLAG_CONSTANT_TIME);
    const debug = Boolean(baseFlags & MATCH_FLAG_DEBUG);
    if (remainingDepth <= 0) {
        if (debug) {
            console.error("@wildboar/x500: debug: evaluateFilter: recursion depth limit exceeded");
        }
        return { matched: undefined, contributingEntries, matchedValues: [] };
    }
    let subresult_undefined: boolean = false;
    if ("item" in filter) {
        let undefinedResultFound: boolean = false;
        let matched: boolean = false;
        const collectMatchedValues = Boolean(matchedValuesSink);
        for (let i = 0; i < family.length; i++) {
            const member = family[i];
            let result: ReturnType<typeof evaluateFilterItem>;
            try {
                result = evaluateFilterItemInternal(
                    filter.item,
                    member,
                    options,
                    "stored",
                    collectMatchedValues,
                    false,
                    [member],
                    baseFlags,
                );
            } catch (error) {
                if (!speculative && (error instanceof CannotPerformExactly)) {
                    throw error;
                }
                if (debug) {
                    console.error(
                        `@wildboar/x500: debug: evaluateFilter: filter item evaluation error: ${error}`,
                    );
                }
                result = undefined;
            }
            if (result === false) {
                continue;
            }
            if (result === undefined) {
                undefinedResultFound = true;
                continue;
            }
            if ((result === true) || (result.length > 0)) {
                if (!speculative) {
                    contributingEntries.add(i);
                }
                matched = true;
                if (speculative && !constantTime) {
                    break;
                }
            }
            if (matchedValuesSink && Array.isArray(result) && result.length > 0) {
                matchedValuesSink.push(new MatchedEntryInfo(i, result));
            }
        }
        // X.501 §16.10.2.d & X.511 §7.13: evaluate RequestAttribute.defaultValues
        // only when no member of the family grouping holds the attribute, and
        // without marking any member as a contributing entry.
        if ((!matched || constantTime) && (family.length > 0) && options.requestAttributes?.size) {
            const pooledFamily = family.length === 1
                ? family[0]
                : new EntryInformation(
                    { rdnSequence: family.flatMap((m) => m.name.rdnSequence) },
                    true,
                    family.flatMap((m) => m.information ?? []),
                );
            let defaultResult: ReturnType<typeof evaluateFilterItem>;
            try {
                defaultResult = evaluateFilterItemInternal(
                    filter.item,
                    pooledFamily,
                    options,
                    "defaults",
                    false,
                    false,
                    family,
                    baseFlags,
                );
            } catch (error) {
                if (!speculative && !matched && (error instanceof CannotPerformExactly)) {
                    throw error;
                }
                if (debug) {
                    console.error(
                        `@wildboar/x500: debug: evaluateFilter: default value filter item evaluation error: ${error}`,
                    );
                }
                defaultResult = undefined;
            }
            if (!matched) {
                if (defaultResult === undefined) {
                    undefinedResultFound = true;
                } else if ((defaultResult === true) || (Array.isArray(defaultResult) && defaultResult.length > 0)) {
                    matched = true;
                }
            }
        }
        const finalMatched = matched || (undefinedResultFound ? undefined : false);
        if (finalMatched === true) {
            options.matchedFilters?.add(filter);
        }
        return {
            matched: finalMatched,
            contributingEntries,
            matchedValues: [],
        };
    } else if ("and" in filter) {
        const newContributingEntries: Set<number> = new Set();
        /**
         * Rollback bookmark for `matchedValuesSink`. Because all subfilters
         * append directly to the shared sink instead of allocating per-node
         * arrays, truncating `matchedValuesSink.length = checkpoint` discards
         * any values pushed by earlier matching children in O(1) if a later
         * child evaluates to `false` or `undefined`.
         */
        const checkpoint = matchedValuesSink?.length ?? 0;
        let subresult_false: boolean = false;
        for (const subfilter of filter.and) {
            if (
                !constantTime
                && subresult_false
                && ("item" in subfilter)
                && options.matchedFilters?.has(subfilter)
            ) {
                continue;
            }
            const childSpeculative = speculative || subresult_false;
            const result = evaluateFilterAtDepth(
                subfilter,
                family,
                options,
                new Set(),
                remainingDepth - 1,
                (childSpeculative || subresult_undefined) ? undefined : matchedValuesSink,
                childSpeculative,
                baseFlags,
            );
            if (subresult_false) {
                continue;
            }
            if (result.matched === false) {
                if (matchedValuesSink) {
                    matchedValuesSink.length = checkpoint;
                }
                if (!options.matchedFilters && !constantTime) {
                    return {
                        matched: false,
                        contributingEntries,
                        matchedValues: [],
                    };
                }
                subresult_false = true;
                continue;
            }
            if (result.matched === undefined) {
                subresult_undefined = true;
                if (matchedValuesSink) {
                    matchedValuesSink.length = checkpoint;
                }
                continue;
            }
            if (!speculative) {
                for (const ce of result.contributingEntries.values()) {
                    newContributingEntries.add(ce);
                }
            }
        }
        if (subresult_false) {
            return {
                matched: false,
                contributingEntries,
                matchedValues: [],
            };
        }
        if (subresult_undefined) {
            return {
                matched: undefined,
                contributingEntries,
                matchedValues: [],
            };
        }
        options.matchedFilters?.add(filter);
        if (!speculative) {
            for (const ce of contributingEntries.values()) {
                newContributingEntries.add(ce);
            }
        }
        return {
            matched: true,
            contributingEntries: speculative ? contributingEntries : newContributingEntries,
            matchedValues: [],
        };
    } else if ("or" in filter) {
        const newContributingEntries: Set<number> = new Set();
        /**
         * Rollback bookmark for `matchedValuesSink` so that if no branch of
         * this `or` matches, the shared sink is guaranteed to remain at the
         * exact length it had on entry.
         */
        const checkpoint = matchedValuesSink?.length ?? 0;
        let matched: boolean = false;
        /* Unlike with and, we still have to iterate over all subfilters so that
        we can determine if other entries contribute to the match or if other
        values match. */
        for (const subfilter of filter.or) {
            if (
                !constantTime
                && speculative
                && matched
                && ("item" in subfilter)
                && options.matchedFilters?.has(subfilter)
            ) {
                continue;
            }
            const result = evaluateFilterAtDepth(
                subfilter,
                family,
                options,
                new Set(),
                remainingDepth - 1,
                speculative ? undefined : matchedValuesSink,
                speculative,
                baseFlags,
            );
            if (result.matched === false) {
                continue;
            }
            if (result.matched === undefined) {
                subresult_undefined = true;
                continue;
            }
            matched = true;
            if (!speculative) {
                for (const ce of result.contributingEntries.values()) {
                    newContributingEntries.add(ce);
                }
            }
        }
        if (matched) {
            options.matchedFilters?.add(filter);
            if (!speculative) {
                for (const ce of contributingEntries.values()) {
                    newContributingEntries.add(ce);
                }
            }
            return {
                matched: true,
                contributingEntries: speculative ? contributingEntries : newContributingEntries,
                matchedValues: [],
            };
        }
        if (matchedValuesSink) {
            matchedValuesSink.length = checkpoint;
        }
        if (subresult_undefined) {
            return {
                matched: undefined,
                contributingEntries,
                matchedValues: [],
            };
        }
        return {
            matched: false,
            contributingEntries,
            matchedValues: [],
        };
    } else if ("not" in filter) {
        if (
            ("item" in filter.not)
            && ("extensibleMatch" in filter.not.item)
            && (filter.not.item.extensibleMatch.matchingRule[0]?.isEqualTo(id_mr_nullMatch))
        ) {
            options.matchedFilters?.add(filter);
            return {
                matched: true,
                contributingEntries,
            };
        }
        const result = evaluateFilterAtDepth(
            filter.not,
            family,
            options,
            contributingEntries,
            remainingDepth - 1,
            undefined,
            speculative,
            baseFlags,
        );
        if (result.matched === undefined) {
            return {
                matched: undefined,
                contributingEntries,
            };
        }
        /**
         * According to ITU Recommendation X.511 (2016), Section 7.13:
         *
         * > [A family member] also contributes if it holds an attribute of a
         * > given type if a negated filter item for the same type does not
         * > match.
         *
         * That is what the following if-block does.
         */
        if (
            !speculative
            && (result.matched === false)
            && ("item" in filter.not)
        ) {
            const negatedAttributeType = getAttributeTypesFromFilterItem(filter.not.item)[0];
            if (negatedAttributeType) {
                for (let i = 0; i < family.length; i++) {
                    const member = family[i];
                    const attributes = getAttributesFromEntry(member, options.dnAttribute);
                    for (const attr of attributes) {
                        if (attr.type_.isEqualTo(negatedAttributeType)) {
                            contributingEntries.add(i);
                            if (!constantTime) {
                                break;
                            }
                        }
                    }
                }
            }
        }
        const matched = (result.matched === false);
        if (matched) {
            options.matchedFilters?.add(filter);
        }
        return {
            matched,
            contributingEntries,
        };
    } else {
        if (debug) {
            console.error("@wildboar/x500: debug: evaluateFilter: unrecognized Filter alternative");
        }
        return {
            matched: undefined,
            contributingEntries,
        };
    }
}

export default evaluateFilter;
