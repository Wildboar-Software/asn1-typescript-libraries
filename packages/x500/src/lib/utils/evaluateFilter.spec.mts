import { ObjectIdentifier, type ASN1Element } from "@wildboar/asn1";
import { DER, _encodeObjectIdentifier, _encodeUTF8String } from "@wildboar/asn1/functional";
import { evaluateEquality, evaluateApprox, evaluateOrdering, evaluateSubstring, evaluateAttributePresence, evaluateMatchingRuleAssertion, evaluateAttributeTypeAssertion, evaluateFilterItem, evaluateFilter, MatchedEntryInfo, type EvaluateFilterSettings } from "./evaluateFilter.mjs";
import { CannotPerformExactly } from "../errors.mjs";
import {
    MATCH_FLAG_APPROXIMATE,
    MATCH_FLAG_ASSERTION_NORMALIZED,
    MATCH_FLAG_ASSERTION_VALIDATED,
    MATCH_FLAG_CONSTANT_TIME,
    MATCH_FLAG_DEBUG,
    MATCH_FLAG_HIGH_WORK_BUDGET,
    MATCH_FLAG_ORDERING_GREATER,
    MATCH_FLAG_ORDERING_OR_EQUAL,
    MATCH_FLAG_READ_ASSERTION_CACHE,
    MATCH_FLAG_USED_FOR_NAME,
    MATCH_FLAG_VALUE_NORMALIZED,
    MATCH_FLAG_VALUE_VALIDATED,
    MATCH_FLAG_WRITE_ASSERTION_CACHE,
    createEqualityMatcher,
    type ContextMatcher,
    type Matcher,
} from "../types/matching.mjs";
import type { Filter } from "../modules/DirectoryAbstractService/Filter.ta.mjs";
import { id_mr_nullMatch } from "../modules/SelectedAttributeTypes/id-mr-nullMatch.va.mjs";
import { getOverspecFilter } from "./getOverspecFilter.mjs";
import { AttributeValueAssertion } from "../modules/InformationFramework/AttributeValueAssertion.ta.mjs";
import { AttributeTypeAssertion } from "../modules/InformationFramework/AttributeTypeAssertion.ta.mjs";
import { Attribute } from "../modules/InformationFramework/Attribute.ta.mjs";
import { Attribute_valuesWithContext_Item } from "../modules/InformationFramework/Attribute-valuesWithContext-Item.ta.mjs";
import { Context } from "../modules/InformationFramework/Context.ta.mjs";
import { ContextAssertion } from "../modules/InformationFramework/ContextAssertion.ta.mjs";
import { EntryInformation } from "../modules/DirectoryAbstractService/EntryInformation.ta.mjs";
import { FilterItem_substrings } from "../modules/DirectoryAbstractService/FilterItem-substrings.ta.mjs";
import { MatchingRuleAssertion } from "../modules/DirectoryAbstractService/MatchingRuleAssertion.ta.mjs";
import { RequestAttribute } from "../modules/ServiceAdministration/RequestAttribute.ta.mjs";
import { RequestAttribute_defaultValues_Item } from "../modules/ServiceAdministration/RequestAttribute-defaultValues-Item.ta.mjs";
import { AttributeTypeAndValue } from "../modules/InformationFramework/AttributeTypeAndValue.ta.mjs";

const TYPE = ObjectIdentifier.fromString("2.5.4.3");
const RULE = ObjectIdentifier.fromString("1.2.3.4");
const value = (text: string) => _encodeUTF8String(text, DER);
type Kind = "equality" | "approximateMatch" | "greaterOrEqual" | "lessOrEqual" | "substrings" | "extensibleMatch";

function leaf (kind: Kind = "equality", assertedContexts?: AttributeValueAssertion["assertedContexts"]): Filter {
    const ava = new AttributeValueAssertion(TYPE, value("assertion"), assertedContexts);
    switch (kind) {
        case "equality": return { item: { equality: ava } };
        case "approximateMatch": return { item: { approximateMatch: ava } };
        case "greaterOrEqual": return { item: { greaterOrEqual: ava } };
        case "lessOrEqual": return { item: { lessOrEqual: ava } };
        case "substrings": return { item: { substrings: new FilterItem_substrings(TYPE, [{ any_: value("assertion") }]) } };
        case "extensibleMatch": return { item: { extensibleMatch: new MatchingRuleAssertion([RULE], TYPE, value("assertion")) } };
    }
}

function family (values: string[], contextual: string[] = []): [EntryInformation] {
    return [new EntryInformation({ rdnSequence: [] }, true, [{
        attribute: new Attribute(TYPE, values.map(value), contextual.map((text) => (
            new Attribute_valuesWithContext_Item(value(text), [new Context(RULE, [value("context")])])
        ))),
    }])];
}

function compare (_assertion: ASN1Element, stored: ASN1Element): boolean | undefined {
    if (stored.utf8String === "throw") {
        throw new Error("Cannot decode or evaluate this value");
    }
    return stored.utf8String === "unknown" ? undefined : stored.utf8String === "true";
}

const compareStored = createEqualityMatcher((el) => el, compare, () => value("unused"));
const alwaysTrueContext: ContextMatcher = () => true;

function settings (_kind: Kind = "equality", matchedValuesOnly: boolean = false): EvaluateFilterSettings {
    return {
        getEqualityMatcher: () => compareStored,
        getApproximateMatcher: () => compareStored,
        getOrderingMatcher: () => compareStored,
        getSubstringsMatcher: () => compareStored,
        getContextMatcher: () => alwaysTrueContext,
        determineAbsentMatch: () => true,
        isMatchingRuleCompatibleWithAttributeType: () => true,
        isAttributeSubtype: (a, b) => a.isEqualTo(b),
        permittedToMatch: () => true,
        matchedValuesOnly,
    };
}

