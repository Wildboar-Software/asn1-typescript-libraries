import { SearchRule } from "../modules/ServiceAdministration/SearchRule.ta.mjs";
import { TRUE_BIT, type BIT_STRING, ObjectIdentifier, FALSE_BIT } from "@wildboar/asn1";
import { HierarchySelections_children, HierarchySelections_self, HierarchySelections_top } from "../modules/DirectoryAbstractService/HierarchySelections.ta.mjs";
import { SearchControlOptions_checkOverspecified, SearchControlOptions_dnAttribute } from "../modules/DirectoryAbstractService/SearchControlOptions.ta.mjs";
import { ServiceControlOptions_allowWriteableCopy, ServiceControlOptions_manageDSAIT, ServiceControlOptions_dontDereferenceAliases } from "../modules/DirectoryAbstractService/ServiceControlOptions.ta.mjs";
import { ControlOptions } from "../modules/ServiceAdministration/ControlOptions.ta.mjs";
import { checkOfControlsAndHierarchySelections } from "./checkOfControlsAndHierarchySelections.mjs";

const rule_oid = ObjectIdentifier.fromString("1.2.3.4");

const BITS_WE_USE = 16;

function intToBits(int: number): BIT_STRING {
    const ret = new Uint8ClampedArray(BITS_WE_USE);
    for (let i = 0; i < BITS_WE_USE; i++) {
        ret[i] = (int & (1 << i)) ? TRUE_BIT : FALSE_BIT;
    }
    return ret;
}

function createRule(
    default_controls?: ControlOptions,
    mandatory_controls?: ControlOptions,
    search_rule_controls?: ControlOptions,
): SearchRule {
    return new SearchRule(
        1,
        rule_oid,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        default_controls,
        mandatory_controls,
        search_rule_controls,
    );
}

