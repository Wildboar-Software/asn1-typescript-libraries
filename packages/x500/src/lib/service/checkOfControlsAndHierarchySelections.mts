import type { SearchRule } from "../modules/ServiceAdministration/SearchRule.ta.mjs";
import { FALSE_BIT, TRUE_BIT, type BIT_STRING } from "@wildboar/asn1";
import { HierarchySelections_self } from "../modules/DirectoryAbstractService/HierarchySelections.ta.mjs";
import { ControlOptions } from "../modules/ServiceAdministration/ControlOptions.ta.mjs";
import type { HierarchySelections } from "../modules/DirectoryAbstractService/HierarchySelections.ta.mjs";
import type { SearchControlOptions } from "../modules/DirectoryAbstractService/SearchControlOptions.ta.mjs";
import type { ServiceControlOptions } from "../modules/DirectoryAbstractService/ServiceControlOptions.ta.mjs";

/**
 * Operations whose arguments can be validated against a search-rule's
 * `ControlOptions`. ITU-T X.501 (2019), clause 16.10.5, considers only
 * `serviceControls` for Read and Modify Entry.
 */
export type SearchRuleControlsOperation = "search" | "read" | "modifyEntry";

/**
 * @summary Return type of `checkOfControlsAndHierarchySelections()`
 * @interface
 * @see {@link checkOfControlsAndHierarchySelections}
 */
export interface CheckControlsAndHSReturn {

    /**
     * The step of the procedure described in
     * [ITU Recommendation X.511 (2019)](https://www.itu.int/rec/T-REC-X.511/en),
     * clause 15.3, on which controls or hierarchy selection validation failed.
     * This will be `undefined` if there was no failure. Read and Modify Entry
     * only run the service-control check (step 5).
     */
    step_failed?: number;

    /**
     * If successful (`step_failed` is undefined), the effective
     * `hierarchySelection` after the `defaultControls` are applied and after
     * `searchRuleControls` overrides user-supplied bits.
     *
     * If validation failed (`step_failed` is a `number`), the
     * hierarchy selections that failed validation, for use in the
     * `hierarchySelectList` notification attribute.
     *
     * Omitted for Read and Modify Entry, which do not use hierarchy
     * selections.
     */
    hierarchySelectList?: HierarchySelections;

    /**
     * If successful (`step_failed` is undefined), the effective
     * `searchControlOptions` after the `defaultControls` are applied and after
     * `searchRuleControls` overrides user-supplied bits.
     *
     * If validation failed (`step_failed` is a `number`), the search control
     * options that failed validation, for use in the
     * `searchControlOptionsList` notification attribute.
     *
     * Omitted for Read and Modify Entry, which do not use search control
     * options.
     */
    searchControlOptionsList?: SearchControlOptions;

    /**
     * If successful (`step_failed` is undefined), the effective
     * `serviceControlOptions` after the `defaultControls` are applied and after
     * `searchRuleControls` overrides user-supplied bits.
     *
     * If validation failed (`step_failed` is a `number`), the service control
     * options that failed validation, for use in the
     * `serviceControlOptionsList` notification attribute.
     */
    serviceControlOptionsList?: ServiceControlOptions;
}

// NOTE: This is NOT a deviation from the spec.
// X.511 SearchArgumentData.hierarchySelections DEFAULT {self}, and self-only
// is defined as performing no hierarchical selection.
const DEFAULT_HS: BIT_STRING = new Uint8ClampedArray([ TRUE_BIT ]); // Just self

/* At the time of writing, there are only 14 service control options, nine
hierarchy selections, and 11 search control options, so 16 bits is enough for
all three of the following functions. */
const BITS_WE_USE = 16;

function concatenateDefaultBits(
    user_bits: BIT_STRING,
    default_bits: BIT_STRING,
): number {
    let ret: number = 0;
    for (let i = 0; i < BITS_WE_USE; i++) {
        const bit = user_bits[i] ?? default_bits[i] ?? 0;
        if (bit === TRUE_BIT) {
            ret |= 1 << i;
        }
    }
    return ret;
}

function bitsToInt(bits: BIT_STRING): number {
    let ret: number = 0;
    for (let i = 0; i < BITS_WE_USE; i++) {
        if (bits[i] === TRUE_BIT) {
            ret |= 1 << i;
        }
    }
    return ret;
}