describe("attribute-level filter matching", () => {
    function instrumented (kind: Kind, matchedValuesOnly: boolean) {
        const decode = vi.fn((el: ASN1Element) => el);
        const convert = vi.fn(() => value("unused"));
        const normalize = vi.fn((el: ASN1Element) => el);
        const compareValue = vi.fn(compare);
        const matcher = vi.fn(createEqualityMatcher(decode, compareValue, convert, false, normalize));
        const options: EvaluateFilterSettings = {
            ...settings(kind, matchedValuesOnly),
            getEqualityMatcher: () => matcher,
            getOrderingMatcher: () => matcher,
            getApproximateMatcher: () => matcher,
            getSubstringsMatcher: () => matcher,
        };
        return { decode, convert, normalize, compareValue, matcher, options };
    }

    describe.each<Kind>(["equality", "approximateMatch", "greaterOrEqual", "lessOrEqual", "substrings", "extensibleMatch"])("%s", (kind) => {
        it.each([false, true])("decodes/prepares once for mixed plain and contextual values, matchedValuesOnly=%s", (matchedValuesOnly) => {
            const { decode, convert, normalize, compareValue, matcher, options } = instrumented(kind, matchedValuesOnly);
            const entries = family(["false", "unknown", "true"], ["false", "true", "throw"]);
            const result = evaluateFilter(leaf(kind), entries, options);
            expect(result.matched).toBe(true);
            expect(result.matchedValues).toHaveLength(matchedValuesOnly ? 1 : 0);
            expect([...result.contributingEntries]).toEqual([0]);
            expect(matcher).toHaveBeenCalledTimes(1);
            const attribute = matcher.mock.calls[0][1];
            expect(attribute).toBeInstanceOf(Attribute);
            expect((attribute as Attribute).values).toHaveLength(3);
            expect((attribute as Attribute).valuesWithContext).toHaveLength(3);
            expect(matcher.mock.calls[0][2]).toBe(options.getEqualityMatcher);
            expect(decode).toHaveBeenCalledTimes(kind === "substrings" ? 0 : 1);
            expect(convert).toHaveBeenCalledTimes(kind === "substrings" ? 1 : 0);
            expect(normalize).toHaveBeenCalledTimes(1);
            expect(compareValue).toHaveBeenCalledTimes(matchedValuesOnly ? 6 : 3);
            if (matchedValuesOnly) {
                expect(matcher.mock.calls[0][4]).toBeInstanceOf(Attribute);
                const original = (entries[0].information![0] as { attribute: Attribute }).attribute;
                const info = result.matchedValues![0];
                expect(info).toBeInstanceOf(MatchedEntryInfo);
                expect(info.entryIndex).toBe(0);
                expect(info.attributes).toHaveLength(1);
                const matched = info.attributes[0];
                expect(matched).toBeInstanceOf(Attribute);
                expect(matched.values).toEqual([original.values[2]]);
                expect(matched.valuesWithContext).toEqual([original.valuesWithContext![1]]);
            } else {
                expect(matcher.mock.calls[0]).toHaveLength(4);
            }
        });

        it.each([false, true])("stops comparing at the first match without an output attribute, contextual=%s", (contextual) => {
            const { matcher, compareValue, normalize, options } = instrumented(kind, false);
            const texts = ["true", ...Array.from({ length: 100 }, () => "throw")];
            const entries = contextual ? family([], texts) : family(texts, ["throw"]);
            // Empty selectedContexts does not require identifying matched values.
            const filter = leaf(kind, { selectedContexts: [] });
            const result = evaluateFilter(filter, entries, { ...options, matchedValuesOnly: undefined });
            expect(result.matched).toBe(true);
            expect(result.matchedValues).toEqual([]);
            expect([...result.contributingEntries]).toEqual([0]);
            expect(matcher).toHaveBeenCalledTimes(1);
            expect(matcher.mock.calls[0]).toHaveLength(4);
            expect(compareValue).toHaveBeenCalledTimes(1);
            expect(normalize).toHaveBeenCalledTimes(1);
        });

        it.each([false, true])("excludes denied values before matching without modifying the entry, matchedValuesOnly=%s", (matchedValuesOnly) => {
            const { matcher, compareValue, options } = instrumented(kind, matchedValuesOnly);
            const entries = family(["true", "unknown", "false"], ["throw", "true"]);
            const result = evaluateFilter(leaf(kind), entries, {
                ...options,
                permittedToMatch: (_type, stored) => !stored || stored.utf8String === "false",
            });
            expect(result.matched).toBe(false);
            expect(result.matchedValues).toEqual([]);
            expect(matcher).toHaveBeenCalledTimes(1);
            expect(compareValue).toHaveBeenCalledTimes(1);
            const original = (entries[0].information![0] as { attribute: Attribute }).attribute;
            expect(original.values).toHaveLength(3);
            expect(original.valuesWithContext).toHaveLength(2);
        });

        it("does not turn empty or entirely denied attributes into UNDEFINED", () => {
            const { matcher, options } = instrumented(kind, true);
            expect(evaluateFilter(leaf(kind), family([]), options).matched).toBe(false);
            const denied = { ...options, permittedToMatch: (_type: typeof TYPE, stored?: ASN1Element) => !stored };
            expect(evaluateFilter(leaf(kind), family(["unknown"], ["throw"]), denied).matched).toBe(false);
            expect(evaluateFilter({ not: leaf(kind) }, family(["unknown"], ["throw"]), denied).matched).toBe(true);
            expect(matcher).not.toHaveBeenCalled();
        });

        it.each([false, true])("batches absent-attribute defaults, matchedValuesOnly=%s", (matchedValuesOnly) => {
            const { matcher, normalize, compareValue, options } = instrumented(kind, matchedValuesOnly);
            const profile = new RequestAttribute(TYPE, undefined, undefined, [
                new RequestAttribute_defaultValues_Item(undefined, [value("false"), value("unknown")]),
                new RequestAttribute_defaultValues_Item(undefined, [value("true"), value("throw")]),
            ]);
            const result = evaluateFilter(leaf(kind), [new EntryInformation({ rdnSequence: [] })], {
                ...options,
                requestAttributes: new Map([[TYPE.toString(), profile]]),
            });
            expect(result.matched).toBe(true);
            expect(result.matchedValues).toEqual([]);
            expect([...result.contributingEntries]).toEqual([]);
            expect(matcher).toHaveBeenCalledTimes(1);
            expect(matcher.mock.calls[0]).toHaveLength(4);
            expect(compareValue).toHaveBeenCalledTimes(3);
            expect(normalize).toHaveBeenCalledTimes(1);
            expect((matcher.mock.calls[0][1] as Attribute).values).toHaveLength(4);
        });

        it.each([false, true])("preserves ternary results for absent-attribute defaults without returning them, matchedValuesOnly=%s", (matchedValuesOnly) => {
            for (const [defaultText, expected] of [["false", false], ["unknown", undefined], ["throw", undefined], ["true", true]] as const) {
                const { matcher, compareValue, options } = instrumented(kind, matchedValuesOnly);
                const profile = new RequestAttribute(TYPE, undefined, undefined, [
                    new RequestAttribute_defaultValues_Item(undefined, [value(defaultText)]),
                ]);
                const withDefaults = { ...options, requestAttributes: new Map([[TYPE.toString(), profile]]) };
                const entries = [new EntryInformation({ rdnSequence: [] })];
                const result = evaluateFilter(leaf(kind), entries, withDefaults);
                expect(result.matched).toBe(expected);
                expect(result.matchedValues).toEqual([]);
                expect([...result.contributingEntries]).toEqual([]);
                expect(matcher).toHaveBeenCalledTimes(1);
                expect(matcher.mock.calls[0]).toHaveLength(4);
                expect(compareValue).toHaveBeenCalledTimes(1);
                expect(evaluateFilter({ not: leaf(kind) }, entries, withDefaults).matched).toBe(expected === undefined ? undefined : !expected);
            }
        });

        it.each([false, true])("treats an empty defaultValues sequence as all possible values when the attribute is absent (X.501 §16.10.2.d), matchedValuesOnly=%s", (matchedValuesOnly) => {
            const { matcher, options } = instrumented(kind, matchedValuesOnly);
            const emptyDefaults = new RequestAttribute(TYPE, undefined, undefined, []);
            const omittedDefaults = new RequestAttribute(TYPE);
            const entries = [new EntryInformation({ rdnSequence: [] })];
            const withEmpty = { ...options, requestAttributes: new Map([[TYPE.toString(), emptyDefaults]]) };
            const withOmitted = { ...options, requestAttributes: new Map([[TYPE.toString(), omittedDefaults]]) };

            const result = evaluateFilter(leaf(kind), entries, withEmpty);
            expect(result.matched).toBe(true);
            expect(result.matchedValues).toEqual([]);
            expect([...result.contributingEntries]).toEqual([]);
            expect(matcher).not.toHaveBeenCalled();
            expect(evaluateFilter({ not: leaf(kind) }, entries, withEmpty).matched).toBe(false);

            expect(evaluateFilter(leaf(kind), entries, withOmitted).matched).toBe(false);
            expect(evaluateFilter({ not: leaf(kind) }, entries, withOmitted).matched).toBe(true);
            expect(matcher).not.toHaveBeenCalled();
        });

        it("keeps UNDEFINED when the assertion decoder throws", () => {
            const { decode, options } = instrumented(kind, true);
            const matcher = createEqualityMatcher(
                (el) => { decode(el); throw new Error("invalid assertion"); },
                compare,
                () => { throw new Error("invalid substrings"); },
            );
            const broken = {
                ...options,
                getEqualityMatcher: () => matcher,
                getOrderingMatcher: () => matcher,
                getApproximateMatcher: () => matcher,
                getSubstringsMatcher: () => matcher,
            };
            expect(evaluateFilter({ not: leaf(kind) }, family(["true", "true"], ["true"]), broken).matched).toBeUndefined();
            expect(decode).toHaveBeenCalledTimes(kind === "substrings" ? 0 : 1);
        });
    });

    describe.each<Kind>(["equality", "approximateMatch", "greaterOrEqual", "lessOrEqual", "substrings", "extensibleMatch"])("%s present-attribute defaults", (kind) => {
        it.each([false, true])("ignores defaults when the attribute is present, matchedValuesOnly=%s", (matchedValuesOnly) => {
            const { matcher, compareValue, normalize, options } = instrumented(kind, matchedValuesOnly);
            const defaults = [value("false"), value("unknown"), value("true"), value("throw")];
            const profile = new RequestAttribute(TYPE, undefined, undefined, [
                new RequestAttribute_defaultValues_Item(undefined, defaults),
            ]);
            const result = evaluateFilter(leaf(kind), family(["false"]), {
                ...options,
                requestAttributes: new Map([[TYPE.toString(), profile]]),
            });
            expect(result.matched).toBe(false);
            expect(result.matchedValues).toEqual([]);
            expect(result.contributingEntries.size).toBe(0);
            expect(matcher).toHaveBeenCalledTimes(1);
            expect(compareValue).toHaveBeenCalledTimes(1);
            expect(normalize).toHaveBeenCalledTimes(1);
            expect((matcher.mock.calls[0][1] as Attribute).values.map((el) => el.utf8String)).toEqual(["false"]);
        });

        it.each([false, true])("preserves stored-value results regardless of defaults, matchedValuesOnly=%s", (matchedValuesOnly) => {
            for (const [stored, defaultText, expected] of [
                ["false", "true", false],
                ["false", "unknown", false],
                ["false", "throw", false],
                ["unknown", "false", undefined],
                ["unknown", "true", undefined],
                ["throw", "true", undefined],
                ["true", "false", true],
                ["true", "throw", true],
                ["false", undefined, false],
                ["unknown", undefined, undefined],
                ["throw", undefined, undefined],
                ["true", undefined, true],
            ] as const) {
                for (const contextual of [false, true]) {
                    const { matcher, compareValue, options } = instrumented(kind, matchedValuesOnly);
                    // An empty default set is also inapplicable to a present attribute.
                    const defaults = defaultText === undefined ? [] : [new RequestAttribute_defaultValues_Item(undefined, [value(defaultText)])];
                    const profile = new RequestAttribute(TYPE, undefined, undefined, defaults);
                    const withDefaults = { ...options, requestAttributes: new Map([[TYPE.toString(), profile]]) };
                    const entries = contextual ? family([], [stored]) : family([stored]);
                    const result = evaluateFilter(leaf(kind), entries, withDefaults);
                    expect(result.matched).toBe(expected);
                    expect(result.matchedValues).toHaveLength(expected === true && matchedValuesOnly ? 1 : 0);
                    if (result.matchedValues!.length > 0) {
                        const original = (entries[0].information![0] as { attribute: Attribute }).attribute;
                        const info = result.matchedValues![0];
                        expect(info.entryIndex).toBe(0);
                        const matched = info.attributes[0];
                        const stored = contextual ? original.valuesWithContext![0].value : original.values[0];
                        expect(contextual ? matched.valuesWithContext![0].value : matched.values[0]).toBe(stored);
                    }
                    expect([...result.contributingEntries]).toEqual(expected === true ? [0] : []);
                    expect(matcher).toHaveBeenCalledTimes(1);
                    expect(compareValue).toHaveBeenCalledTimes(1);
                    expect(evaluateFilter({ not: leaf(kind) }, entries, withDefaults).matched).toBe(expected === undefined ? undefined : !expected);
                }
            }
        });

        it.each([false, true])("does not use defaults for an empty or entirely denied present attribute, matchedValuesOnly=%s", (matchedValuesOnly) => {
            for (const defaults of [[], [new RequestAttribute_defaultValues_Item(undefined, [value("true")])]]) {
                const { matcher, options } = instrumented(kind, matchedValuesOnly);
                const profile = new RequestAttribute(TYPE, undefined, undefined, defaults);
                for (const entries of [family([]), family(["unknown"], ["throw"])]) {
                    const result = evaluateFilter(leaf(kind), entries, {
                        ...options,
                        permittedToMatch: (_type, stored) => !stored,
                        requestAttributes: new Map([[TYPE.toString(), profile]]),
                    });
                    expect(result.matched).toBe(false);
                    expect(result.matchedValues).toEqual([]);
                    expect(result.contributingEntries.size).toBe(0);
                }
                expect(matcher).not.toHaveBeenCalled();
            }
        });

        it("reports only genuine stored matches when defaults are configured", () => {
            const { matcher, options } = instrumented(kind, true);
            const friend = ObjectIdentifier.fromString("1.2.3.11");
            const defaultValue = value("true");
            const storedValue = value("true");
            const profile = new RequestAttribute(TYPE, undefined, undefined, [
                new RequestAttribute_defaultValues_Item(undefined, [defaultValue]),
            ]);
            const entry = new EntryInformation({ rdnSequence: [] }, true, [
                { attribute: new Attribute(TYPE, [value("false")]) },
                { attribute: new Attribute(friend, [storedValue]) },
            ]);
            const result = evaluateFilter(leaf(kind), [entry], {
                ...options,
                getFriends: () => [friend],
                requestAttributes: new Map([[TYPE.toString(), profile]]),
            });
            expect(result.matched).toBe(true);
            expect(result.matchedValues).toHaveLength(1);
            expect(result.matchedValues![0].entryIndex).toBe(0);
            expect(result.matchedValues![0].attributes).toHaveLength(1);
            expect(result.matchedValues![0].attributes[0].values).toEqual([storedValue]);
            expect(result.matchedValues![0].attributes[0].type_).toBe(friend);
            expect(result.matchedValues![0].attributes[0].valuesWithContext).toBeUndefined();
            expect([...result.contributingEntries]).toEqual([0]);
            expect(matcher).toHaveBeenCalledTimes(2);
            expect(matcher.mock.calls[1][4]).toBeInstanceOf(Attribute);
        });
    });

    describe.each(["equality", "approximateMatch", "greaterOrEqual", "lessOrEqual"] as const)("%s contexts", (kind) => {
        const filter = leaf(kind, { selectedContexts: [new ContextAssertion(RULE, [value("context")])] });
        const contextMatcher: ContextMatcher = (_assertion, values) => {
            for (const stored of values) {
                if (stored.utf8String === "error") {
                    throw new Error("invalid context");
                }
                if (stored.utf8String === "accept") {
                    return true;
                }
            }
            return false;
        };

        function contextualFamily (items: [string, string][], plain: string[] = []): EntryInformation[] {
            return [new EntryInformation({ rdnSequence: [] }, true, [{ attribute: new Attribute(TYPE, plain.map(value), items.map(([text, context]) => (
                new Attribute_valuesWithContext_Item(value(text), [new Context(RULE, [value(context)])])
            ))) }])];
        }

        it.each([false, true])("matches one context-filtered attribute, including both value arrays, matchedValuesOnly=%s", (matchedValuesOnly) => {
            const { matcher, compareValue, normalize, options } = instrumented(kind, matchedValuesOnly);
            const matchContext = vi.fn(contextMatcher);
            const entries = contextualFamily([["throw", "reject"], ["true", "accept"], ["false", "accept"]], ["true", "false"]);
            const original = (entries[0].information![0] as { attribute: Attribute }).attribute;
            const result = evaluateFilter(filter, entries, { ...options, getContextMatcher: () => matchContext });
            expect(result.matched).toBe(true);
            expect(result.matchedValues).toHaveLength(matchedValuesOnly ? 1 : 0);
            expect(matcher).toHaveBeenCalledTimes(1);
            expect(normalize).toHaveBeenCalledTimes(1);
            expect(compareValue).toHaveBeenCalledTimes(matchedValuesOnly ? 4 : 1);
            expect(matchContext.mock.invocationCallOrder.at(-1)).toBeLessThan(matcher.mock.invocationCallOrder[0]);
            const selected = matcher.mock.calls[0][1] as Attribute;
            expect(selected.values).toEqual(original.values);
            expect(selected.valuesWithContext).toEqual(original.valuesWithContext!.slice(1));
            expect(compareValue.mock.calls.some((call) => call[1] === original.valuesWithContext![0].value)).toBe(false);
            expect(matcher.mock.calls[0]).toHaveLength(matchedValuesOnly ? 5 : 4);
            if (matchedValuesOnly) {
                const info = result.matchedValues![0];
                expect(info.entryIndex).toBe(0);
                expect(info.attributes).toHaveLength(1);
                const matched = info.attributes[0];
                expect(matched.values).toEqual([original.values[0]]);
                expect(matched.valuesWithContext).toEqual([original.valuesWithContext![1]]);
            }
            expect(original.valuesWithContext).toHaveLength(3);
        });

        it.each([false, true])("never evaluates values rejected by contexts, matchedValuesOnly=%s", (matchedValuesOnly) => {
            const { matcher, compareValue, normalize, options } = instrumented(kind, matchedValuesOnly);
            const rejected = { ...options, getContextMatcher: () => () => false, determineAbsentMatch: () => false };
            for (const unknown of ["unknown", "throw"]) {
                for (const entries of [family([unknown], ["true"]), family([], ["true", unknown]), family([], [unknown, "true"])]) {
                    expect(evaluateFilter(filter, entries, rejected).matched).toBe(false);
                    expect(evaluateFilter({ not: filter }, entries, rejected).matched).toBe(true);
                }
            }
            expect(matcher).not.toHaveBeenCalled();
            expect(compareValue).not.toHaveBeenCalled();
            expect(normalize).not.toHaveBeenCalled();
        });

        it.each([false, true])("does not activate defaults when contexts reject a present attribute's values, matchedValuesOnly=%s", (matchedValuesOnly) => {
            for (const defaults of [[], [new RequestAttribute_defaultValues_Item(undefined, [value("true")])]]) {
                const { matcher, options } = instrumented(kind, matchedValuesOnly);
                const profile = new RequestAttribute(TYPE, undefined, undefined, defaults);
                const result = evaluateFilter(filter, contextualFamily([["unknown", "reject"]]), {
                    ...options,
                    getContextMatcher: () => contextMatcher,
                    requestAttributes: new Map([[TYPE.toString(), profile]]),
                });
                expect(result.matched).toBe(false);
                expect(result.matchedValues).toEqual([]);
                expect(matcher).not.toHaveBeenCalled();
            }
        });

        it.each([false, true])("preserves UNDEFINED for eligible values without a second pass, matchedValuesOnly=%s", (matchedValuesOnly) => {
            for (const unknown of ["unknown", "throw"]) {
                const { matcher, normalize, options } = instrumented(kind, matchedValuesOnly);
                const entries = contextualFamily([["true", "reject"], [unknown, "accept"]]);
                expect(evaluateFilter(filter, entries, { ...options, getContextMatcher: () => contextMatcher }).matched).toBeUndefined();
                expect(matcher).toHaveBeenCalledTimes(1);
                expect(normalize).toHaveBeenCalledTimes(1);
            }
        });

        it("stops at the first context-selected value match without collecting output", () => {
            const { matcher, compareValue, normalize, options } = instrumented(kind, false);
            const items: [string, string][] = [["throw", "reject"], ["true", "accept"], ...Array.from({ length: 100 }, (): [string, string] => ["throw", "accept"])];
            const result = evaluateFilter(filter, contextualFamily(items), { ...options, getContextMatcher: () => contextMatcher });
            expect(result.matched).toBe(true);
            expect(matcher).toHaveBeenCalledTimes(1);
            expect(matcher.mock.calls[0]).toHaveLength(4);
            expect(compareValue).toHaveBeenCalledTimes(1);
            expect(normalize).toHaveBeenCalledTimes(1);
        });

        it.each([false, true])("checks contexts once for all plain values, matchedValuesOnly=%s", (matchedValuesOnly) => {
            const { matcher, compareValue, options } = instrumented(kind, matchedValuesOnly);
            const absentMatch = vi.fn(() => true);
            const result = evaluateFilter(filter, family(Array.from({ length: 100 }, () => "true")), {
                ...options, determineAbsentMatch: absentMatch,
            });
            expect(result.matched).toBe(true);
            expect(absentMatch).toHaveBeenCalledTimes(1);
            expect(matcher).toHaveBeenCalledTimes(1);
            expect(compareValue).toHaveBeenCalledTimes(matchedValuesOnly ? 100 : 1);
        });

        it.each([false, true])("handles context errors with ternary logic, matchedValuesOnly=%s", (matchedValuesOnly) => {
            for (const [text, expected] of [["false", false], ["true", undefined], ["unknown", undefined], ["throw", undefined]] as const) {
                const { matcher, options } = instrumented(kind, matchedValuesOnly);
                const entries = contextualFamily([[text, "error"]]);
                const result = evaluateFilter(filter, entries, { ...options, getContextMatcher: () => contextMatcher });
                expect(result.matched).toBe(expected);
                expect(result.matchedValues).toEqual([]);
                expect(result.contributingEntries.size).toBe(0);
                expect(matcher).toHaveBeenCalledTimes(1);
                expect(matcher.mock.calls[0]).toHaveLength(4);
                expect(evaluateFilter({ not: filter }, entries, { ...options, getContextMatcher: () => contextMatcher }).matched).toBe(expected === false ? true : undefined);
            }
        });

        it.each([false, true])("checks uncertain plain contexts once without collecting matches, matchedValuesOnly=%s", (matchedValuesOnly) => {
            for (const [text, expected] of [["false", false], ["true", undefined], ["unknown", undefined]] as const) {
                const { matcher, options } = instrumented(kind, matchedValuesOnly);
                const absentMatch = vi.fn(() => { throw new Error("unknown absentMatch"); });
                const entries = family([text, ...Array.from({ length: 100 }, () => "false")]);
                const result = evaluateFilter(filter, entries, { ...options, determineAbsentMatch: absentMatch });
                expect(result.matched).toBe(expected);
                expect(absentMatch).toHaveBeenCalledTimes(1);
                expect(matcher).toHaveBeenCalledTimes(1);
                expect(matcher.mock.calls[0]).toHaveLength(4);
            }
        });

        it("does not allow fallback when a known direct match follows an uncertain sibling", () => {
            const { options } = instrumented(kind, true);
            for (const items of [
                [["false", "error"], ["false", "accept"], ["true", "reject"]],
                [["false", "accept"], ["false", "error"], ["true", "reject"]],
            ]) {
                const entries = contextualFamily(items as [string, string][]);
                const attribute = (entries[0].information![0] as { attribute: Attribute }).attribute;
                attribute.valuesWithContext![2].contextList[0] = new Context(RULE, [value("reject")], true);
                expect(evaluateFilter(filter, entries, { ...options, getContextMatcher: () => contextMatcher }).matched).toBe(false);
            }
        });

        it("does not assume fallback is available when a sibling context cannot be evaluated", () => {
            for (const [text, expected] of [["true", undefined], ["false", false]] as const) {
                const { options } = instrumented(kind, true);
                const entries = contextualFamily([["false", "error"], [text, "reject"]]);
                const attribute = (entries[0].information![0] as { attribute: Attribute }).attribute;
                attribute.valuesWithContext![1].contextList[0] = new Context(RULE, [value("reject")], true);
                expect(evaluateFilter(filter, entries, { ...options, getContextMatcher: () => contextMatcher }).matched).toBe(expected);
            }
        });

        it("caches uncertain sibling scans instead of repeating them for each fallback value", () => {
            const { options } = instrumented(kind, false);
            const items: [string, string][] = [["false", "error"], ...Array.from({ length: 50 }, (): [string, string] => ["false", "reject"])];
            const entries = contextualFamily(items);
            const attribute = (entries[0].information![0] as { attribute: Attribute }).attribute;
            for (const vwc of attribute.valuesWithContext!.slice(1)) {
                vwc.contextList[0] = new Context(RULE, [value("reject")], true);
            }
            const matchContext = vi.fn(contextMatcher);
            const result = evaluateFilter(filter, entries, { ...options, getContextMatcher: () => matchContext });
            expect(result.matched).toBe(false);
            // One direct evaluation per value and one shared sibling scan.
            expect(matchContext).toHaveBeenCalledTimes(2 * items.length);
        });
    });

    it("does not require matcher output to establish a context-constrained match", () => {
        const filter = leaf("equality", { selectedContexts: [new ContextAssertion(RULE, [value("context")])] });
        const options = { ...settings(), getEqualityMatcher: () => () => true };
        expect(evaluateFilter(filter, family(["true"]), options).matched).toBe(true);
        expect(evaluateFilter({ not: filter }, family(["true"]), options).matched).toBe(false);
    });

    it("retains ternary precedence and actual types across attributes, friends, DN values, and family members", () => {
        const friend = ObjectIdentifier.fromString("1.2.3.11");
        const subtype = ObjectIdentifier.fromString("1.2.3.12");
        const options = {
            ...settings("equality", true),
            getFriends: () => [friend],
            isAttributeSubtype: (a: typeof TYPE, b: typeof TYPE) => a.isEqualTo(b) || (a.isEqualTo(subtype) && b.isEqualTo(TYPE)),
            dnAttribute: true,
        };
        const entry = new EntryInformation({ rdnSequence: [[new AttributeTypeAndValue(subtype, value("true"))]] }, true, [
            { attribute: new Attribute(TYPE, [value("false"), value("false")]) },
            { attribute: new Attribute(friend, [value("unknown"), value("false")]) },
        ]);
        expect(evaluateFilter(leaf(), [entry], { ...options, dnAttribute: false }).matched).toBeUndefined();
        const result = evaluateFilter(leaf(), [...family(["unknown"]), entry], options);
        expect(result.matched).toBe(true);
        expect([...result.contributingEntries]).toEqual([1]);
        expect(result.matchedValues).toHaveLength(1);
        expect(result.matchedValues![0].entryIndex).toBe(1);
        expect(result.matchedValues![0].attributes).toHaveLength(1);
        expect(result.matchedValues![0].attributes[0].type_).toBe(subtype);
        expect(result.matchedValues![0].attributes[0].values[0].utf8String).toBe("true");
    });
});

