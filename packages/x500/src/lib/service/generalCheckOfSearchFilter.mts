import type { DotDelimitedOidString } from "@wildboar/asn1";
import type { SearchRule } from "../modules/ServiceAdministration/SearchRule.ta.mjs";
import type { RequestAttribute } from "../modules/ServiceAdministration/RequestAttribute.ta.mjs";
import { SearchArgumentData } from "../modules/DirectoryAbstractService/SearchArgumentData.ta.mjs";
import { SearchControlOptions_useSubset } from "../modules/DirectoryAbstractService/SearchControlOptions.ta.mjs";
import { ObjectIdentifier, TRUE_BIT } from "@wildboar/asn1";
import type { ContextProfile } from "../modules/ServiceAdministration/ContextProfile.ta.mjs";
import { getAttributeTypeNegationFromFilter } from "./getAttributeTypeNegationFromFilter.mjs";
import { getRequiredAttributesFromAttributeCombination } from "./getRequiredAttributesFromAttributeCombination.mjs";
import { checkAttributeCombination } from "./checkAttributeCombination.mjs";
import { checkForDisallowedSearchValues } from "./checkForDisallowedSearchValues.mjs";
import { checkForDisallowedContexts } from "./checkForDisallowedContexts.mjs";
import { type AttributeCombination } from "../modules/ServiceAdministration/AttributeCombination.ta.mjs";
import { type FilterItem } from "../modules/DirectoryAbstractService/FilterItem.ta.mjs";
import type { AttributeType } from "../modules/InformationFramework/AttributeType.ta.mjs";
import { getRequestAttributeProfile } from "./getRequestAttributeProfile.mjs";
import { getEffectiveControlsFromSearchRule } from "./getEffectiveControlsFromSearchRule.mjs";
import { normalizeFilter } from "./normalizeFilter.mjs";

/**
 * The internal state of `generalCheckOfSearchFilter()`.
 * The properties of this interface take their names from the notification
 * attribute types defined in
 * [ITU Recommendation X.520 (2019)](https://www.itu.int/rec/T-REC-X.520/en).
 *
 * @see {@link generalCheckOfSearchFilter}
 */
export interface SearchRuleGeneralCheckState {

    /**
     * Attribute types that were not permitted by the `inputAttributeTypes`
     * component of the governing search rule.
     */
    searchAttributeViolations: AttributeType[],

    /**
     * Attribute types that were only present negated.
     */
    attributeNegationViolations: AttributeType[],

    /**
     * Attributes that were required by the governing search rule, but not
     * provided in the search filter.
     */
    missingSearchAttributes: AttributeType[],

    /**
     * Attribute combinations that were violated by the search filter.
     */
    searchAttributeCombinationViolations: AttributeCombination[],

    /**
     * Filter items that contained value assertions that were not permitted by
     * the governing search rule.
     */
    searchValuesDisallowed: FilterItem[],

    /**
     * A set of string-form context type object identifiers that were not
     * permitted, but present in the search filter.
     */
    searchContextViolations: Set<DotDelimitedOidString>,

    /**
     * Attribute types that appeared more than once in
     * `inputAttributeTypes`. X.501 §16.10.2.a allows only one
     * `RequestAttribute` per type in a search-rule.
     */
    duplicateRequestAttributes: AttributeType[],

}

/**
 * @summary The "General check of search filter" procedure described in X.511
 * @description
 *
 * This function is an implementation of the procedure described in
 * [ITU Recommendation X.511 (2019)](https://www.itu.int/rec/T-REC-X.511/en),
 * Section 15.1. After the X.501 §16.10.2 default-filter check, later steps
 * run on a filter rewritten with the safe equivalences from
 * [ITU Recommendation X.501 (2019)](https://www.itu.int/rec/T-REC-X.501/en)
 * Annex Q (see {@link normalizeFilter}).
 *
 * @param ctx The context object
 * @param search The unsigned search argument data
 * @param rule The governing search rule
 * @param getAttributeTypeChainOIDs The attribute's ancestors, nearest first;
 *  the iterator may also include the asserted attribute type itself
 * @returns A tuple containing the step this function failed on, followed by the
 *  function's internal state, in that order. The first value will be 0 if no
 *  steps failed. It will be 16102 if requested attribute types are empty and
 *  the filter is not the default `and:{}` (or omitted), or 161021 if the
 *  search-rule lists the same request attribute type more than once, per
 *  ITU-T Recommendation X.501, Section 16.10.2.
 *
 * @function
 * @see {@link SearchRuleGeneralCheckState}
 */