function intToBits(int: number): BIT_STRING {
    const ret = new Uint8ClampedArray(BITS_WE_USE);
    for (let i = 0; i < BITS_WE_USE; i++) {
        ret[i] = (int & (1 << i)) ? TRUE_BIT : FALSE_BIT;
    }
    return ret;
}

/**
 * X.501 (2019) 16.10.5 / X.511 (2019) 15.3 step 1: hierarchy selection other
 * than `self` is forbidden when `defaultControls` or its `hierarchyOptions`
 * subcomponent is absent. Any set bit other than `self` counts, including
 * bits added in later editions.
 */
function specifiesHierarchySelectionOtherThanSelf(
    hs: BIT_STRING | undefined,
): boolean {
    if (!hs) {
        return false;
    }
    for (let i = 0; i < hs.length; i++) {
        if (i !== HierarchySelections_self && hs[i] === TRUE_BIT) {
            return true;
        }
    }
    return false;
}

function nonCompliantMandatoryBits(
    concatenated: number,
    defaults: number,
    mandatory: BIT_STRING,
): number {
    const m = bitsToInt(mandatory);
    /* ITU-T X.501 (2019), Section 16.10.5: "The search validation against
    this search-rule fails if the bitstring C&M is not equal to D&M."
    XOR'ing gives you a diff instead of just using ==. */
    return (concatenated & m) ^ (defaults & m);
}

/**
 * @summary Check permitted control options and hierarchy selections.
 * @description
 *
 * This function implements the procedure defined in
 * [ITU Recommendation X.511 (2019)](https://www.itu.int/rec/T-REC-X.511/en),
 * clause 15.3, using the bit-string rules of
 * [ITU Recommendation X.501 (2019)](https://www.itu.int/rec/T-REC-X.501/en),
 * clause 16.10.5. It validates service control options, and for Search also
 * search control options and hierarchy selections, against a governing
 * search-rule. If any validation fails, the step of the X.511 15.3 procedure
 * on which validation failed is returned along with additional information
 * that can be used to construct notification attributes.
 *
 * Control bit strings are passed separately so the same check can be used for
 * Search, Read, and Modify Entry. Per X.501 16.10.5, Read and Modify Entry
 * consider only the `serviceControls` subcomponent.
 *
 * If `defaultControls` is absent, or its `hierarchyOptions` subcomponent is
 * absent, hierarchy selection shall not be used (X.501 16.10.5). A Search
 * that then specifies any hierarchy selection other than `self` fails at
 * X.511 15.3 step 1 (`id-pr-hierarchySelectForbidden`).
 *
 * Callers of Search should pass already-resolved `searchControlOptions`. If
 * that component was absent from the argument, X.511 11.2.2 derives its bits
 * from the corresponding BOOLEAN components (`searchAliases`,
 * `matchedValuesOnly`, `checkOverspecified`) before this check runs.
 *
 * Variable naming within this function is based on the NOTE at the bottom of
 * ITU-T X.501 (2019), Section 16.10.5. C is user-supplied bits concatenated
 * with defaults. D is the default bits. S is the search rule control bits.
 * M is the mandatory bits.
 *
 * @param rule The governing search rule
 * @param user_hs User-supplied hierarchy selections (Search only)
 * @param user_search_opts User-supplied search control options (Search only)
 * @param user_service_opts User-supplied service control options
 * @param operation The operation being validated; defaults to `"search"`
 * @returns An object containing information about what specifically failed
 *  validation, or the effective controls if validation succeeded.
 *
 * @function
 * @see {@link CheckControlsAndHSReturn}
 */