describe("indeterminate filter evaluation (H8)", () => {
    describe.each<Kind>(["equality", "approximateMatch", "greaterOrEqual", "lessOrEqual", "substrings", "extensibleMatch"])("%s", (kind) => {
        it.each([false, true])("preserves unknown and thrown results with matchedValuesOnly=%s", (matchedValuesOnly) => {
            const options = settings(kind, matchedValuesOnly);
            for (const values of [["unknown"], ["throw"], ["false", "unknown"], ["throw", "false"]]) {
                for (const [plain, contextual] of [[values, []], [[], values]]) {
                    const entries = family(plain, contextual);
                    const filter = leaf(kind);
                    expect(evaluateFilter(filter, entries, options).matched).toBeUndefined();
                    expect(evaluateFilter({ not: filter }, entries, options).matched).toBeUndefined();
                    expect(evaluateFilter({ not: { not: filter } }, entries, options).matched).toBeUndefined();
                }
            }
        });

        it.each([false, true])("lets a definite match dominate indeterminate sibling values with matchedValuesOnly=%s", (matchedValuesOnly) => {
            const options = settings(kind, matchedValuesOnly);
            for (const values of [["unknown", "true"], ["true", "throw"], ["false", "unknown", "true"]]) {
                expect(evaluateFilter(leaf(kind), family(values), options).matched).toBe(true);
                expect(evaluateFilter(leaf(kind), family([], values), options).matched).toBe(true);
            }
            expect(evaluateFilter(leaf(kind), family(["false"]), options).matched).toBe(false);
        });

        it("preserves indeterminate matches on default attribute values", () => {
            const defaults = new RequestAttribute(TYPE, undefined, undefined, [
                new RequestAttribute_defaultValues_Item(undefined, [value("unknown")]),
            ]);
            const options = { ...settings(kind), requestAttributes: new Map([[TYPE.toString(), defaults]]) };
            const entries = [new EntryInformation({ rdnSequence: [] })];
            expect(evaluateFilter(leaf(kind), entries, options).matched).toBeUndefined();
            expect(evaluateFilter({ not: leaf(kind) }, entries, options).matched).toBeUndefined();
        });
    });

    it("preserves X.511 three-valued AND, OR, and NOT truth tables", () => {
        const filters: Filter[] = [{ and: [] }, { or: [] }, leaf()];
        const truth = [true, false, undefined];
        const entries = family(["unknown"]);
        for (let a = 0; a < filters.length; a++) {
            expect(evaluateFilter({ not: filters[a] }, entries, settings()).matched).toBe(
                truth[a] === undefined ? undefined : !truth[a],
            );
            for (let b = 0; b < filters.length; b++) {
                const and = truth[a] === false || truth[b] === false
                    ? false : truth[a] === undefined || truth[b] === undefined ? undefined : true;
                const or = truth[a] === true || truth[b] === true
                    ? true : truth[a] === undefined || truth[b] === undefined ? undefined : false;
                expect(evaluateFilter({ and: [filters[a], filters[b]] }, entries, settings()).matched).toBe(and);
                expect(evaluateFilter({ or: [filters[a], filters[b]] }, entries, settings()).matched).toBe(or);
            }
        }
    });

    it("retains indeterminate results across family members", () => {
        const entries = [...family(["false"]), ...family(["unknown"])];
        expect(evaluateFilter(leaf(), entries, settings()).matched).toBeUndefined();
        expect(evaluateFilter({ not: leaf() }, entries, settings()).matched).toBeUndefined();
        entries.push(...family(["true"]));
        expect(evaluateFilter(leaf(), entries, settings()).matched).toBe(true);
    });

    it("lets a false substring piece dominate an unknown piece for that value", () => {
        const filter: Filter = { item: { substrings: new FilterItem_substrings(TYPE, [
            { any_: value("unknown") }, { any_: value("false") },
        ]) } };
        const options: EvaluateFilterSettings = {
            ...settings(),
            getSubstringsMatcher: () => (assertion) => {
                const items = Array.isArray(assertion) ? assertion : [];
                let indeterminate = false;
                for (const item of items) {
                    const el = "any_" in item
                        ? item.any_
                        : "initial" in item
                            ? item.initial
                            : "final" in item
                                ? item.final
                                : undefined;
                    if (!el) {
                        continue;
                    }
                    if (el.utf8String === "unknown") {
                        indeterminate = true;
                        continue;
                    }
                    return false;
                }
                return indeterminate ? undefined : true;
            },
        };
        expect(evaluateFilter(filter, family(["value"]), options).matched).toBe(false);
    });

    it("does not negate a context-matcher exception into an authorization", () => {
        const filter: Filter = { item: { contextPresent: new AttributeTypeAssertion(TYPE, [new ContextAssertion(RULE, [value("context")])]) } };
        const options: EvaluateFilterSettings = {
            ...settings(), getContextMatcher: () => () => { throw new Error("unavailable"); },
        };
        expect(evaluateFilter({ not: filter }, family([], ["value"]), options).matched).toBeUndefined();
    });

    it.each(["equality", "approximateMatch", "greaterOrEqual", "lessOrEqual", "contextPresent"] as const)("lets a definite %s context match dominate an indeterminate sibling", (kind) => {
        const assertion = new ContextAssertion(RULE, [value("context")]);
        const filter: Filter = kind === "contextPresent"
            ? { item: { contextPresent: new AttributeTypeAssertion(TYPE, [assertion]) } }
            : leaf(kind, { selectedContexts: [assertion] });
        const options: EvaluateFilterSettings = {
            ...settings(kind === "contextPresent" ? "equality" : kind, true),
            getContextMatcher: () => (_assertion, values) => {
                for (const stored of values) {
                    if (stored.utf8String === "bad") {
                        throw new Error("invalid context");
                    }
                }
                return true;
            },
        };
        const contextual = (text: string) => new Attribute_valuesWithContext_Item(value("true"), [new Context(RULE, [value(text)])]);
        for (const contexts of [["bad", "good"], ["good", "bad"]]) {
            const entries = [new EntryInformation({ rdnSequence: [] }, true, [{ attribute: new Attribute(TYPE, [], contexts.map(contextual)) }])];
            expect(evaluateFilter(filter, entries, options).matched).toBe(true);
        }
    });

    it("still raises CannotPerformExactly when explicitly requested", () => {
        const options: EvaluateFilterSettings = {
            ...settings(),
            getEqualityMatcher: () => undefined,
            getSubstringsMatcher: () => undefined,
            performExactly: true,
        };
        expect(() => evaluateFilter(leaf("extensibleMatch"), family(["value"]), options)).toThrow(CannotPerformExactly);
    });
});

describe("bounded filter evaluation (M5)", () => {
    function nested(kind: "and" | "or" | "not", depth: number): Filter {
        let filter = leaf();
        for (let i = 0; i < depth; i++) {
            filter = kind === "not" ? { not: filter }
                : kind === "and" ? { and: [filter] } : { or: [filter] };
        }
        return filter;
    }

    it.each(["and", "or", "not"] as const)("bounds 10,000 nested %s nodes without overflowing", (kind) => {
        const entries = family(["true"]);
        const filter = nested(kind, 10_000);
        for (const candidate of [filter, { not: filter }, { not: { not: filter } }]) {
            const result = evaluateFilter(candidate, entries, settings());
            expect(result.matched).toBeUndefined();
            expect(result.contributingEntries.size).toBe(0);
            expect(result.matchedValues ?? []).toEqual([]);
        }
    });

    it("evaluates all 128 allowed nodes, but not a 129th node", () => {
        // 127 AND wrappers plus the equality leaf exactly fill the budget.
        const entries = family(["true"]);
        const withinBudget = evaluateFilter(nested("and", 127), entries, settings("equality", true));
        expect(withinBudget.matched).toBe(true);
        expect([...withinBudget.contributingEntries]).toEqual([0]);
        expect(withinBudget.matchedValues).toHaveLength(1);
        expect(withinBudget.matchedValues![0].entryIndex).toBe(0);
        expect(withinBudget.matchedValues![0].attributes).toHaveLength(1);
        expect(evaluateFilter(nested("and", 128), entries, settings()).matched).toBeUndefined();
    });

    it.each(["and", "or", "not"] as const)("honors a lower recursionTTL through %s nodes", (kind) => {
        const filter = nested(kind, 2); // Two wrappers plus the equality leaf.
        const entries = family(["true"]);
        expect(evaluateFilter(filter, entries, settings(), undefined, 2).matched).toBeUndefined();
        expect(evaluateFilter(filter, entries, settings(), undefined, 3).matched).toBe(true);
    });

    it.each(["and", "or", "not"] as const)("allows recursionTTL above the default through %s nodes", (kind) => {
        const filter = nested(kind, 128); // 129 nodes, including the leaf.
        const entries = family(["true"]);
        expect(evaluateFilter(filter, entries, settings(), undefined, undefined).matched).toBeUndefined();
        expect(evaluateFilter(filter, entries, settings(), undefined, 129).matched).toBe(true);
    });

    it.each([0, -1, NaN, Infinity, -Infinity, 1.5])("returns UNDEFINED for unusable recursionTTL %s", (recursionTTL) => {
        const entries = family(["true"]);
        for (const filter of [leaf(), { not: leaf() }, { not: { not: leaf() } }]) {
            const result = evaluateFilter(filter, entries, settings(), undefined, recursionTTL);
            expect(result.matched).toBeUndefined();
            expect(result.contributingEntries.size).toBe(0);
            expect(result.matchedValues ?? []).toEqual([]);
        }
    });

    it("preserves three-valued AND/OR semantics around exhausted branches", () => {
        const exhausted = nested("not", 10_000);
        const trueFilter: Filter = { and: [] };
        const falseFilter: Filter = { or: [] };
        for (const reversed of [false, true]) {
            const children = (other: Filter): Filter[] => reversed ? [other, exhausted] : [exhausted, other];
            expect(evaluateFilter({ and: children(trueFilter) }, [], settings()).matched).toBeUndefined();
            expect(evaluateFilter({ or: children(falseFilter) }, [], settings()).matched).toBeUndefined();
            expect(evaluateFilter({ and: children(falseFilter) }, [], settings()).matched).toBe(false);
            expect(evaluateFilter({ or: children(trueFilter) }, [], settings()).matched).toBe(true);
            expect(evaluateFilter({ not: { and: children(trueFilter) } }, [], settings()).matched).toBeUndefined();
            expect(evaluateFilter({ not: { or: children(falseFilter) } }, [], settings()).matched).toBeUndefined();
        }
    });

    it("also bounds cyclic decoded filters", () => {
        const cyclic: { not: Filter } = { not: leaf() };
        cyclic.not = cyclic;
        expect(evaluateFilter(cyclic, [], settings()).matched).toBeUndefined();
    });
});

describe("unavailable filter matching rules (M2)", () => {
    describe.each<Kind>(["equality", "approximateMatch", "extensibleMatch"])("%s", (kind) => {
        it.each([false, true])("does not compare raw encodings, matchedValuesOnly=%s", (matchedValuesOnly) => {
            const options: EvaluateFilterSettings = {
                ...settings(kind, matchedValuesOnly),
                getEqualityMatcher: () => undefined,
                getApproximateMatcher: () => undefined,
                getSubstringsMatcher: () => undefined,
            };
            // Both identical and different encodings are UNDEFINED without
            // the required rule. In particular, NOT must not grant a match.
            for (const text of ["assertion", "different"]) {
                for (const entries of [family([text]), family([], [text])]) {
                    const filter = leaf(kind);
                    const result = evaluateFilter(filter, entries, options);
                    expect(result.matched).toBeUndefined();
                    expect(result.matchedValues).toEqual([]);
                    expect(result.contributingEntries.size).toBe(0);
                    expect(evaluateFilter({ not: filter }, entries, options).matched).toBeUndefined();
                }
            }
        });

        it("does not let default values bypass an unavailable rule", () => {
            for (const defaultValues of [[], [new RequestAttribute_defaultValues_Item(undefined, [value("assertion")])]]) {
                const profile = new RequestAttribute(TYPE, undefined, undefined, defaultValues);
                const options: EvaluateFilterSettings = {
                    ...settings(kind),
                    getEqualityMatcher: () => undefined,
                    getApproximateMatcher: () => undefined,
                    getSubstringsMatcher: () => undefined,
                    requestAttributes: new Map([[TYPE.toString(), profile]]),
                };
                const entries = [new EntryInformation({ rdnSequence: [] })];
                expect(evaluateFilter(leaf(kind), entries, options).matched).toBeUndefined();
                expect(evaluateFilter({ not: leaf(kind) }, entries, options).matched).toBeUndefined();
            }
        });
    });

    it("returns UNDEFINED directly, rather than relying on the outer evaluator to catch an error", () => {
        const assertion = new AttributeValueAssertion(TYPE, value("assertion"));
        const extensible = new MatchingRuleAssertion([RULE], TYPE, value("assertion"));
        const options: EvaluateFilterSettings = {
            ...settings(),
            getEqualityMatcher: () => undefined,
            getApproximateMatcher: () => undefined,
            getSubstringsMatcher: () => undefined,
        };
        const entry = family(["assertion"])[0];
        expect(evaluateEquality(assertion, entry, options)).toBeUndefined();
        expect(evaluateApprox(assertion, entry, options)).toBeUndefined();
        expect(evaluateMatchingRuleAssertion(extensible, entry, options)).toBeUndefined();
        expect(() => evaluateMatchingRuleAssertion(extensible, entry, { ...options, performExactly: true })).toThrow(CannotPerformExactly);
    });

    it("selects each value-filter item with matching flags", () => {
        const seen: { kind: string, flags: number, array: boolean }[] = [];
        const record = (kind: string): Matcher => (assertion, _value, _get, flags = 0) => {
            seen.push({ kind, flags, array: Array.isArray(assertion) });
            return true;
        };
        const options: EvaluateFilterSettings = {
            ...settings(),
            getEqualityMatcher: () => record("equality"),
            getOrderingMatcher: () => record("ordering"),
            getApproximateMatcher: () => record("approximate"),
            getSubstringsMatcher: () => record("substrings"),
        };
        for (const kind of ["equality", "lessOrEqual", "greaterOrEqual", "approximateMatch", "substrings"] as const) {
            expect(evaluateFilter(leaf(kind), family(["true"]), options).matched).toBe(true);
        }
        expect(seen).toEqual([
            { kind: "equality", flags: 0, array: false },
            { kind: "ordering", flags: MATCH_FLAG_ORDERING_OR_EQUAL, array: false },
            {
                kind: "ordering",
                flags: MATCH_FLAG_ORDERING_GREATER | MATCH_FLAG_ORDERING_OR_EQUAL,
                array: false,
            },
            { kind: "approximate", flags: MATCH_FLAG_APPROXIMATE, array: false },
            { kind: "substrings", flags: 0, array: true },
        ]);
    });

    it("passes MATCH_FLAG_APPROXIMATE when approximate matching falls back to equality", () => {
        let flags = -1;
        const options: EvaluateFilterSettings = {
            ...settings(),
            getApproximateMatcher: () => undefined,
            getEqualityMatcher: () => (_assertion, _value, _get, seen = 0) => {
                flags = seen;
                return true;
            },
        };
        expect(evaluateFilter(leaf("approximateMatch"), family(["true"]), options).matched).toBe(true);
        expect(flags).toBe(MATCH_FLAG_APPROXIMATE);
    });

    it.each([false, true])("falls back from unsupported approximate matching to the equality rule, matchedValuesOnly=%s", (matchedValuesOnly) => {
        // X.511 7.8.2(f) permits equality fallback, not byte equality.
        const options: EvaluateFilterSettings = { ...settings("approximateMatch", matchedValuesOnly), getApproximateMatcher: () => undefined };
        expect(evaluateFilter(leaf("approximateMatch"), family(["true"]), options).matched).toBe(true);
        expect(evaluateFilter(leaf("approximateMatch"), family([], ["true"]), options).matched).toBe(true);
        expect(evaluateFilter(leaf("approximateMatch"), family(["assertion"]), options).matched).toBe(false);
    });

    it("still supports an explicitly resolved extensible rule from the substrings-rule lookup", () => {
        const options: EvaluateFilterSettings = { ...settings(), getEqualityMatcher: () => undefined };
        expect(evaluateFilter(leaf("extensibleMatch"), family(["true"]), options).matched).toBe(true);
    });
});