describe("checkOfControlsAndHierarchySelections", () => {
    it("should validate hierarchy selections with no defaults", () => {
        const hs = new Uint8ClampedArray(HierarchySelections_children + 1);
        hs[HierarchySelections_children] = TRUE_BIT;
        const search_co = new Uint8ClampedArray([]);
        const service_co = new Uint8ClampedArray([]);

        // ...except these defaults. For some reason, you have to have
        // defaults defined to use hierarchy selections, per the procedures.
        const default_controls = new ControlOptions(
            undefined, // search_co
            undefined, // service_co
            hs,
        );
        const mandatory_controls = new ControlOptions(
            undefined, // search_co,
            undefined, // service_co,
            hs,
        );
        const rule = createRule(default_controls, mandatory_controls);

        const hs1 = new Uint8ClampedArray(HierarchySelections_children + 1);
        const hs2 = new Uint8ClampedArray(HierarchySelections_children + 1);
        hs2[HierarchySelections_children] = TRUE_BIT;

        const result1 = checkOfControlsAndHierarchySelections(rule, hs1, search_co, service_co);
        expect(result1).toEqual({
            step_failed: 2,
            hierarchySelectList: intToBits(2), // Second bit is children.
        });

        const result2 = checkOfControlsAndHierarchySelections(rule, hs2, search_co, service_co);
        expect(result2).toEqual({
            hierarchySelectList: intToBits(2),
            searchControlOptionsList: intToBits(1),
            serviceControlOptionsList: intToBits(0),
        });
    });

    it("should validate hierarchy selections with defaults", () => {
        const hs = new Uint8ClampedArray(HierarchySelections_children + 1);
        hs[HierarchySelections_children] = TRUE_BIT;
        const search_co = new Uint8ClampedArray([]);
        const service_co = new Uint8ClampedArray([]);

        // ...except these defaults. For some reason, you have to have
        // defaults defined to use hierarchy selections, per the procedures.
        const default_controls = new ControlOptions(
            undefined, // search_co
            undefined, // service_co
            hs,
        );
        const mandatory_controls = new ControlOptions(
            undefined, // search_co,
            undefined, // service_co,
            hs,
        );
        const rule = createRule(default_controls, mandatory_controls);

        // This should pass because the default bits are appended to the user
        // bits, and those default bits satisfy the mandatory bits.
        const hs1 = new Uint8ClampedArray(0);
        const result1 = checkOfControlsAndHierarchySelections(rule, hs1, search_co, service_co);
        expect(result1).toEqual({
            hierarchySelectList: intToBits(2),
            searchControlOptionsList: intToBits(1),
            serviceControlOptionsList: intToBits(0),
        });

        // This should also succeed, because the user bits include the mandatory bit.
        const hs2 = new Uint8ClampedArray(HierarchySelections_top + 1);
        hs2[HierarchySelections_top] = TRUE_BIT;
        hs2[HierarchySelections_children] = TRUE_BIT;
        const result2 = checkOfControlsAndHierarchySelections(rule, hs2, search_co, service_co);
        expect(result2).toEqual({
            hierarchySelectList: intToBits(2 | (1 << HierarchySelections_top)),
            searchControlOptionsList: intToBits(1),
            serviceControlOptionsList: intToBits(0),
        });

        // This should fail because the user bits do not include the mandatory bit.
        const hs3 = new Uint8ClampedArray(HierarchySelections_top + 1);
        hs3[HierarchySelections_top] = TRUE_BIT;
        // hs3[HierarchySelections_children] = TRUE_BIT; (Specifically NOT set for this sub-test.)
        const result3 = checkOfControlsAndHierarchySelections(rule, hs3, search_co, service_co);
        expect(result3).toEqual({
            step_failed: 2,
            hierarchySelectList: intToBits(2), // Second bit is children.
        });
    });

    it("should set effective controls using the searchRuleControls values", () => {
        const hs = new Uint8ClampedArray(HierarchySelections_children + 1);
        hs[HierarchySelections_children] = TRUE_BIT;
        const search_co = new Uint8ClampedArray(SearchControlOptions_dnAttribute + 1);
        search_co[SearchControlOptions_dnAttribute] = TRUE_BIT;
        const service_co = new Uint8ClampedArray(ServiceControlOptions_allowWriteableCopy + 1);
        service_co[ServiceControlOptions_allowWriteableCopy] = TRUE_BIT;
        const default_controls = new ControlOptions(
            service_co, // service_co
            search_co, // search_co
            hs,
        );
        const search_rule_controls = new ControlOptions(
            service_co, // service_co,
            search_co, // search_co,
            hs,
        );
        const rule = createRule(default_controls, undefined, search_rule_controls);

        const user_search_co = new Uint8ClampedArray(SearchControlOptions_checkOverspecified + 1);
        user_search_co[SearchControlOptions_checkOverspecified] = TRUE_BIT;
        const user_service_co = new Uint8ClampedArray(ServiceControlOptions_manageDSAIT + 1);
        user_service_co[ServiceControlOptions_manageDSAIT] = TRUE_BIT;

        const result1 = checkOfControlsAndHierarchySelections(
            rule,
            new Uint8ClampedArray(0),
            user_search_co,
            user_service_co,
        );
        expect(result1).toEqual({
            hierarchySelectList: intToBits(2),
            searchControlOptionsList: intToBits((1 << SearchControlOptions_dnAttribute)
                | (1 << SearchControlOptions_checkOverspecified)),
            serviceControlOptionsList: intToBits((1 << ServiceControlOptions_manageDSAIT)
                | (1 << ServiceControlOptions_allowWriteableCopy)),
        });
    });

    it("fails step 1 when hierarchyOptions is absent and the request selects more than self", () => {
        const rule = createRule();
        const children = new Uint8ClampedArray(HierarchySelections_children + 1);
        children[HierarchySelections_children] = TRUE_BIT;
        expect(checkOfControlsAndHierarchySelections(rule, children)).toEqual({
            step_failed: 1,
        });

        const only_self = new Uint8ClampedArray(HierarchySelections_self + 1);
        only_self[HierarchySelections_self] = TRUE_BIT;
        const ok_self = checkOfControlsAndHierarchySelections(rule, only_self);
        expect(ok_self.step_failed).toBeUndefined();
        expect(ok_self.hierarchySelectList).toEqual(intToBits(1 << HierarchySelections_self));

        const omitted = checkOfControlsAndHierarchySelections(rule);
        expect(omitted.step_failed).toBeUndefined();
        expect(omitted.hierarchySelectList).toEqual(intToBits(1 << HierarchySelections_self));
    });

    it("fails step 1 for unrecognized hierarchy-selection bits other than self", () => {
        const rule = createRule();
        const future_bit = new Uint8ClampedArray(12);
        future_bit[11] = TRUE_BIT;
        expect(checkOfControlsAndHierarchySelections(rule, future_bit)).toEqual({
            step_failed: 1,
        });
    });

    it("does not consider search or hierarchy controls for read and modifyEntry", () => {
        const mandatory_search = new Uint8ClampedArray(SearchControlOptions_dnAttribute + 1);
        mandatory_search[SearchControlOptions_dnAttribute] = TRUE_BIT;
        const default_search = new Uint8ClampedArray(SearchControlOptions_dnAttribute + 1);
        default_search[SearchControlOptions_dnAttribute] = TRUE_BIT;
        const default_service = new Uint8ClampedArray(ServiceControlOptions_dontDereferenceAliases + 1);
        default_service[ServiceControlOptions_dontDereferenceAliases] = TRUE_BIT;
        const mandatory_service = new Uint8ClampedArray(ServiceControlOptions_dontDereferenceAliases + 1);
        mandatory_service[ServiceControlOptions_dontDereferenceAliases] = TRUE_BIT;
        const default_hs = new Uint8ClampedArray(HierarchySelections_children + 1);
        default_hs[HierarchySelections_children] = TRUE_BIT;
        const mandatory_hs = new Uint8ClampedArray(HierarchySelections_children + 1);
        mandatory_hs[HierarchySelections_children] = TRUE_BIT;

        const rule = createRule(
            new ControlOptions(default_service, default_search, default_hs),
            new ControlOptions(mandatory_service, mandatory_search, mandatory_hs),
        );

        const empty_search = new Uint8ClampedArray(SearchControlOptions_dnAttribute + 1);
        const empty_hs = new Uint8ClampedArray(HierarchySelections_top + 1);
        empty_hs[HierarchySelections_top] = TRUE_BIT;
        const empty_service = new Uint8ClampedArray(0);

        const search_result = checkOfControlsAndHierarchySelections(
            rule,
            empty_hs,
            empty_search,
            empty_service,
            "search",
        );
        expect(search_result.step_failed).toBe(2);

        for (const operation of ["read", "modifyEntry"] as const) {
            const result = checkOfControlsAndHierarchySelections(
                rule,
                empty_hs,
                empty_search,
                empty_service,
                operation,
            );
            expect(result).toEqual({
                serviceControlOptionsList: intToBits(1 << ServiceControlOptions_dontDereferenceAliases),
            });
        }
    });

    it("still validates service controls for read and modifyEntry", () => {
        const default_service = new Uint8ClampedArray(ServiceControlOptions_dontDereferenceAliases + 1);
        default_service[ServiceControlOptions_dontDereferenceAliases] = TRUE_BIT;
        const mandatory_service = new Uint8ClampedArray(ServiceControlOptions_dontDereferenceAliases + 1);
        mandatory_service[ServiceControlOptions_dontDereferenceAliases] = TRUE_BIT;
        const rule = createRule(
            new ControlOptions(default_service),
            new ControlOptions(mandatory_service),
        );

        const user_cleared = new Uint8ClampedArray(ServiceControlOptions_dontDereferenceAliases + 1);
        user_cleared[ServiceControlOptions_dontDereferenceAliases] = FALSE_BIT;

        for (const operation of ["read", "modifyEntry"] as const) {
            const failed = checkOfControlsAndHierarchySelections(
                rule,
                undefined,
                undefined,
                user_cleared,
                operation,
            );
            expect(failed).toEqual({
                step_failed: 5,
                serviceControlOptionsList: intToBits(1 << ServiceControlOptions_dontDereferenceAliases),
            });

            const passed = checkOfControlsAndHierarchySelections(
                rule,
                undefined,
                undefined,
                undefined,
                operation,
            );
            expect(passed).toEqual({
                serviceControlOptionsList: intToBits(1 << ServiceControlOptions_dontDereferenceAliases),
            });
        }
    });
});