export function generalCheckOfSearchFilter(
    search: SearchArgumentData,
    rule: SearchRule,
    getAttributeTypeChainOIDs: (oid: ObjectIdentifier) => IterableIterator<AttributeType>,
): [number, SearchRuleGeneralCheckState] {
    const state: SearchRuleGeneralCheckState = {
        searchAttributeViolations: [],
        attributeNegationViolations: [],
        missingSearchAttributes: [],
        searchAttributeCombinationViolations: [],
        searchValuesDisallowed: [],
        searchContextViolations: new Set(),
        duplicateRequestAttributes: [],
    };
    const effective_controls = getEffectiveControlsFromSearchRule(
        rule,
        search.hierarchySelections,
        search.searchControlOptions,
        search.serviceControls?.options,
    );
    const use_subset = effective_controls.search[SearchControlOptions_useSubset] === TRUE_BIT;
    // X.501, Section 16.10.9: if imposedSubset is present and useSubset is not
    // set, imposedSubset replaces the requested subset and allowedSubset is ignored.
    const check_allowed_subset = (rule.imposedSubset === undefined) || use_subset;
    const subset = search.subset ?? SearchArgumentData._default_value_for_subset;
    const subset_is_disallowed = check_allowed_subset
        && !!rule.allowedSubset
        && (rule.allowedSubset[Number(subset)] !== TRUE_BIT);
    // X.501, Section 16.10.2: absent input profiles skip only attribute checks,
    // not the independent allowedSubset restriction.
    if (!rule.inputAttributeTypes) {
        return [subset_is_disallowed ? 6 : 0, state];
    }
    const raw_filter = search.extendedFilter ?? search.filter;
    // In the interest of virtuous intolerance, do not normalize this filter
    // just to check if it is a tautological representation of the default
    // filter (e.g. `not:not:and:{}`).
    const isDefaultFilter = !raw_filter
        || (("and" in raw_filter) && (raw_filter.and.length === 0)); // and:{}
    // This behavior is specified in X.501, Section 16.10.2.
    if ((rule.inputAttributeTypes.length === 0) && !isDefaultFilter) {
        return [16102, state];
    }
    const permitted_attrs: Map<DotDelimitedOidString, RequestAttribute> = new Map();
    const seen_duplicate_types: Set<DotDelimitedOidString> = new Set();
    for (const attr of rule.inputAttributeTypes) {
        const key = attr.attributeType.toString();
        if (permitted_attrs.has(key)) {
            if (seen_duplicate_types.has(key)) {
                continue;
            }
            seen_duplicate_types.add(key);
            state.duplicateRequestAttributes.push(attr.attributeType);
            continue;
        }
        permitted_attrs.set(key, attr);
    }
    // X.501 §16.10.2.a: there can only be one RequestAttribute per type.
    if (state.duplicateRequestAttributes.length > 0) {
        return [161021, state];
    }
    // X.501 §16.5 / Annex Q: remaining search-rule checks apply to the filter
    // after safe rewrites (push NOTs to the leaves, flatten nested AND/OR).
    const filter = raw_filter ? normalizeFilter(raw_filter) : undefined;
    const negation_by_attr_type: Map<DotDelimitedOidString, [boolean, boolean]> = new Map();
    getAttributeTypeNegationFromFilter(filter ?? { and: [] }, true, negation_by_attr_type);

    const required_attrs: Set<DotDelimitedOidString> = new Set();
    if (rule.attributeCombination) {
        getRequiredAttributesFromAttributeCombination(rule.attributeCombination, true, required_attrs);
    }

    // Index the resolved profiles by the types actually asserted, including subtypes.
    const applicable_profiles: Map<DotDelimitedOidString, RequestAttribute> = new Map();
    // Steps 1 and 2
    for (const [attr, [was_non_negated, was_negated]] of negation_by_attr_type.entries()) {
        const oid = ObjectIdentifier.fromString(attr);
        const profile = getRequestAttributeProfile(oid, permitted_attrs, getAttributeTypeChainOIDs);
        if (!profile) {
            state.searchAttributeViolations.push(oid);
            continue;
        }
        applicable_profiles.set(attr, profile);
        // X.511 §15.1 step 2 and X.501 §16.10.2.a / §16.12: an attribute type
        // that appears in the filter must also be effectively present, so it
        // must not be represented only by negated filter items. Step 1 already
        // excluded types with no request-attribute-profile, so this applies to
        // permitted (input) types only.
        const was_only_negated = was_negated && !was_non_negated;
        if (was_only_negated) {
            state.attributeNegationViolations.push(oid);
            continue;
        }
        was_non_negated && required_attrs.delete(attr);
    }

    // Step 3
    // If attribute combo is defined AND it is not the default value.
    if (rule.attributeCombination && !(
        ("and" in rule.attributeCombination)
        && (rule.attributeCombination.and.length === 0)
    )) {
        state.missingSearchAttributes.push(...Array
            .from(required_attrs.values()) // Some of these were deleted above.
            .map((s) => ObjectIdentifier.fromString(s)));

        if (filter) {
            checkAttributeCombination(
                filter,
                rule.attributeCombination,
                true,
                state.searchAttributeCombinationViolations
            );
        }
    }

    // Step 4
    // This step, and in fact this whole procedure, does NOT check for
    // selected values. That is done in another procedure.
    const zero_select_values_attrs: Map<DotDelimitedOidString, boolean> = new Map();
    for (const [attribute_type, attr] of applicable_profiles) {
        if (attr.selectedValues && (attr.selectedValues.length === 0)) {
            zero_select_values_attrs.set(attribute_type, !!attr.contexts);
        }
    }
    if (filter && zero_select_values_attrs.size > 0) {
        checkForDisallowedSearchValues(filter, zero_select_values_attrs, state.searchValuesDisallowed);
    }

    const attrs_with_contexts: Map<DotDelimitedOidString, Map<DotDelimitedOidString, ContextProfile>> = new Map();
    for (const [attribute_type, attr] of applicable_profiles) {
        if (attr.contexts) {
            const context_map: Map<DotDelimitedOidString, ContextProfile> = new Map();
            for (const context of attr.contexts) {
                context_map.set(context.contextType.toString(), context);
            }
            attrs_with_contexts.set(attribute_type, context_map);
        }
    }

    // Step 5
    if (filter && attrs_with_contexts.size > 0) {
        checkForDisallowedContexts(filter, attrs_with_contexts, state.searchContextViolations);
    }

    if (state.searchAttributeViolations.length > 0) {
        return [1, state]; // id-pr-searchAttributeViolation & serviceType & attributeTypeList
    }
    if (state.attributeNegationViolations.length > 0) {
        return [2, state]; // id-pr-attributeNegationViolation & serviceType & attributeTypeList
    }
    if (state.missingSearchAttributes.length > 0) {
        return [3, state]; // id-pr-missingSearchAttribute & serviceType & attributeTypeList
    }
    if (state.searchAttributeCombinationViolations.length > 0) {
        return [3, state]; // id-pr-searchAttributeCombinationViolation & serviceType & attributeCombinations
    }
    if (state.searchValuesDisallowed.length > 0) {
        return [4, state]; // id-pr-searchValueNotAllowed & serviceType & filterItem
    }
    if (state.searchContextViolations.size > 0) {
        return [5, state]; // id-pr-searchContextViolation & serviceType & contextTypeList
    }

    if (subset_is_disallowed) {
        return [6, state]; // id-pr-searchSubsetViolation & serviceType
    }

    return [0, state];
}