describe("extensible matching-rule applicability (M4)", () => {
    const subtype = ObjectIdentifier.fromString("1.2.3.10");
    const friend = ObjectIdentifier.fromString("1.2.3.11");
    const selectedTypes = [TYPE, subtype, friend];

    function extensible(dnAttributes = false): Filter {
        return { item: { extensibleMatch: new MatchingRuleAssertion([RULE], TYPE, value("assertion"), dnAttributes) } };
    }

    function applicabilitySettings(compatible: typeof TYPE[], performExactly = false, matchedValuesOnly = false): EvaluateFilterSettings {
        return {
            ...settings("extensibleMatch", matchedValuesOnly),
            getFriends: () => [friend],
            isAttributeSubtype: (a, b) => a.isEqualTo(b) || (a.isEqualTo(subtype) && b.isEqualTo(TYPE)),
            isMatchingRuleCompatibleWithAttributeType: (rule, type) => rule.isEqualTo(RULE) && compatible.some((allowed) => allowed.isEqualTo(type)),
            performExactly,
        };
    }

    function entry(type: typeof TYPE, text = "true", contextual = false): EntryInformation {
        return new EntryInformation({ rdnSequence: [] }, true, [{ attribute: new Attribute(
            type,
            contextual ? [] : [value(text)],
            contextual ? [new Attribute_valuesWithContext_Item(value(text), [new Context(RULE, [value("context")])])] : undefined,
        ) }]);
    }

    it.each([false, true])("rejects an incompatible explicitly asserted type even with no stored attribute, performExactly=%s", (performExactly) => {
        const options = applicabilitySettings([subtype, friend], performExactly);
        for (const entries of [[entry(TYPE)], [entry(subtype)], [new EntryInformation({ rdnSequence: [] })]]) {
            if (performExactly) {
                expect(() => evaluateFilter(extensible(), entries, options)).toThrow(CannotPerformExactly);
            } else {
                expect(evaluateFilter(extensible(), entries, options).matched).toBeUndefined();
                expect(evaluateFilter({ not: extensible() }, entries, options).matched).toBeUndefined();
            }
        }
    });

    describe.each([false, true])("performExactly=%s", (performExactly) => {
        it.each([subtype, friend])("checks the actual selected attribute type %s", (selected) => {
            const matcher = vi.fn(() => true);
            const options = { ...applicabilitySettings([TYPE], performExactly), getEqualityMatcher: () => matcher };
            for (const contextual of [false, true]) {
                const entries = [entry(selected, "true", contextual)];
                if (performExactly) {
                    expect(() => evaluateFilter(extensible(), entries, options)).toThrow(CannotPerformExactly);
                } else {
                    expect(evaluateFilter(extensible(), entries, options).matched).toBeUndefined();
                    expect(evaluateFilter({ not: extensible() }, entries, options).matched).toBeUndefined();
                }
            }
            expect(matcher).not.toHaveBeenCalled();
        });

        it("rejects an untyped assertion with no compatible attribute", () => {
            const filter: Filter = { item: { extensibleMatch: new MatchingRuleAssertion([RULE], undefined, value("assertion")) } };
            const options = applicabilitySettings([], performExactly);
            if (performExactly) {
                expect(() => evaluateFilter(filter, [entry(TYPE)], options)).toThrow(CannotPerformExactly);
            } else {
                expect(evaluateFilter(filter, [entry(TYPE)], options).matched).toBeUndefined();
                expect(evaluateFilter({ not: filter }, [entry(TYPE)], options).matched).toBeUndefined();
            }
        });

        it("checks default-profile compatibility on includeSubtypes supertypes and untyped profiles, including empty default-value sets", () => {
            const subtypeExtensible: Filter = { item: { extensibleMatch: new MatchingRuleAssertion([RULE], subtype, value("assertion")) } };
            const untypedExtensible: Filter = { item: { extensibleMatch: new MatchingRuleAssertion([RULE], undefined, value("assertion")) } };
            const entries = [new EntryInformation({ rdnSequence: [] })];
            for (const defaultValues of [[], [new RequestAttribute_defaultValues_Item(undefined, [value("true")])]]) {
                const supertypeOptions = {
                    ...applicabilitySettings([subtype], performExactly),
                    requestAttributes: new Map([[TYPE.toString(), new RequestAttribute(TYPE, true, undefined, defaultValues)]]),
                };
                const untypedOptions = {
                    ...applicabilitySettings([TYPE], performExactly),
                    requestAttributes: new Map([[friend.toString(), new RequestAttribute(friend, undefined, undefined, defaultValues)]]),
                };
                if (performExactly) {
                    expect(() => evaluateFilter(subtypeExtensible, entries, supertypeOptions)).toThrow(CannotPerformExactly);
                    expect(() => evaluateFilter(untypedExtensible, entries, untypedOptions)).toThrow(CannotPerformExactly);
                } else {
                    expect(evaluateFilter(subtypeExtensible, entries, supertypeOptions).matched).toBeUndefined();
                    expect(evaluateFilter(untypedExtensible, entries, untypedOptions).matched).toBeUndefined();
                }
                // A friend's RequestAttribute profile does not apply to a typed assertion on TYPE (X.501 §8.7, §16.10.2).
                expect(evaluateFilter(extensible(), entries, untypedOptions).matched).toBe(false);
            }
        });

        it("checks selected distinguished-name attributes too", () => {
            const namedEntry = new EntryInformation({ rdnSequence: [[new AttributeTypeAndValue(subtype, value("true"))]] });
            const options = applicabilitySettings([TYPE], performExactly);
            if (performExactly) {
                expect(() => evaluateFilter(extensible(true), [namedEntry], options)).toThrow(CannotPerformExactly);
            } else {
                expect(evaluateFilter(extensible(true), [namedEntry], options).matched).toBeUndefined();
            }
        });
    });

    it.each([false, true])("does not invoke the matcher on incompatible siblings, matchedValuesOnly=%s", (matchedValuesOnly) => {
        for (const performExactly of [false, true]) {
            const options = applicabilitySettings([TYPE], performExactly, matchedValuesOnly);
            for (const reverse of [false, true]) {
                const attributes = [entry(TYPE, "false").information![0], entry(friend, "true").information![0]];
                const mixedEntry = new EntryInformation({ rdnSequence: [] }, true, reverse ? attributes.reverse() : attributes);
                expect(evaluateFilter(extensible(), [mixedEntry], options).matched).toBe(false);
            }
        }
    });

    it.each(selectedTypes)("still matches compatible selected type %s and reports its actual type", (selected) => {
        const result = evaluateFilter(extensible(), [entry(selected)], applicabilitySettings(selectedTypes, true, true));
        expect(result.matched).toBe(true);
        expect(result.matchedValues).toHaveLength(1);
        expect(result.matchedValues![0].entryIndex).toBe(0);
        expect(result.matchedValues![0].attributes[0].type_.isEqualTo(selected)).toBe(true);
        expect([...result.contributingEntries]).toEqual([0]);
    });

    it("permits compatible direct and includeSubtypes supertype default profiles, but ignores friend profiles", () => {
        const subtypeExtensible: Filter = { item: { extensibleMatch: new MatchingRuleAssertion([RULE], subtype, value("assertion")) } };
        const entries = [new EntryInformation({ rdnSequence: [] })];
        const supertypeDefaults = {
            ...applicabilitySettings(selectedTypes, true),
            requestAttributes: new Map([[TYPE.toString(), new RequestAttribute(TYPE, true, undefined, [
                new RequestAttribute_defaultValues_Item(undefined, [value("true")]),
            ])]]),
        };
        expect(evaluateFilter(subtypeExtensible, entries, supertypeDefaults).matched).toBe(true);

        const withoutIncludeSubtypes = {
            ...applicabilitySettings(selectedTypes, true),
            requestAttributes: new Map([[TYPE.toString(), new RequestAttribute(TYPE, false, undefined, [
                new RequestAttribute_defaultValues_Item(undefined, [value("true")]),
            ])]]),
        };
        expect(evaluateFilter(subtypeExtensible, entries, withoutIncludeSubtypes).matched).toBe(false);

        const friendDefaults = {
            ...applicabilitySettings(selectedTypes, true),
            requestAttributes: new Map([[friend.toString(), new RequestAttribute(friend, undefined, undefined, [
                new RequestAttribute_defaultValues_Item(undefined, [value("true")]),
            ])]]),
        };
        expect(evaluateFilter(extensible(), entries, friendDefaults).matched).toBe(false);
    });

    it.each([false, true])("evaluates all compatible requestAttributes profiles for untyped extensibleMatch, performExactly=%s", (performExactly) => {
        const untypedExtensible: Filter = { item: { extensibleMatch: new MatchingRuleAssertion([RULE], undefined, value("assertion")) } };
        const unprofiled = ObjectIdentifier.fromString("1.2.3.99");
        const options = {
            ...applicabilitySettings([TYPE, subtype, unprofiled], performExactly),
            requestAttributes: new Map([
                [friend.toString(), new RequestAttribute(friend, undefined, undefined, [
                    new RequestAttribute_defaultValues_Item(undefined, [value("true")]),
                ])],
                [TYPE.toString(), new RequestAttribute(TYPE, undefined, undefined, undefined)],
                [subtype.toString(), new RequestAttribute(subtype, undefined, undefined, [
                    new RequestAttribute_defaultValues_Item(undefined, [value("true")]),
                ])],
            ]),
        };
        // Skips incompatible `friend` and default-less `TYPE` to match `subtype` defaults.
        expect(evaluateFilter(untypedExtensible, [new EntryInformation({ rdnSequence: [] })], options).matched).toBe(true);
        // Stored `TYPE` = "false" does not block absent `subtype`'s defaults from matching.
        expect(evaluateFilter(untypedExtensible, [entry(TYPE, "false")], options).matched).toBe(true);
        // Stored `subtype` = "false" prevents `subtype` defaults from being used, and unprofiled attributes are ignored (X.501 §16.6).
        const nonMatchingEntry = new EntryInformation({ rdnSequence: [] }, true, [
            entry(subtype, "false").information![0],
            entry(unprofiled, "true").information![0],
        ]);
        expect(evaluateFilter(untypedExtensible, [nonMatchingEntry], options).matched).toBe(false);
    });
});

describe("contextPresent with matchedValuesOnly (X.511 §11.2.2.a)", () => {
    it.each([false, true])("retains only context-matching values when matchedValuesOnly=%s", (matchedValuesOnly) => {
        const subtype = ObjectIdentifier.fromString("1.2.3.12");
        const en = value("en");
        const fr = value("fr");
        const filter: Filter = {
            item: {
                contextPresent: new AttributeTypeAssertion(TYPE, [
                    new ContextAssertion(RULE, [en]),
                ]),
            },
        };
        const matchVwc = new Attribute_valuesWithContext_Item(value("hello"), [new Context(RULE, [en])]);
        const nonMatchVwc = new Attribute_valuesWithContext_Item(value("bonjour"), [new Context(RULE, [fr])]);
        const subMatchVwc = new Attribute_valuesWithContext_Item(value("hi"), [new Context(RULE, [en])]);
        const entry = new EntryInformation({ rdnSequence: [] }, true, [
            { attribute: new Attribute(TYPE, [value("plain")], [matchVwc, nonMatchVwc]) },
            { attribute: new Attribute(subtype, [], [nonMatchVwc]) },
            { attribute: new Attribute(ObjectIdentifier.fromString("1.2.3.13"), [], [subMatchVwc]) },
        ]);
        const options: EvaluateFilterSettings = {
            ...settings("equality", matchedValuesOnly),
            determineAbsentMatch: () => false,
            getContextMatcher: () => (asserted, stored) => {
                for (const s of stored) {
                    if (s.utf8String === asserted.utf8String) {
                        return true;
                    }
                }
                return false;
            },
            isAttributeSubtype: (a, b) => a.isEqualTo(b)
                || (a.isEqualTo(subtype) && b.isEqualTo(TYPE))
                || (a.toString() === "1.2.3.13" && b.isEqualTo(TYPE)),
        };

        const result = evaluateFilter(filter, [entry], options);
        expect(result.matched).toBe(true);
        if (matchedValuesOnly) {
            expect(result.matchedValues).toHaveLength(1);
            const attrs = result.matchedValues![0].attributes;
            // Only the two attributes whose assertion was TRUE are included, with non-matching values omitted
            expect(attrs).toHaveLength(2);
            expect(attrs[0].type_.isEqualTo(TYPE)).toBe(true);
            expect(attrs[0].values).toEqual([]);
            expect(attrs[0].valuesWithContext).toEqual([matchVwc]);
            expect(attrs[1].type_.toString()).toBe("1.2.3.13");
            expect(attrs[1].valuesWithContext).toEqual([subMatchVwc]);
        } else {
            expect(result.matchedValues).toEqual([]);
        }

        // Negated contextPresent has no matchedValues effect (X.511 §11.2.2.a bullet 3)
        const nonMatchingEntry = new EntryInformation({ rdnSequence: [] }, true, [
            { attribute: new Attribute(TYPE, [], [nonMatchVwc]) },
        ]);
        const negResult = evaluateFilter({ not: filter }, [nonMatchingEntry], options);
        expect(negResult.matched).toBe(true);
        expect(negResult.matchedValues).toBeUndefined();
    });
});