export function checkOfControlsAndHierarchySelections(
    rule: SearchRule,
    user_hs?: HierarchySelections,
    user_search_opts?: SearchControlOptions,
    user_service_opts?: ServiceControlOptions,
    operation: SearchRuleControlsOperation = "search",
): CheckControlsAndHSReturn {
    const is_search = operation === "search";

    // X.511 (2019) 15.3 step 1 / X.501 (2019) 16.10.5:
    // If defaultControls or hierarchyOptions is absent, hierarchy selection
    // shall not be used. A search that specifies anything other than self
    // fails validation. Corresponding hierarchyOptions in mandatoryControls
    // and searchRuleControls are required to be omitted from the search-rule
    // itself (not checked here).
    if (is_search && !rule.defaultControls?.hierarchyOptions) {
        if (specifiesHierarchySelectionOtherThanSelf(user_hs)) {
            return {
                step_failed: 1,
            };
        }
    }

    const c_service_controls: number = concatenateDefaultBits(
        user_service_opts ?? new Uint8ClampedArray(0),
        rule.defaultControls?.serviceControls ?? new Uint8ClampedArray(0),
    );
    const d_service_controls = bitsToInt(rule.defaultControls?.serviceControls
        ?? ControlOptions._default_value_for_serviceControls);

    let c_search_options: number = 0;
    let c_hierarchy_selections: number = 0;
    let d_search_options: number = 0;
    let d_hierarchy_selections: number = 0;

    if (is_search) {
        c_search_options = concatenateDefaultBits(
            user_search_opts ?? new Uint8ClampedArray(0),
            rule.defaultControls?.searchOptions ?? ControlOptions._default_value_for_searchOptions,
        );
        c_hierarchy_selections = concatenateDefaultBits(
            user_hs ?? DEFAULT_HS,
            rule.defaultControls?.hierarchyOptions ?? DEFAULT_HS,
        );
        d_hierarchy_selections = bitsToInt(rule.defaultControls?.hierarchyOptions
            ?? DEFAULT_HS);
        d_search_options = bitsToInt(rule.defaultControls?.searchOptions
            ?? ControlOptions._default_value_for_searchOptions);

        // Step 2
        if (rule.mandatoryControls?.hierarchyOptions) {
            const non_compliant_bits = nonCompliantMandatoryBits(
                c_hierarchy_selections,
                d_hierarchy_selections,
                rule.mandatoryControls.hierarchyOptions,
            );
            if (non_compliant_bits !== 0) {
                return {
                    step_failed: 2,
                    hierarchySelectList: intToBits(non_compliant_bits),
                };
            }
        }

        // Step 3 does not apply, because Meerkat DSA supports all hierarchy
        // selections.
        // Step 4
        if (rule.mandatoryControls?.searchOptions) {
            const non_compliant_bits = nonCompliantMandatoryBits(
                c_search_options,
                d_search_options,
                rule.mandatoryControls.searchOptions,
            );
            if (non_compliant_bits !== 0) {
                return {
                    step_failed: 4,
                    searchControlOptionsList: intToBits(non_compliant_bits),
                };
            }
        }
    }

    // Step 5. X.501 16.10.5: this is the only ControlOptions subcomponent
    // considered for Read and Modify Entry.
    if (rule.mandatoryControls?.serviceControls) {
        const non_compliant_bits = nonCompliantMandatoryBits(
            c_service_controls,
            d_service_controls,
            rule.mandatoryControls.serviceControls,
        );
        if (non_compliant_bits !== 0) {
            return {
                step_failed: 5,
                serviceControlOptionsList: intToBits(non_compliant_bits),
            };
        }
    }

    // Validation is complete. Just calculate the effective controls and return.

    if (!rule.searchRuleControls) {
        if (!is_search) {
            return {
                serviceControlOptionsList: intToBits(c_service_controls),
            };
        }
        return {
            hierarchySelectList: intToBits(c_hierarchy_selections),
            searchControlOptionsList: intToBits(c_search_options),
            serviceControlOptionsList: intToBits(c_service_controls),
        };
    }
    // This code was copied to getEffectiveControlsFromSearchRule.ts.
    const s_service_opts = bitsToInt(rule.searchRuleControls.serviceControls
        ?? ControlOptions._default_value_for_serviceControls);
    const effective_service_opts = (c_service_controls & ~s_service_opts)
        | (d_service_controls & s_service_opts);

    if (!is_search) {
        return {
            serviceControlOptionsList: intToBits(effective_service_opts),
        };
    }

    const s_hierarchy_selections = bitsToInt(rule.searchRuleControls.hierarchyOptions
        ?? DEFAULT_HS);
    const s_search_opts = bitsToInt(rule.searchRuleControls.searchOptions
        ?? ControlOptions._default_value_for_searchOptions);

    const effective_hierarchy_selections = (c_hierarchy_selections & ~s_hierarchy_selections)
        | (d_hierarchy_selections & s_hierarchy_selections);
    const effective_search_opts = (c_search_options & ~s_search_opts)
        | (d_search_options & s_search_opts);

    return {
        hierarchySelectList: intToBits(effective_hierarchy_selections),
        searchControlOptionsList: intToBits(effective_search_opts),
        serviceControlOptionsList: intToBits(effective_service_opts),
    };
}