describe("requestAttributes profile lookup (X.501 §8.7, §16.6, §16.10.2)", () => {
    const grandparent = ObjectIdentifier.fromString("1.2.3.10");
    const parent = ObjectIdentifier.fromString("1.2.3.11");
    const friend = ObjectIdentifier.fromString("1.2.3.12");
    const emptyEntries = [new EntryInformation({ rdnSequence: [] })];

    const hierarchySubtype: EvaluateFilterSettings["isAttributeSubtype"] = (a, b) => (
        a.isEqualTo(b)
        || (a.isEqualTo(TYPE) && (b.isEqualTo(parent) || b.isEqualTo(grandparent)))
        || (a.isEqualTo(parent) && b.isEqualTo(grandparent))
    );

    describe.each<Kind>(["equality", "approximateMatch", "greaterOrEqual", "lessOrEqual", "substrings", "extensibleMatch"])("%s", (kind) => {
        it("uses includeSubtypes supertype defaults (preferring most specific supertype) and ignores friend profiles", () => {
            const base: EvaluateFilterSettings = {
                ...settings(kind),
                getFriends: () => [friend],
                isAttributeSubtype: hierarchySubtype,
            };

            // Friend profiles never supply defaults (even empty `[]` all-values defaults or invalid values).
            for (const friendDefaults of [[], [new RequestAttribute_defaultValues_Item(undefined, [value("throw")])]]) {
                const withFriendProfile: EvaluateFilterSettings = {
                    ...base,
                    requestAttributes: new Map([[friend.toString(), new RequestAttribute(friend, true, undefined, friendDefaults)]]),
                };
                expect(evaluateFilter(leaf(kind), emptyEntries, withFriendProfile).matched).toBe(false);
            }

            // Supertype without includeSubtypes does not apply to subtype TYPE.
            const withoutSubtypes: EvaluateFilterSettings = {
                ...base,
                requestAttributes: new Map([[parent.toString(), new RequestAttribute(parent, undefined, undefined, [])]]),
            };
            expect(evaluateFilter(leaf(kind), emptyEntries, withoutSubtypes).matched).toBe(false);

            // Most specific includeSubtypes supertype (`parent`) wins over `grandparent` regardless of Map order.
            const parentProfile = new RequestAttribute(parent, true, undefined, [
                new RequestAttribute_defaultValues_Item(undefined, [value("true")]),
            ]);
            const grandparentProfile = new RequestAttribute(grandparent, true, undefined, [
                new RequestAttribute_defaultValues_Item(undefined, [value("false")]),
            ]);
            for (const entries of [
                [[parent.toString(), parentProfile], [grandparent.toString(), grandparentProfile]] as const,
                [[grandparent.toString(), grandparentProfile], [parent.toString(), parentProfile]] as const,
            ]) {
                expect(evaluateFilter(leaf(kind), emptyEntries, {
                    ...base,
                    requestAttributes: new Map(entries),
                }).matched).toBe(true);
            }

            // A direct profile for TYPE (even without defaultValues) overrides a supertype profile.
            const overridden: EvaluateFilterSettings = {
                ...base,
                requestAttributes: new Map([
                    [parent.toString(), parentProfile],
                    [TYPE.toString(), new RequestAttribute(TYPE)],
                ]),
            };
            expect(evaluateFilter(leaf(kind), emptyEntries, overridden).matched).toBe(false);
        });

        it("applies defaultValues only when no member of the family grouping holds the attribute or a subtype, ignoring non-matching friends (X.501 §16.10.2.d, X.511 §7.8.2, §7.13)", () => {
            const subtype = ObjectIdentifier.fromString("1.2.3.14");
            const otherType = ObjectIdentifier.fromString("1.2.3.13");
            const profile = new RequestAttribute(TYPE, undefined, undefined, [
                new RequestAttribute_defaultValues_Item(undefined, [value("true")]),
            ]);
            const options: EvaluateFilterSettings = {
                ...settings(kind, true),
                getFriends: () => [friend],
                isAttributeSubtype: (a, b) => a.isEqualTo(b) || (a.isEqualTo(subtype) && b.isEqualTo(TYPE)),
                requestAttributes: new Map([[TYPE.toString(), profile]]),
            };
            const emptyMember = new EntryInformation({ rdnSequence: [] });
            const nonMatchingMember = new EntryInformation({ rdnSequence: [] }, true, [
                { attribute: new Attribute(TYPE, [value("false")]) },
            ]);
            const nonMatchingSubtypeMember = new EntryInformation({ rdnSequence: [] }, true, [
                { attribute: new Attribute(subtype, [value("false")]) },
            ]);
            const nonMatchingFriendMember = new EntryInformation({ rdnSequence: [] }, true, [
                { attribute: new Attribute(friend, [value("false")]) },
            ]);
            const matchingFriendMember = new EntryInformation({ rdnSequence: [] }, true, [
                { attribute: new Attribute(friend, [value("true")]) },
            ]);

            // If ANY member in the family grouping holds TYPE or a subtype of TYPE, defaults do not kick in.
            for (const grouping of [
                [emptyMember, nonMatchingMember],
                [nonMatchingMember, emptyMember],
                [emptyMember, nonMatchingSubtypeMember],
            ]) {
                const res = evaluateFilter(leaf(kind), grouping, options);
                expect(res.matched).toBe(false);
                expect([...res.contributingEntries]).toEqual([]);
                expect(res.matchedValues).toEqual([]);
            }

            // A non-matching friend does not count as presence of TYPE, so TYPE's defaultValues still apply.
            const friendNonMatchRes = evaluateFilter(leaf(kind), [emptyMember, nonMatchingFriendMember], options);
            expect(friendNonMatchRes.matched).toBe(true);
            expect([...friendNonMatchRes.contributingEntries]).toEqual([]);
            expect(friendNonMatchRes.matchedValues).toEqual([]);

            // A matching friend satisfies the assertion directly and marks that member as contributing.
            const friendMatchRes = evaluateFilter(leaf(kind), [emptyMember, matchingFriendMember], options);
            expect(friendMatchRes.matched).toBe(true);
            expect([...friendMatchRes.contributingEntries]).toEqual([1]);
            expect(friendMatchRes.matchedValues).toHaveLength(1);
            expect(friendMatchRes.matchedValues![0].attributes[0].type_.isEqualTo(friend)).toBe(true);

            // When NO member holds TYPE, defaults match without marking non-holding members as contributing.
            const otherMember = new EntryInformation({ rdnSequence: [] }, true, [
                { attribute: new Attribute(otherType, [value("true")]) },
            ]);
            const compoundFilter: Filter = {
                and: [
                    { item: { equality: new AttributeValueAssertion(otherType, value("assertion")) } },
                    leaf(kind),
                ],
            };
            const res = evaluateFilter(compoundFilter, [emptyMember, otherMember], options);
            expect(res.matched).toBe(true);
            expect([...res.contributingEntries]).toEqual([1]);
        });
    });

    it("checks presence across the whole family grouping for untyped extensibleMatch defaults", () => {
        const typeA = ObjectIdentifier.fromString("1.2.3.21");
        const typeB = ObjectIdentifier.fromString("1.2.3.22");
        const typeC = ObjectIdentifier.fromString("1.2.3.23");
        const untyped: Filter = { item: { extensibleMatch: new MatchingRuleAssertion([RULE], undefined, value("assertion")) } };
        const memberA = new EntryInformation({ rdnSequence: [] }, true, [{ attribute: new Attribute(typeA, [value("false")]) }]);
        const memberB = new EntryInformation({ rdnSequence: [] }, true, [{ attribute: new Attribute(typeB, [value("false")]) }]);
        const defaultTrue = [new RequestAttribute_defaultValues_Item(undefined, [value("true")])];

        const bothPresent: EvaluateFilterSettings = {
            ...settings("extensibleMatch"),
            requestAttributes: new Map([
                [typeA.toString(), new RequestAttribute(typeA, undefined, undefined, defaultTrue)],
                [typeB.toString(), new RequestAttribute(typeB, undefined, undefined, defaultTrue)],
            ]),
        };
        // Should not match because both values are non-matching, despite defaulting to true.
        expect(evaluateFilter(untyped, [memberA, memberB], bothPresent).matched).toBe(false);

        const thirdAbsent: EvaluateFilterSettings = {
            ...bothPresent,
            requestAttributes: new Map([
                ...bothPresent.requestAttributes!,
                [typeC.toString(), new RequestAttribute(typeC, undefined, undefined, defaultTrue)],
            ]),
        };
        const res = evaluateFilter(untyped, [memberA, memberB], thirdAbsent);
        expect(res.matched).toBe(true);
        expect([...res.contributingEntries]).toEqual([]);
    });
});

describe("matchedValues deduplication by reference", () => {
    it.each(["and", "or"] as const)("deduplicates plain and contextual values matched across %s subfilters", (combinator) => {
        const plainMatch = value("true");
        const plainNonMatch = value("false");
        const vwcMatch = new Attribute_valuesWithContext_Item(value("true"), [new Context(RULE, [value("en")])]);
        const vwcNonMatch = new Attribute_valuesWithContext_Item(value("false"), [new Context(RULE, [value("fr")])]);
        const entry = new EntryInformation({ rdnSequence: [] }, true, [
            { attribute: new Attribute(TYPE, [plainMatch, plainNonMatch], [vwcMatch, vwcNonMatch]) },
        ]);
        const subfilters: Filter[] = [leaf("equality"), leaf("substrings"), leaf("extensibleMatch")];
        const filter: Filter = combinator === "and" ? { and: subfilters } : { or: subfilters };

        const result = evaluateFilter(filter, [entry], settings("equality", true));
        expect(result.matched).toBe(true);
        expect(result.matchedValues).toHaveLength(1);
        expect(result.matchedValues![0].entryIndex).toBe(0);
        expect(result.matchedValues![0].attributes).toHaveLength(1);
        const attr = result.matchedValues![0].attributes[0];
        expect(attr.type_).toBe(TYPE);
        expect(attr.values).toHaveLength(1);
        expect(attr.values[0]).toBe(plainMatch);
        expect(attr.valuesWithContext).toHaveLength(1);
        expect(attr.valuesWithContext![0]).toBe(vwcMatch);
    });

    it("merges overlapping values from OR branches and omits empty valuesWithContext", () => {
        const v1 = value("v1");
        const v2 = value("v2");
        const v3 = value("v3");
        const vwc1 = new Attribute_valuesWithContext_Item(value("v2"), [new Context(RULE, [value("ctx")])]);
        const eqByText = createEqualityMatcher(
            (el) => el.utf8String,
            (assertion, stored) => assertion.split(",").includes(stored.utf8String),
        );
        const options: EvaluateFilterSettings = {
            ...settings("equality", true),
            getEqualityMatcher: () => eqByText,
        };

        // Plain-only merge keeps valuesWithContext undefined.
        const plainEntry = new EntryInformation({ rdnSequence: [] }, true, [
            { attribute: new Attribute(TYPE, [v1, v2, v3]) },
        ]);
        const filter: Filter = {
            or: [
                { item: { equality: new AttributeValueAssertion(TYPE, value("v1,v2")) } },
                { item: { equality: new AttributeValueAssertion(TYPE, value("v2,v3")) } },
            ],
        };
        const plainRes = evaluateFilter(filter, [plainEntry], options);
        expect(plainRes.matched).toBe(true);
        expect(plainRes.matchedValues).toHaveLength(1);
        expect(plainRes.matchedValues![0].attributes).toHaveLength(1);
        const plainAttr = plainRes.matchedValues![0].attributes[0];
        expect(plainAttr.values).toEqual([v1, v2, v3]);
        expect(plainAttr.values[0]).toBe(v1);
        expect(plainAttr.values[1]).toBe(v2);
        expect(plainAttr.values[2]).toBe(v3);
        expect(plainAttr.valuesWithContext).toBeUndefined();

        // Merging a plain-only branch with a contextual branch preserves both and deduplicates vwc1.
        const mixedEntry = new EntryInformation({ rdnSequence: [] }, true, [
            { attribute: new Attribute(TYPE, [v1], [vwc1]) },
        ]);
        const mixedRes = evaluateFilter(
            {
                or: [
                    { item: { equality: new AttributeValueAssertion(TYPE, value("v1")) } },
                    { item: { equality: new AttributeValueAssertion(TYPE, value("v2")) } },
                    { item: { contextPresent: new AttributeTypeAssertion(TYPE, [new ContextAssertion(RULE, [value("ctx")])]) } },
                ],
            },
            [mixedEntry],
            { ...options, determineAbsentMatch: () => false },
        );
        expect(mixedRes.matched).toBe(true);
        expect(mixedRes.matchedValues).toHaveLength(1);
        expect(mixedRes.matchedValues![0].attributes).toHaveLength(1);
        const mixedAttr = mixedRes.matchedValues![0].attributes[0];
        expect(mixedAttr.values).toEqual([v1]);
        expect(mixedAttr.values[0]).toBe(v1);
        expect(mixedAttr.valuesWithContext).toHaveLength(1);
        expect(mixedAttr.valuesWithContext![0]).toBe(vwc1);
    });

    it("deduplicates strictly by reference, keeping distinct objects with equal encodings", () => {
        const v1 = value("true");
        const v2 = value("true");
        const vwc1 = new Attribute_valuesWithContext_Item(v1, [new Context(RULE, [value("en")])]);
        const vwc2 = new Attribute_valuesWithContext_Item(v1, [new Context(RULE, [value("fr")])]);
        const entry = new EntryInformation({ rdnSequence: [] }, true, [
            { attribute: new Attribute(TYPE, [v1, v2, v1], [vwc1, vwc2, vwc1]) },
        ]);

        const res = evaluateFilter({ and: [leaf("equality"), leaf("equality")] }, [entry], settings("equality", true));
        expect(res.matched).toBe(true);
        expect(res.matchedValues).toHaveLength(1);
        const attr = res.matchedValues![0].attributes[0];
        expect(attr.values).toHaveLength(2);
        expect(attr.values[0]).toBe(v1);
        expect(attr.values[1]).toBe(v2);
        expect(attr.valuesWithContext).toHaveLength(2);
        expect(attr.valuesWithContext![0]).toBe(vwc1);
        expect(attr.valuesWithContext![1]).toBe(vwc2);
    });

    it("keeps shared value references separate across distinct attribute types and family members", () => {
        const otherType = ObjectIdentifier.fromString("2.5.4.4");
        const shared = value("true");
        const entry0 = new EntryInformation({ rdnSequence: [] }, true, [
            { attribute: new Attribute(TYPE, [shared]) },
            { attribute: new Attribute(otherType, [shared]) },
        ]);
        const entry1 = new EntryInformation({ rdnSequence: [] }, true, [
            { attribute: new Attribute(TYPE, [shared]) },
        ]);
        const filter: Filter = {
            and: [
                leaf("equality"),
                leaf("substrings"),
                { item: { equality: new AttributeValueAssertion(otherType, value("assertion")) } },
            ],
        };

        const res = evaluateFilter(filter, [entry0, entry1], settings("equality", true));
        expect(res.matched).toBe(true);
        expect(res.matchedValues).toHaveLength(2);
        expect(res.matchedValues![0].entryIndex).toBe(0);
        expect(res.matchedValues![0].attributes).toHaveLength(2);
        expect(res.matchedValues![0].attributes[0].type_).toBe(TYPE);
        expect(res.matchedValues![0].attributes[0].values).toEqual([shared]);
        expect(res.matchedValues![0].attributes[1].type_).toBe(otherType);
        expect(res.matchedValues![0].attributes[1].values).toEqual([shared]);
        expect(res.matchedValues![1].entryIndex).toBe(1);
        expect(res.matchedValues![1].attributes).toHaveLength(1);
        expect(res.matchedValues![1].attributes[0].type_).toBe(TYPE);
        expect(res.matchedValues![1].attributes[0].values).toEqual([shared]);
    });

    it("deduplicates DN attribute values and duplicate attributes within a single item evaluation", () => {
        const shared = value("true");
        const vwc = new Attribute_valuesWithContext_Item(shared, [new Context(RULE, [value("ctx")])]);
        const sameOidDifferentInstance = ObjectIdentifier.fromString(TYPE.toString());
        const entry = new EntryInformation(
            { rdnSequence: [[new AttributeTypeAndValue(sameOidDifferentInstance, shared)]] },
            true,
            [
                { attribute: new Attribute(TYPE, [shared, shared], [vwc, vwc]) },
                { attribute: new Attribute(sameOidDifferentInstance, [shared], [vwc]) },
            ],
        );
        const options: EvaluateFilterSettings = {
            ...settings("equality", true),
            dnAttribute: true,
        };

        for (const filter of [
            leaf("equality"),
            leaf("extensibleMatch"),
            { item: { contextPresent: new AttributeTypeAssertion(TYPE, [new ContextAssertion(RULE, [value("ctx")])]) } } as Filter,
        ]) {
            const res = evaluateFilter(filter, [entry], options);
            expect(res.matched).toBe(true);
            expect(res.matchedValues).toHaveLength(1);
            expect(res.matchedValues![0].attributes).toHaveLength(1);
            const attr = res.matchedValues![0].attributes[0];
            expect(attr.values).toHaveLength(1);
            expect(attr.values[0]).toBe(shared);
            expect(attr.valuesWithContext).toHaveLength(1);
            expect(attr.valuesWithContext![0]).toBe(vwc);
        }

        // Direct item-level evaluators also deduplicate.
        const eqAttrs = evaluateEquality(new AttributeValueAssertion(TYPE, value("assertion")), entry, options);
        expect(Array.isArray(eqAttrs)).toBe(true);
        expect(eqAttrs).toHaveLength(1);
        expect((eqAttrs as Attribute[])[0].values).toEqual([shared]);
        expect((eqAttrs as Attribute[])[0].valuesWithContext).toEqual([vwc]);

        const mraAttrs = evaluateMatchingRuleAssertion(new MatchingRuleAssertion([RULE], TYPE, value("assertion"), true), entry, options);
        expect(Array.isArray(mraAttrs)).toBe(true);
        expect(mraAttrs).toHaveLength(1);
        expect((mraAttrs as Attribute[])[0].values).toEqual([shared]);
        expect((mraAttrs as Attribute[])[0].valuesWithContext).toEqual([vwc]);

        const ataAttrs = evaluateAttributeTypeAssertion(new AttributeTypeAssertion(TYPE, [new ContextAssertion(RULE, [value("ctx")])]), entry, options);
        expect(Array.isArray(ataAttrs)).toBe(true);
        expect(ataAttrs).toHaveLength(1);
        expect((ataAttrs as Attribute[])[0].values).toEqual([shared]);
        expect((ataAttrs as Attribute[])[0].valuesWithContext).toEqual([vwc]);
    });

    it("rolls back matched values from failed or indeterminate AND branches inside OR without leaking them", () => {
        const typeA = ObjectIdentifier.fromString("1.2.3.31");
        const typeB = ObjectIdentifier.fromString("1.2.3.32");
        const typeC = ObjectIdentifier.fromString("1.2.3.33");
        const typeD = ObjectIdentifier.fromString("1.2.3.34");
        const valA = value("true");
        const valC = value("true");
        const entry = new EntryInformation({ rdnSequence: [] }, true, [
            { attribute: new Attribute(typeA, [valA]) },
            { attribute: new Attribute(typeB, [value("false")]) },
            { attribute: new Attribute(typeC, [valC]) },
            { attribute: new Attribute(typeD, [value("unknown")]) },
        ]);
        const eq = (t: ObjectIdentifier): Filter => ({ item: { equality: new AttributeValueAssertion(t, value("assertion")) } });
        const options = settings("equality", true);

        // Failed AND branch: typeA matched before typeB failed, so typeA must not leak.
        const orWithFailedAnd: Filter = {
            or: [
                { and: [eq(typeA), eq(typeB)] },
                { and: [eq(typeC), eq(typeC)] },
            ],
        };
        const res1 = evaluateFilter(orWithFailedAnd, [entry], options);
        expect(res1.matched).toBe(true);
        expect(res1.matchedValues).toHaveLength(1);
        expect(res1.matchedValues![0].attributes).toHaveLength(1);
        expect(res1.matchedValues![0].attributes[0].type_).toBe(typeC);
        expect(res1.matchedValues![0].attributes[0].values).toEqual([valC]);

        // Indeterminate AND branch: typeA matched before typeD was undefined, followed by another match.
        const orWithUndefAnd: Filter = {
            or: [
                { and: [eq(typeA), eq(typeD), eq(typeA)] },
                eq(typeC),
            ],
        };
        const res2 = evaluateFilter(orWithUndefAnd, [entry], options);
        expect(res2.matched).toBe(true);
        expect(res2.matchedValues).toHaveLength(1);
        expect(res2.matchedValues![0].attributes).toHaveLength(1);
        expect(res2.matchedValues![0].attributes[0].type_).toBe(typeC);
        expect(res2.matchedValues![0].attributes[0].values).toEqual([valC]);

        // Negated branch inside OR does not collect matched values.
        const orWithNot: Filter = {
            or: [
                { not: eq(typeA) },
                eq(typeC),
            ],
        };
        const res3 = evaluateFilter(orWithNot, [entry], options);
        expect(res3.matched).toBe(true);
        expect(res3.matchedValues).toHaveLength(1);
        expect(res3.matchedValues![0].attributes).toHaveLength(1);
        expect(res3.matchedValues![0].attributes[0].type_).toBe(typeC);
        expect(res3.matchedValues![0].attributes[0].values).toEqual([valC]);
    });
});

describe("requestAttributes defaultValues entryType", () => {
    const ocPerson = ObjectIdentifier.fromString("2.5.6.6");
    const ocDevice = ObjectIdentifier.fromString("2.5.6.14");
    const ocOrg = ObjectIdentifier.fromString("2.5.6.4");
    const objectClassAttrType = ObjectIdentifier.fromString("2.5.4.0");

    describe.each<Kind>(["equality", "approximateMatch", "greaterOrEqual", "lessOrEqual", "substrings", "extensibleMatch"])("%s", (kind) => {
        it("applies defaults only when the entry has the item's entryType, ignoring non-matching entryTypes", () => {
            const matcher = vi.fn(compareStored);
            const profile = new RequestAttribute(TYPE, undefined, undefined, [
                new RequestAttribute_defaultValues_Item(ocPerson, [value("true")]),
                new RequestAttribute_defaultValues_Item(ocOrg, [value("throw")]),
            ]);
            const base: EvaluateFilterSettings = {
                ...settings(kind, true),
                getEqualityMatcher: () => matcher,
                getApproximateMatcher: () => matcher,
                getOrderingMatcher: () => matcher,
                getSubstringsMatcher: () => matcher,
                requestAttributes: new Map([[TYPE.toString(), profile]]),
            };
            const emptyEntry = new EntryInformation({ rdnSequence: [] });

            // Entry with ocPerson matches ocPerson default and ignores ocOrg's throwing default.
            const matchRes = evaluateFilter(leaf(kind), [emptyEntry], {
                ...base,
                entryHasObjectClass: (oc) => oc.isEqualTo(ocPerson),
            });
            expect(matchRes.matched).toBe(true);
            expect(matchRes.matchedValues).toEqual([]);
            expect([...matchRes.contributingEntries]).toEqual([]);
            expect(matcher).toHaveBeenCalledTimes(1);

            // Entry with ocDevice matches neither default; matcher is not invoked.
            matcher.mockClear();
            const nonMatchRes = evaluateFilter(leaf(kind), [emptyEntry], {
                ...base,
                entryHasObjectClass: (oc) => oc.isEqualTo(ocDevice),
            });
            expect(nonMatchRes.matched).toBe(false);
            expect(nonMatchRes.matchedValues).toEqual([]);
            expect([...nonMatchRes.contributingEntries]).toEqual([]);
            expect(matcher).not.toHaveBeenCalled();

            // Negated filter becomes true when entry definitely lacks entryType.
            expect(evaluateFilter({ not: leaf(kind) }, [emptyEntry], {
                ...base,
                entryHasObjectClass: (oc) => oc.isEqualTo(ocDevice),
            }).matched).toBe(true);
        });

        it("combines unscoped defaults with matching entryType defaults in a single batch", () => {
            const matcher = vi.fn(compareStored);
            const profile = new RequestAttribute(TYPE, undefined, undefined, [
                new RequestAttribute_defaultValues_Item(undefined, [value("false")]),
                new RequestAttribute_defaultValues_Item(ocPerson, [value("true")]),
                new RequestAttribute_defaultValues_Item(ocOrg, [value("throw")]),
            ]);
            const options: EvaluateFilterSettings = {
                ...settings(kind),
                getEqualityMatcher: () => matcher,
                getApproximateMatcher: () => matcher,
                getOrderingMatcher: () => matcher,
                getSubstringsMatcher: () => matcher,
                requestAttributes: new Map([[TYPE.toString(), profile]]),
                entryHasObjectClass: (oc) => oc.isEqualTo(ocPerson),
            };
            const emptyEntry = new EntryInformation({ rdnSequence: [] });
            const res = evaluateFilter(leaf(kind), [emptyEntry], options);
            expect(res.matched).toBe(true);
            expect(matcher).toHaveBeenCalledTimes(1);
            expect((matcher.mock.calls[0][1] as Attribute).values.map((v) => v.utf8String)).toEqual(["false", "true"]);

            // Unscoped default still applies when entry does not match any entryType.
            matcher.mockClear();
            const resOther = evaluateFilter(leaf(kind), [emptyEntry], {
                ...options,
                entryHasObjectClass: () => false,
            });
            expect(resOther.matched).toBe(false);
            expect(matcher).toHaveBeenCalledTimes(1);
            expect((matcher.mock.calls[0][1] as Attribute).values.map((v) => v.utf8String)).toEqual(["false"]);
        });

        it("preserves three-valued logic when entryHasObjectClass is omitted, returns undefined, or throws", () => {
            const emptyEntry = new EntryInformation({ rdnSequence: [] });
            const unknownCallbacks: Array<EvaluateFilterSettings["entryHasObjectClass"]> = [
                undefined,
                () => undefined,
                () => { throw new Error("lookup failed"); },
            ];

            for (const entryHasObjectClass of unknownCallbacks) {
                for (const [defaultText, expected] of [
                    ["true", undefined],
                    ["unknown", undefined],
                    ["throw", undefined],
                    ["false", false],
                ] as const) {
                    const profile = new RequestAttribute(TYPE, undefined, undefined, [
                        new RequestAttribute_defaultValues_Item(ocPerson, [value(defaultText)]),
                    ]);
                    const options: EvaluateFilterSettings = {
                        ...settings(kind),
                        requestAttributes: new Map([[TYPE.toString(), profile]]),
                        entryHasObjectClass,
                    };
                    expect(evaluateFilter(leaf(kind), [emptyEntry], options).matched).toBe(expected);
                    expect(evaluateFilter({ not: leaf(kind) }, [emptyEntry], options).matched).toBe(
                        expected === undefined ? undefined : !expected,
                    );
                }

                // Empty values list on a scoped item cannot match even if the entry has entryType.
                const emptyScoped = new RequestAttribute(TYPE, undefined, undefined, [
                    new RequestAttribute_defaultValues_Item(ocPerson, []),
                ]);
                expect(evaluateFilter(leaf(kind), [emptyEntry], {
                    ...settings(kind),
                    requestAttributes: new Map([[TYPE.toString(), emptyScoped]]),
                    entryHasObjectClass,
                }).matched).toBe(false);

                // Denied matching value on a scoped item cannot match even if the entry has entryType.
                const deniedScoped = new RequestAttribute(TYPE, undefined, undefined, [
                    new RequestAttribute_defaultValues_Item(ocPerson, [value("true")]),
                ]);
                expect(evaluateFilter(leaf(kind), [emptyEntry], {
                    ...settings(kind),
                    permittedToMatch: (_type, stored) => !stored,
                    requestAttributes: new Map([[TYPE.toString(), deniedScoped]]),
                    entryHasObjectClass,
                }).matched).toBe(false);

                // Definite match from an unscoped default dominates an uncertain entryType item.
                const unscopedTrueProfile = new RequestAttribute(TYPE, undefined, undefined, [
                    new RequestAttribute_defaultValues_Item(undefined, [value("true")]),
                    new RequestAttribute_defaultValues_Item(ocPerson, [value("unknown")]),
                ]);
                expect(evaluateFilter(leaf(kind), [emptyEntry], {
                    ...settings(kind),
                    requestAttributes: new Map([[TYPE.toString(), unscopedTrueProfile]]),
                    entryHasObjectClass,
                }).matched).toBe(true);

                // Indeterminate unscoped default stays undefined even when uncertain entryType item would match.
                const unscopedUnknownProfile = new RequestAttribute(TYPE, undefined, undefined, [
                    new RequestAttribute_defaultValues_Item(undefined, [value("unknown")]),
                    new RequestAttribute_defaultValues_Item(ocPerson, [value("true")]),
                ]);
                expect(evaluateFilter(leaf(kind), [emptyEntry], {
                    ...settings(kind),
                    requestAttributes: new Map([[TYPE.toString(), unscopedUnknownProfile]]),
                    entryHasObjectClass,
                }).matched).toBeUndefined();
            }
        });

        it("relies on entryHasObjectClass rather than the entry's objectClass attribute", () => {
            const profile = new RequestAttribute(TYPE, undefined, undefined, [
                new RequestAttribute_defaultValues_Item(ocPerson, [value("true")]),
            ]);
            const entryWithOcAttr = new EntryInformation({ rdnSequence: [] }, true, [
                { attribute: new Attribute(objectClassAttrType, [_encodeObjectIdentifier(ocPerson, DER)]) },
            ]);
            const entryWithoutOcAttr = new EntryInformation({ rdnSequence: [] });

            // Presence of objectClass attribute in EntryInformation does not override entryHasObjectClass.
            expect(evaluateFilter(leaf(kind), [entryWithOcAttr], {
                ...settings(kind),
                requestAttributes: new Map([[TYPE.toString(), profile]]),
                entryHasObjectClass: () => false,
            }).matched).toBe(false);

            // Absence of objectClass attribute in EntryInformation does not prevent entryHasObjectClass from matching.
            expect(evaluateFilter(leaf(kind), [entryWithoutOcAttr], {
                ...settings(kind),
                requestAttributes: new Map([[TYPE.toString(), profile]]),
                entryHasObjectClass: (oc) => oc.isEqualTo(ocPerson),
            }).matched).toBe(true);
        });

        it("evaluates entryType across multi-member family groupings with each member's entry and index", () => {
            const member0 = new EntryInformation({ rdnSequence: [] });
            const member1 = new EntryInformation({ rdnSequence: [] });
            const member0WithType = new EntryInformation({ rdnSequence: [] }, true, [
                { attribute: new Attribute(TYPE, [value("false")]) },
            ]);
            const profile = new RequestAttribute(TYPE, undefined, undefined, [
                new RequestAttribute_defaultValues_Item(ocDevice, [value("true")]),
            ]);
            const seenCalls: Array<[string, EntryInformation, number]> = [];
            const entryHasObjectClass: EvaluateFilterSettings["entryHasObjectClass"] = (oc, entry, idx) => {
                seenCalls.push([oc.toString(), entry, idx]);
                if (idx === 0) {
                    return oc.isEqualTo(ocPerson);
                }
                return oc.isEqualTo(ocDevice);
            };
            const options: EvaluateFilterSettings = {
                ...settings(kind, true),
                requestAttributes: new Map([[TYPE.toString(), profile]]),
                entryHasObjectClass,
            };

            const res = evaluateFilter(leaf(kind), [member0, member1], options);
            expect(res.matched).toBe(true);
            expect([...res.contributingEntries]).toEqual([]);
            expect(res.matchedValues).toEqual([]);
            expect(seenCalls).toEqual([
                [ocDevice.toString(), member0, 0],
                [ocDevice.toString(), member1, 1],
            ]);

            // Definite true on member 1 dominates undefined/throwing check on member 0.
            expect(evaluateFilter(leaf(kind), [member0, member1], {
                ...options,
                entryHasObjectClass: (oc, _entry, idx) => {
                    if (idx === 0) {
                        throw new Error("unknown");
                    }
                    return oc.isEqualTo(ocDevice);
                },
            }).matched).toBe(true);

            // False on member 0 + undefined on member 1 yields undefined when default would match.
            expect(evaluateFilter(leaf(kind), [member0, member1], {
                ...options,
                entryHasObjectClass: (_oc, _entry, idx) => (idx === 0 ? false : undefined),
            }).matched).toBeUndefined();

            // Present attribute on member 0 suppresses defaults even though member 1 has ocDevice.
            seenCalls.length = 0;
            expect(evaluateFilter(leaf(kind), [member0WithType, member1], options).matched).toBe(false);
            expect(seenCalls).toEqual([]);
        });
    });

    it("applies entryType filtering per profile for untyped extensibleMatch", () => {
        const typeA = ObjectIdentifier.fromString("1.2.3.41");
        const typeB = ObjectIdentifier.fromString("1.2.3.42");
        const untyped: Filter = {
            item: { extensibleMatch: new MatchingRuleAssertion([RULE], undefined, value("assertion")) },
        };
        const emptyEntry = new EntryInformation({ rdnSequence: [] });
        const options: EvaluateFilterSettings = {
            ...settings("extensibleMatch"),
            requestAttributes: new Map([
                [typeA.toString(), new RequestAttribute(typeA, undefined, undefined, [
                    new RequestAttribute_defaultValues_Item(ocOrg, [value("true")]),
                ])],
                [typeB.toString(), new RequestAttribute(typeB, undefined, undefined, [
                    new RequestAttribute_defaultValues_Item(ocDevice, [value("true")]),
                ])],
            ]),
        };

        expect(evaluateFilter(untyped, [emptyEntry], {
            ...options,
            entryHasObjectClass: (oc) => oc.isEqualTo(ocDevice),
        }).matched).toBe(true);

        expect(evaluateFilter(untyped, [emptyEntry], {
            ...options,
            entryHasObjectClass: (oc) => oc.isEqualTo(ocPerson),
        }).matched).toBe(false);

        expect(evaluateFilter(untyped, [emptyEntry], options).matched).toBeUndefined();
    });

    it("supports entryType in direct item-level evaluators", () => {
        const entry = new EntryInformation({ rdnSequence: [] });
        const profile = new RequestAttribute(TYPE, undefined, undefined, [
            new RequestAttribute_defaultValues_Item(ocPerson, [value("true")]),
        ]);
        const makeOpts = (hasClass: boolean): EvaluateFilterSettings => ({
            ...settings("equality"),
            requestAttributes: new Map([[TYPE.toString(), profile]]),
            entryHasObjectClass: vi.fn((oc, e, idx) => {
                expect(oc.isEqualTo(ocPerson)).toBe(true);
                expect(e).toBe(entry);
                expect(idx).toBe(0);
                return hasClass;
            }),
        });
        const ava = new AttributeValueAssertion(TYPE, value("assertion"));
        const sub = new FilterItem_substrings(TYPE, [{ any_: value("assertion") }]);
        const mra = new MatchingRuleAssertion([RULE], TYPE, value("assertion"));

        expect(evaluateEquality(ava, entry, makeOpts(true))).toBe(true);
        expect(evaluateEquality(ava, entry, makeOpts(false))).toEqual([]);
        expect(evaluateApprox(ava, entry, makeOpts(true))).toBe(true);
        expect(evaluateApprox(ava, entry, makeOpts(false))).toEqual([]);
        expect(evaluateOrdering(true, ava, entry, makeOpts(true))).toBe(true);
        expect(evaluateOrdering(false, ava, entry, makeOpts(false))).toEqual([]);
        expect(evaluateSubstring(sub, entry, makeOpts(true))).toBe(true);
        expect(evaluateSubstring(sub, entry, makeOpts(false))).toEqual([]);
        expect(evaluateMatchingRuleAssertion(mra, entry, makeOpts(true))).toBe(true);
        expect(evaluateMatchingRuleAssertion(mra, entry, makeOpts(false))).toEqual([]);
        expect(evaluateFilterItem({ equality: ava }, entry, makeOpts(true))).toBe(true);
        expect(evaluateFilterItem({ equality: ava }, entry, makeOpts(false))).toEqual([]);
    });
});

describe("overspecFilter / matchedFilters", () => {
    const CN = ObjectIdentifier.fromString("2.5.4.3");
    const SN = ObjectIdentifier.fromString("2.5.4.4");
    const TITLE = ObjectIdentifier.fromString("2.5.4.12");
    const DEPT = ObjectIdentifier.fromString("2.5.4.11");

    const exactStringMatcher = createEqualityMatcher<string>(
        (el) => el.utf8String,
        (asserted, stored) => {
            if (stored.utf8String === "unknown") {
                return undefined;
            }
            return asserted === stored.utf8String;
        },
    );

    function makeEntry (attrs: Array<[ObjectIdentifier, string[]]>): EntryInformation {
        return new EntryInformation(
            { rdnSequence: [] },
            true,
            attrs.map(([oid, vals]) => ({
                attribute: new Attribute(oid, vals.map(value)),
            })),
        );
    }

    function eqFilter (oid: ObjectIdentifier, text: string): Filter {
        return { item: { equality: new AttributeValueAssertion(oid, value(text)) } };
    }

    function exactOptions (overrides: Partial<EvaluateFilterSettings> = {}): EvaluateFilterSettings {
        return {
            ...settings("equality"),
            getEqualityMatcher: () => exactStringMatcher,
            ...overrides,
        };
    }

    it("tracks matched Filter nodes across candidate entries without short-circuiting and", () => {
        const cnAlice = eqFilter(CN, "Alice");
        const snSmith = eqFilter(SN, "Smith");
        const titleAstronaut = eqFilter(TITLE, "Astronaut");
        const filter: Filter = {
            and: [titleAstronaut, cnAlice, snSmith],
        };
        const entries = [
            makeEntry([[CN, ["Alice"]], [SN, ["Jones"]], [TITLE, ["Engineer"]]]),
            makeEntry([[CN, ["Bob"]], [SN, ["Smith"]], [TITLE, ["Manager"]]]),
        ];

        const matchedFilters = new Set<Filter>();
        const opts = exactOptions({ matchedFilters, matchedValuesOnly: true });

        for (const entry of entries) {
            const res = evaluateFilter(filter, [entry], opts);
            expect(res.matched).toBe(false);
            expect(res.matchedValues).toEqual([]);
            expect([...res.contributingEntries]).toEqual([]);
        }

        expect(matchedFilters.has(filter)).toBe(false);
        expect(matchedFilters.has(titleAstronaut)).toBe(false);
        expect(matchedFilters.has(cnAlice)).toBe(true);
        expect(matchedFilters.has(snSmith)).toBe(true);

        expect(getOverspecFilter(filter, matchedFilters)).toEqual({
            and: [cnAlice, snSmith],
        });
    });

    it("tracks compound and-combinations separately from their individual leaves", () => {
        const cnAlice = eqFilter(CN, "Alice");
        const snSmith = eqFilter(SN, "Smith");
        const titleCEO = eqFilter(TITLE, "CEO");
        const deptEng = eqFilter(DEPT, "Engineering");

        const aliceSmith: Filter = { and: [cnAlice, snSmith] };
        const orBranch: Filter = { or: [aliceSmith, titleCEO] };
        const root: Filter = { and: [deptEng, orBranch] };

        const entries = [
            makeEntry([[CN, ["Alice"]], [SN, ["Jones"]], [TITLE, ["Intern"]], [DEPT, ["Sales"]]]),
            makeEntry([[CN, ["Bob"]], [SN, ["Smith"]], [TITLE, ["Intern"]], [DEPT, ["Sales"]]]),
            makeEntry([[CN, ["Charlie"]], [SN, ["Brown"]], [TITLE, ["CEO"]], [DEPT, ["Sales"]]]),
            makeEntry([[CN, ["Dave"]], [SN, ["White"]], [TITLE, ["Intern"]], [DEPT, ["Engineering"]]]),
        ];

        const matchedFilters = new Set<Filter>();
        const opts = exactOptions({ matchedFilters });
        for (const entry of entries) {
            expect(evaluateFilter(root, [entry], opts).matched).toBe(false);
        }

        // Individual items cnAlice and snSmith matched separate entries,
        // but their AND combination never matched any single entry.
        expect(matchedFilters.has(cnAlice)).toBe(true);
        expect(matchedFilters.has(snSmith)).toBe(true);
        expect(matchedFilters.has(aliceSmith)).toBe(false);
        expect(matchedFilters.has(titleCEO)).toBe(true);
        expect(matchedFilters.has(orBranch)).toBe(true);
        expect(matchedFilters.has(deptEng)).toBe(true);
        expect(matchedFilters.has(root)).toBe(false);

        expect(getOverspecFilter(root, matchedFilters)).toEqual({
            and: [deptEng, titleCEO],
        });

        // Now evaluate an entry where aliceSmith DOES match (even though deptEng fails, so root is false
        // and aliceSmith runs speculatively after cnAlice and snSmith were already in matchedFilters).
        const aliceSmithSales = makeEntry([[CN, ["Alice"]], [SN, ["Smith"]], [TITLE, ["Intern"]], [DEPT, ["Sales"]]]);
        expect(evaluateFilter(root, [aliceSmithSales], opts).matched).toBe(false);
        expect(matchedFilters.has(aliceSmith)).toBe(true);
        expect(getOverspecFilter(root, matchedFilters)).toEqual({
            and: [deptEng, { or: [{ and: [cnAlice, snSmith] }, titleCEO] }],
        });
    });

    it("rolls back matchedValues when an earlier conjunct matches and a later one fails, while recording later matches", () => {
        const cnAlice = eqFilter(CN, "Alice");
        const titleAstronaut = eqFilter(TITLE, "Astronaut");
        const snJones = eqFilter(SN, "Jones");
        const filter: Filter = {
            and: [cnAlice, titleAstronaut, snJones],
        };
        const entry = makeEntry([[CN, ["Alice"]], [SN, ["Jones"]], [TITLE, ["Engineer"]]]);
        const matchedFilters = new Set<Filter>();
        const res = evaluateFilter(filter, [entry], exactOptions({
            matchedFilters,
            matchedValuesOnly: true,
        }));

        expect(res.matched).toBe(false);
        expect(res.matchedValues).toEqual([]);
        expect([...res.contributingEntries]).toEqual([]);
        expect(matchedFilters.has(filter)).toBe(false);
        expect(matchedFilters.has(cnAlice)).toBe(true);
        expect(matchedFilters.has(titleAstronaut)).toBe(false);
        expect(matchedFilters.has(snJones)).toBe(true);
    });

    it("preserves FALSE dominance over UNDEFINED in and while recording matching subfilters", () => {
        const cnUnknown = eqFilter(CN, "Alice");
        const titleNo = eqFilter(TITLE, "Astronaut");
        const snYes = eqFilter(SN, "Jones");
        const filter: Filter = {
            and: [cnUnknown, titleNo, snYes],
        };
        const entry = makeEntry([[CN, ["unknown"]], [TITLE, ["Engineer"]], [SN, ["Jones"]]]);
        const matchedFilters = new Set<Filter>();
        const res = evaluateFilter(filter, [entry], exactOptions({ matchedFilters }));

        expect(res.matched).toBe(false);
        expect(matchedFilters.has(filter)).toBe(false);
        expect(matchedFilters.has(cnUnknown)).toBe(false);
        expect(matchedFilters.has(titleNo)).toBe(false);
        expect(matchedFilters.has(snYes)).toBe(true);

        // When no branch is false, undefined still dominates while matching subfilters are recorded.
        const undefFilter: Filter = { and: [cnUnknown, snYes] };
        const matched2 = new Set<Filter>();
        const res2 = evaluateFilter(undefFilter, [entry], exactOptions({ matchedFilters: matched2 }));
        expect(res2.matched).toBeUndefined();
        expect(matched2.has(undefFilter)).toBe(false);
        expect(matched2.has(cnUnknown)).toBe(false);
        expect(matched2.has(snYes)).toBe(true);
    });

    it("does not leak matchedValues or contributingEntries from a failing and inside a matching or", () => {
        const titleNo = eqFilter(TITLE, "Astronaut");
        const cnAlice = eqFilter(CN, "Alice");
        const snJones = eqFilter(SN, "Jones");
        const failingAnd: Filter = { and: [titleNo, cnAlice] };
        const filter: Filter = { or: [failingAnd, snJones] };
        const entry = makeEntry([[CN, ["Alice"]], [SN, ["Jones"]], [TITLE, ["Engineer"]]]);
        const matchedFilters = new Set<Filter>();
        const res = evaluateFilter(filter, [entry], exactOptions({
            matchedFilters,
            matchedValuesOnly: true,
        }));

        expect(res.matched).toBe(true);
        expect([...res.contributingEntries]).toEqual([0]);
        expect(res.matchedValues).toHaveLength(1);
        expect(res.matchedValues![0].attributes.map((a) => a.type_.toString())).toEqual([SN.toString()]);
        expect(matchedFilters.has(filter)).toBe(true);
        expect(matchedFilters.has(failingAnd)).toBe(false);
        expect(matchedFilters.has(titleNo)).toBe(false);
        expect(matchedFilters.has(cnAlice)).toBe(true);
        expect(matchedFilters.has(snJones)).toBe(true);
    });

    it("tracks not nodes directly as whole Filter nodes", () => {
        const cnAlice = eqFilter(CN, "Alice");
        const titleBoss = eqFilter(TITLE, "Boss");
        const notBoss: Filter = { not: titleBoss };
        const filter: Filter = { and: [cnAlice, notBoss] };

        // Entry has cn=Alice and title=Boss: cn=Alice succeeds, title=Boss succeeds, NOT(title=Boss) fails.
        const aliceBoss = makeEntry([[CN, ["Alice"]], [TITLE, ["Boss"]]]);
        const set1 = new Set<Filter>();
        expect(evaluateFilter(filter, [aliceBoss], exactOptions({ matchedFilters: set1 })).matched).toBe(false);
        expect(set1.has(cnAlice)).toBe(true);
        expect(set1.has(titleBoss)).toBe(true);
        expect(set1.has(notBoss)).toBe(false);
        expect(getOverspecFilter(filter, set1)).toBe(cnAlice);

        // Entry has cn=Bob and title=Intern: cn=Alice fails, title=Boss fails, NOT(title=Boss) succeeds.
        const bobIntern = makeEntry([[CN, ["Bob"]], [TITLE, ["Intern"]]]);
        const set2 = new Set<Filter>();
        expect(evaluateFilter(filter, [bobIntern], exactOptions({ matchedFilters: set2 })).matched).toBe(false);
        expect(set2.has(cnAlice)).toBe(false);
        expect(set2.has(titleBoss)).toBe(false);
        expect(set2.has(notBoss)).toBe(true);
        expect(getOverspecFilter(filter, set2)).toBe(notBoss);

        // Across both entries, both cnAlice and notBoss matched some entry.
        const setBoth = new Set<Filter>();
        evaluateFilter(filter, [aliceBoss], exactOptions({ matchedFilters: setBoth }));
        evaluateFilter(filter, [bobIntern], exactOptions({ matchedFilters: setBoth }));
        expect(getOverspecFilter(filter, setBoth)).toEqual({ and: [cnAlice, notBoss] });

        // Compound NOT: AND [ cn=Alice, NOT (OR [ title=Boss, dept=Exec ]) ]
        // On (cn=Alice, title=Boss, dept=Eng): the NOT(OR ...) node itself fails.
        const deptExec = eqFilter(DEPT, "Exec");
        const orBossExec: Filter = { or: [titleBoss, deptExec] };
        const notOr: Filter = { not: orBossExec };
        const compoundFilter: Filter = { and: [cnAlice, notOr] };
        const aliceBossEng = makeEntry([[CN, ["Alice"]], [TITLE, ["Boss"]], [DEPT, ["Eng"]]]);
        const setCompound = new Set<Filter>();
        expect(evaluateFilter(compoundFilter, [aliceBossEng], exactOptions({ matchedFilters: setCompound })).matched).toBe(false);
        expect(setCompound.has(cnAlice)).toBe(true);
        expect(setCompound.has(titleBoss)).toBe(true);
        expect(setCompound.has(deptExec)).toBe(false);
        expect(setCompound.has(orBossExec)).toBe(true);
        expect(setCompound.has(notOr)).toBe(false);
        expect(getOverspecFilter(compoundFilter, setCompound)).toBe(cnAlice);

        // NOT (AND [ A, B ]) under a failing outer AND: evaluates speculatively and records the NOT node when AND is false.
        const aMissing = eqFilter(CN, "Missing1");
        const bMissing = eqFilter(SN, "Missing2");
        const innerAnd: Filter = { and: [aMissing, bMissing] };
        const notAnd: Filter = { not: innerAnd };
        const outerAnd: Filter = { and: [deptExec, notAnd] };
        const setNotAnd = new Set<Filter>();
        expect(evaluateFilter(outerAnd, [aliceBossEng], exactOptions({ matchedFilters: setNotAnd })).matched).toBe(false);
        expect(setNotAnd.has(innerAnd)).toBe(false);
        expect(setNotAnd.has(notAnd)).toBe(true);
        expect(getOverspecFilter(outerAnd, setNotAnd)).toBe(notAnd);

        // Double negation: NOT (NOT (cn=Alice)) records outerNot iff cn=Alice is true.
        const innerNot: Filter = { not: cnAlice };
        const outerNot: Filter = { not: innerNot };
        const setDNTrue = new Set<Filter>();
        expect(evaluateFilter(outerNot, [aliceBoss], exactOptions({ matchedFilters: setDNTrue })).matched).toBe(true);
        expect(setDNTrue.has(cnAlice)).toBe(true);
        expect(setDNTrue.has(innerNot)).toBe(false);
        expect(setDNTrue.has(outerNot)).toBe(true);

        const setDNFalse = new Set<Filter>();
        expect(evaluateFilter(outerNot, [bobIntern], exactOptions({ matchedFilters: setDNFalse })).matched).toBe(false);
        expect(setDNFalse.has(cnAlice)).toBe(false);
        expect(setDNFalse.has(innerNot)).toBe(true);
        expect(setDNFalse.has(outerNot)).toBe(false);

        // Negated undefined item must NOT record either node.
        const unknownFilter = eqFilter(CN, "Alice");
        const notUnknown: Filter = { not: unknownFilter };
        const unknownEntry = makeEntry([[CN, ["unknown"]]]);
        const setUndef = new Set<Filter>();
        expect(evaluateFilter(notUnknown, [unknownEntry], exactOptions({ matchedFilters: setUndef })).matched).toBeUndefined();
        expect(setUndef.has(unknownFilter)).toBe(false);
        expect(setUndef.has(notUnknown)).toBe(false);
    });

    it("handles nullMatch under normal, negated, and doubly negated filters", () => {
        const nullLeaf: Filter = {
            item: {
                extensibleMatch: new MatchingRuleAssertion([id_mr_nullMatch], undefined, value("any")),
            },
        };
        const titleNo = eqFilter(TITLE, "Astronaut");
        const entry = makeEntry([[TITLE, ["Engineer"]]]);

        const setPos = new Set<Filter>();
        expect(evaluateFilter({ and: [titleNo, nullLeaf] }, [entry], exactOptions({ matchedFilters: setPos })).matched).toBe(false);
        expect(setPos.has(nullLeaf)).toBe(true);

        const notNull: Filter = { not: nullLeaf };
        const setNot = new Set<Filter>();
        expect(evaluateFilter({ and: [titleNo, notNull] }, [entry], exactOptions({ matchedFilters: setNot })).matched).toBe(false);
        expect(setNot.has(notNull)).toBe(true);

        const notNotNull: Filter = { not: notNull };
        const setNotNot = new Set<Filter>();
        expect(evaluateFilter({ and: [titleNo, notNotNull] }, [entry], exactOptions({ matchedFilters: setNotNot })).matched).toBe(false);
        expect(setNotNot.has(notNull)).toBe(true);
        expect(setNotNot.has(notNotNull)).toBe(false);
        expect(getOverspecFilter({ and: [titleNo, notNotNull] }, setNotNot)).toBeUndefined();
    });

    it("skips speculative re-evaluation of leaf Filter nodes already recorded in matchedFilters", () => {
        const titleNo = eqFilter(TITLE, "Astronaut");
        const cnAlice = eqFilter(CN, "Alice");
        const filter: Filter = { and: [titleNo, cnAlice] };
        const entry = makeEntry([[CN, ["Alice"]], [TITLE, ["Engineer"]]]);

        const cnMatcher = vi.fn(exactStringMatcher);
        const matchedFilters = new Set<Filter>();
        const opts = exactOptions({
            matchedFilters,
            getEqualityMatcher: (oid) => (oid.isEqualTo(CN) ? cnMatcher : exactStringMatcher),
        });

        // First evaluation discovers cnAlice and adds it to matchedFilters.
        expect(evaluateFilter(filter, [entry], opts).matched).toBe(false);
        expect(matchedFilters.has(cnAlice)).toBe(true);
        expect(cnMatcher).toHaveBeenCalledTimes(1);

        // Second evaluation skips speculative probing of leaf cnAlice since it is already recorded.
        expect(evaluateFilter(filter, [entry], opts).matched).toBe(false);
        expect(cnMatcher).toHaveBeenCalledTimes(1);
    });

    it("still short-circuits and when matchedFilters is not provided", () => {
        const titleNo = eqFilter(TITLE, "Astronaut");
        const cnAlice = eqFilter(CN, "Alice");
        const filter: Filter = { and: [titleNo, cnAlice] };
        const entry = makeEntry([[CN, ["Alice"]], [TITLE, ["Engineer"]]]);

        const cnMatcher = vi.fn(exactStringMatcher);
        const opts = exactOptions({
            getEqualityMatcher: (oid) => (oid.isEqualTo(CN) ? cnMatcher : exactStringMatcher),
        });

        expect(evaluateFilter(filter, [entry], opts).matched).toBe(false);
        expect(cnMatcher).not.toHaveBeenCalled();
    });

    it("does not throw CannotPerformExactly during speculative post-false evaluation, but still throws when non-speculative", () => {
        const titleNo = eqFilter(TITLE, "Astronaut");
        const cnUnknown = eqFilter(CN, "Alice");
        const unknownRule = ObjectIdentifier.fromString("1.2.3.9999");
        const badExt: Filter = {
            item: {
                extensibleMatch: new MatchingRuleAssertion([unknownRule], CN, value("Alice")),
            },
        };
        const cnAlice = eqFilter(CN, "Alice");
        const entry = makeEntry([[CN, ["Alice"]], [TITLE, ["Engineer"]]]);
        const unknownEntry = makeEntry([[CN, ["unknown"]], [TITLE, ["Engineer"]]]);

        // After a false conjunct, badExt is speculative: does not throw, and subsequent cnAlice is still evaluated.
        const matchedFilters = new Set<Filter>();
        const opts = exactOptions({
            performExactly: true,
            matchedFilters,
            getEqualityMatcher: (oid) => (oid.isEqualTo(unknownRule) ? undefined : exactStringMatcher),
            getSubstringsMatcher: () => undefined,
        });
        const res = evaluateFilter(
            { and: [titleNo, badExt, cnAlice] },
            [entry],
            opts,
        );
        expect(res.matched).toBe(false);

        expect(matchedFilters.has(badExt)).toBe(false);
        expect(matchedFilters.has(cnAlice)).toBe(true);

        // After an undefined conjunct, badExt is NOT speculative: performExactly still throws.
        expect(() => evaluateFilter(
            { and: [cnUnknown, badExt] },
            [unknownEntry],
            opts,
        )).toThrow(CannotPerformExactly);
    });

    it("records Filter nodes matched via multi-member family groupings and RequestAttribute.defaultValues", () => {
        const titleNo = eqFilter(TITLE, "Astronaut");
        const cnAlice = eqFilter(CN, "Alice");
        const snDefault = eqFilter(SN, "DefaultSmith");
        const filter: Filter = {
            and: [titleNo, cnAlice, snDefault],
        };
        const member0 = makeEntry([[TITLE, ["Engineer"]]]);
        const member1 = makeEntry([[CN, ["Alice"]]]);
        const matchedFilters = new Set<Filter>();
        const opts = exactOptions({
            matchedFilters,
            requestAttributes: new Map([
                [SN.toString(), new RequestAttribute(SN, undefined, undefined, [
                    new RequestAttribute_defaultValues_Item(undefined, [value("DefaultSmith")]),
                ])],
            ]),
        });

        const res = evaluateFilter(filter, [member0, member1], opts);
        expect(res.matched).toBe(false);
        expect(matchedFilters.has(filter)).toBe(false);
        expect(matchedFilters.has(titleNo)).toBe(false);
        expect(matchedFilters.has(cnAlice)).toBe(true);
        expect(matchedFilters.has(snDefault)).toBe(true);
        expect(getOverspecFilter(filter, matchedFilters)).toEqual({
            and: [cnAlice, snDefault],
        });
    });

    it("does not record Filter nodes beyond recursionTTL", () => {
        const cnAlice = eqFilter(CN, "Alice");
        const deep: Filter = { and: [{ and: [cnAlice] }] }; // depth 3
        const entry = makeEntry([[CN, ["Alice"]]]);
        const matchedFilters = new Set<Filter>();

        const res = evaluateFilter(deep, [entry], exactOptions({ matchedFilters }), new Set(), 2);
        expect(res.matched).toBeUndefined();
        expect(matchedFilters.size).toBe(0);
    });
});

describe("matchFlags", () => {
    const ALL_OPERATIONAL_FLAGS =
        MATCH_FLAG_ASSERTION_NORMALIZED
        | MATCH_FLAG_VALUE_NORMALIZED
        | MATCH_FLAG_DEBUG
        | MATCH_FLAG_HIGH_WORK_BUDGET
        | MATCH_FLAG_ASSERTION_VALIDATED
        | MATCH_FLAG_VALUE_VALIDATED
        | MATCH_FLAG_CONSTANT_TIME
        | MATCH_FLAG_READ_ASSERTION_CACHE
        | MATCH_FLAG_WRITE_ASSERTION_CACHE;

    it("forwards operational flags to all item matchers, context matchers, and default values while combining item flags", () => {
        const seen: Array<{ kind: string; flags: number }> = [];
        const recordMatcher = (kind: string): Matcher => (_assertion, _value, _get, flags = 0) => {
            seen.push({ kind, flags });
            return true;
        };
        const seenContextFlags: number[] = [];
        const recordContext: ContextMatcher = (_assertion, _values, _get, flags = 0) => {
            seenContextFlags.push(flags);
            return true;
        };
        const options: EvaluateFilterSettings = {
            ...settings(),
            matchFlags: ALL_OPERATIONAL_FLAGS,
            getEqualityMatcher: () => recordMatcher("equality"),
            getOrderingMatcher: () => recordMatcher("ordering"),
            getApproximateMatcher: () => recordMatcher("approximate"),
            getSubstringsMatcher: () => recordMatcher("substrings"),
            getContextMatcher: () => recordContext,
        };
        const ctxAssertion = new ContextAssertion(RULE, [value("context")]);
        const contextualEntry = family([], ["true"]);

        for (const kind of [
            "equality",
            "lessOrEqual",
            "greaterOrEqual",
            "approximateMatch",
            "substrings",
            "extensibleMatch",
        ] as const) {
            const filter = (kind === "substrings" || kind === "extensibleMatch")
                ? leaf(kind)
                : leaf(kind, { selectedContexts: [ctxAssertion] });
            expect(evaluateFilter(filter, contextualEntry, options).matched).toBe(true);
        }

        expect(seen).toEqual([
            { kind: "equality", flags: ALL_OPERATIONAL_FLAGS },
            { kind: "ordering", flags: ALL_OPERATIONAL_FLAGS | MATCH_FLAG_ORDERING_OR_EQUAL },
            { kind: "ordering", flags: ALL_OPERATIONAL_FLAGS | MATCH_FLAG_ORDERING_OR_EQUAL | MATCH_FLAG_ORDERING_GREATER },
            { kind: "approximate", flags: ALL_OPERATIONAL_FLAGS | MATCH_FLAG_APPROXIMATE },
            { kind: "substrings", flags: ALL_OPERATIONAL_FLAGS },
            { kind: "equality", flags: ALL_OPERATIONAL_FLAGS },
        ]);
        expect(seenContextFlags).toEqual([
            ALL_OPERATIONAL_FLAGS,
            ALL_OPERATIONAL_FLAGS,
            ALL_OPERATIONAL_FLAGS,
            ALL_OPERATIONAL_FLAGS,
        ]);

        // Also forwarded when evaluating RequestAttribute.defaultValues.
        seen.length = 0;
        const profile = new RequestAttribute(TYPE, undefined, undefined, [
            new RequestAttribute_defaultValues_Item(undefined, [value("true")]),
        ]);
        const emptyEntry = new EntryInformation({ rdnSequence: [] });
        expect(evaluateFilter(leaf("equality"), [emptyEntry], {
            ...options,
            requestAttributes: new Map([[TYPE.toString(), profile]]),
        }).matched).toBe(true);
        expect(evaluateFilter(leaf("extensibleMatch"), [emptyEntry], {
            ...options,
            requestAttributes: new Map([[TYPE.toString(), profile]]),
        }).matched).toBe(true);
        expect(seen).toEqual([
            { kind: "equality", flags: ALL_OPERATIONAL_FLAGS },
            { kind: "equality", flags: ALL_OPERATIONAL_FLAGS },
        ]);
    });

    it("strips reserved item/name flags and upper-16-bit private flags", () => {
        const seen: Array<{ kind: string; flags: number }> = [];
        const recordMatcher = (kind: string): Matcher => (_assertion, _value, _get, flags = 0) => {
            seen.push({ kind, flags });
            return true;
        };
        const seenContextFlags: number[] = [];
        const recordContext: ContextMatcher = (_assertion, _values, _get, flags = 0) => {
            seenContextFlags.push(flags);
            return true;
        };
        const dirtyFlags =
            MATCH_FLAG_USED_FOR_NAME
            | MATCH_FLAG_ORDERING_GREATER
            | MATCH_FLAG_ORDERING_OR_EQUAL
            | MATCH_FLAG_APPROXIMATE
            | 0x00010000
            | 0x7FFF0000
            | 0x80000000
            | MATCH_FLAG_CONSTANT_TIME;

        const options: EvaluateFilterSettings = {
            ...settings(),
            matchFlags: dirtyFlags,
            getEqualityMatcher: () => recordMatcher("equality"),
            getOrderingMatcher: () => recordMatcher("ordering"),
            getApproximateMatcher: () => recordMatcher("approximate"),
            getSubstringsMatcher: () => recordMatcher("substrings"),
            getContextMatcher: () => recordContext,
        };
        const ctxAssertion = new ContextAssertion(RULE, [value("context")]);
        const filter = leaf("equality", { selectedContexts: [ctxAssertion] });

        expect(evaluateFilter(filter, family([], ["true"]), options).matched).toBe(true);
        expect(evaluateFilter(leaf("extensibleMatch"), family(["true"]), options).matched).toBe(true);
        expect(evaluateEquality(
            new AttributeValueAssertion(TYPE, value("assertion")),
            family(["true"])[0],
            options,
        )).toBe(true);

        // Must select the equality matcher (not ordering/approximate) and receive only MATCH_FLAG_CONSTANT_TIME.
        expect(seen).toEqual([
            { kind: "equality", flags: MATCH_FLAG_CONSTANT_TIME },
            { kind: "equality", flags: MATCH_FLAG_CONSTANT_TIME },
            { kind: "equality", flags: MATCH_FLAG_CONSTANT_TIME },
        ]);
        expect(seenContextFlags).toEqual([MATCH_FLAG_CONSTANT_TIME]);
    });

    it("enables matcher assertion caching across entries via READ/WRITE assertion cache flags", () => {
        const decoder = vi.fn((el: ASN1Element) => el.utf8String);
        const cachedMatcher = createEqualityMatcher(
            decoder,
            (asserted, stored) => asserted === stored.utf8String,
        );
        const filter: Filter = {
            item: { equality: new AttributeValueAssertion(TYPE, value("target")) },
        };
        const options: EvaluateFilterSettings = {
            ...settings(),
            getEqualityMatcher: () => cachedMatcher,
            matchFlags: MATCH_FLAG_READ_ASSERTION_CACHE | MATCH_FLAG_WRITE_ASSERTION_CACHE,
        };

        expect(evaluateFilter(filter, family(["other"]), options).matched).toBe(false);
        expect(evaluateFilter(filter, family(["target"]), options).matched).toBe(true);
        expect(evaluateFilter(filter, family(["another"]), options).matched).toBe(false);
        expect(decoder).toHaveBeenCalledTimes(1);
    });

});
