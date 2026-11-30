import { ObjectIdentifier, TRUE_BIT, type ASN1Element, type BIT_STRING } from "@wildboar/asn1";
import { DER, _encodeUTF8String } from "@wildboar/asn1/functional";
import {
    bacACDF,
    PERMISSION_CATEGORY_ADD,
    PERMISSION_CATEGORY_IMPORT,
    PERMISSION_CATEGORY_INVOKE,
    PERMISSION_CATEGORY_READ,
} from "./bacACDF.mjs";
import { splitGrantsAndDenials } from "./splitGrantsAndDenials.mjs";
import {
    grantsAndDenialsHasBit,
    grantsAndDenialsToMask,
} from "./grantsAndDenialsMask.mjs";
import { applyACDFConstraints } from "./applyACDFConstraints.mjs";
import { discardNonRelevantACDFTuples } from "./discardNonRelevantACDFTuples.mjs";
import { ProtectedItems } from "../modules/BasicAccessControl/ProtectedItems.ta.mjs";
import {
    denyAdd,
    denyExecuteMethod,
    denyInvoke,
    denyRead,
    grantAdd,
    grantExecuteMethod,
    grantImport,
    grantInvoke,
    grantRead,
} from "../modules/BasicAccessControl/GrantsAndDenials.ta.mjs";
import { UserClasses } from "../modules/BasicAccessControl/UserClasses.ta.mjs";
import type { AuthenticationLevel } from "../modules/BasicAccessControl/AuthenticationLevel.ta.mjs";
import { AuthenticationLevel_basicLevels } from "../modules/BasicAccessControl/AuthenticationLevel-basicLevels.ta.mjs";
import { AuthenticationLevel_basicLevels_level_none } from "../modules/BasicAccessControl/AuthenticationLevel-basicLevels-level.ta.mjs";
import { MaxValueCount } from "../modules/BasicAccessControl/MaxValueCount.ta.mjs";
import { RestrictedValue } from "../modules/BasicAccessControl/RestrictedValue.ta.mjs";
import { AttributeTypeAndValue } from "../modules/InformationFramework/AttributeTypeAndValue.ta.mjs";
import { Attribute } from "../modules/InformationFramework/Attribute.ta.mjs";
import { Attribute_valuesWithContext_Item } from "../modules/InformationFramework/Attribute-valuesWithContext-Item.ta.mjs";
import { Context } from "../modules/InformationFramework/Context.ta.mjs";
import { ContextAssertion } from "../modules/InformationFramework/ContextAssertion.ta.mjs";
import ACDFTupleExtended from "../types/ACDFTupleExtended.mjs";
import type ProtectedItem from "../types/ProtectedItem.mjs";
import type { EvaluateFilterSettings } from "../utils/evaluateFilter.mjs";

/*
 * These tests supply preprocessed ACDF tuples, not ACIItem objects. Each tuple
 * represents one permission clause expanded from an ACIItem. Constructor
 * arguments are:
 *
 * userClasses, authenticationLevel, protectedItems, grantsAndDenials,
 * precedence, userClassSpecificity
 *
 * `userClassSpecificity` is computed by user-class matching before calling bacACDF.
 * Most fixtures use allUsers (specificity 1) and require no authentication, so
 * the anonymous requester passed as `undefined` is eligible for those tuples.
 * The H2 tests deliberately inject synthetic scores to isolate the ranking step.
 *
 * ProtectedItems instances have named-field overrides so the selection and
 * constraints are visible in each test, without a long positional constructor.
 * Omitted fields remain undefined, and extension lists are empty.
 */
const ALL_USERS = new UserClasses(null); // allUsers: NULL
const AUTH_NONE: AuthenticationLevel = {
    basicLevels: new AuthenticationLevel_basicLevels(AuthenticationLevel_basicLevels_level_none),
};

const COMMON_NAME_TYPE = ObjectIdentifier.fromString("2.5.4.3");
const DESCRIPTION_TYPE = ObjectIdentifier.fromString("2.5.4.13");
const TEST_LANGUAGE_CONTEXT_TYPE = ObjectIdentifier.fromString("1.2.3.4");
// A second valuesIn attribute for tests with multiple restrictedBy constraints.
// Its OID is also used for the synthetic context above; no schema is loaded here.
const ALTERNATE_SOURCE_ATTRIBUTE_TYPE = TEST_LANGUAGE_CONTEXT_TYPE;

function utf8 (text: string): ASN1Element {
    return _encodeUTF8String(text, DER);
}

const ALICE_COMMON_NAME = new AttributeTypeAndValue(COMMON_NAME_TYPE, utf8("Alice"));
// This is a synthetic UTF8String context, not the standard languageContext syntax.
const ENGLISH_CONTEXT = new Context(TEST_LANGUAGE_CONTEXT_TYPE, [utf8("en")]);
const FRENCH_CONTEXT = new Context(TEST_LANGUAGE_CONTEXT_TYPE, [utf8("fr")]);
const ENGLISH_CONTEXT_ASSERTION = new ContextAssertion(TEST_LANGUAGE_CONTEXT_TYPE, [utf8("en")]);

const matchingSettings: EvaluateFilterSettings = {
    getEqualityMatcher: () => (assertion, valueOrValues) => {
        const stored = "values" in valueOrValues ? valueOrValues.values[0] : valueOrValues.value;
        return (assertion as ASN1Element).utf8String === stored.utf8String;
    },
    getOrderingMatcher: () => undefined,
    getSubstringsMatcher: () => undefined,
    getApproximateMatcher: () => undefined,
    getContextMatcher: () => (assertion, values) => {
        for (const stored of values) {
            if (assertion.utf8String === stored.utf8String) {
                return true;
            }
        }
        return false;
    },
    determineAbsentMatch: () => false, // Missing contexts do not satisfy assertions in these fixtures.
    isMatchingRuleCompatibleWithAttributeType: () => true,
    isAttributeSubtype: (a, b) => a.isEqualTo(b),
    permittedToMatch: () => true, // Do not introduce a second access-control decision during matching.
};

// Encode named grant/deny bit positions. This helper enables no bits by default.
// Permission bits (e.g. grantRead) are different from operation categories
// (e.g. PERMISSION_CATEGORY_READ), which are passed separately to bacACDF.
function permissions (...bits: number[]): BIT_STRING {
    const result = new Uint8ClampedArray(Math.max(26, ...bits.map((bit) => bit + 1)));
    for (const bit of bits) {
        result[bit] = TRUE_BIT;
    }
    return result;
}

type ValueRequest = Extract<ProtectedItem, { value: AttributeTypeAndValue }>;

describe("BAC constraints before precedence (H1)", () => {
    it("does not let an attribute selector bypass a context constraint", () => {
        // Policy: anyone may add commonName values, but only with English context.
        const englishOnlyAddGrant = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                contexts: [ENGLISH_CONTEXT_ASSERTION],
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantAdd),
            100, // precedence
            1, // allUsers specificity
        );
        const frenchAddition: ValueRequest = {
            value: ALICE_COMMON_NAME,
            contexts: [FRENCH_CONTEXT],
        };
        const englishAddition: ValueRequest = {
            value: ALICE_COMMON_NAME,
            contexts: [ENGLISH_CONTEXT],
        };
        const additionWithoutContexts: ValueRequest = {
            value: ALICE_COMMON_NAME,
            contexts: [],
        };

        // allAttributeValues selects all three requests; it must not bypass contexts.
        expect(bacACDF(
            [englishOnlyAddGrant], undefined, frenchAddition,
            [PERMISSION_CATEGORY_ADD], matchingSettings,
        ).authorized).toBe(false);
        expect(bacACDF(
            [englishOnlyAddGrant], undefined, englishAddition,
            [PERMISSION_CATEGORY_ADD], matchingSettings,
        ).authorized).toBe(true);
        expect(bacACDF(
            [englishOnlyAddGrant], undefined, additionWithoutContexts,
            [PERMISSION_CATEGORY_ADD], matchingSettings,
        ).authorized).toBe(false);
    });

    it("requires all context assertions and respects absentMatch", () => {
        const markerContextType = ObjectIdentifier.fromString("1.2.3.5");
        // Policy: both the English assertion and a separate marker must be satisfied.
        const twoContextAddGrant = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                contexts: [
                    ENGLISH_CONTEXT_ASSERTION,
                    new ContextAssertion(markerContextType, [utf8("present")]),
                ],
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantAdd),
            100, // precedence
            1, // allUsers specificity
        );
        const additionMissingTheMarker: ValueRequest = {
            value: ALICE_COMMON_NAME,
            contexts: [ENGLISH_CONTEXT],
        };
        const absentContextsMatch: EvaluateFilterSettings = {
            ...matchingSettings,
            determineAbsentMatch: () => true,
        };

        // The second assertion fails unless the context definition permits absence.
        expect(bacACDF(
            [twoContextAddGrant], undefined, additionMissingTheMarker,
            [PERMISSION_CATEGORY_ADD], matchingSettings,
        ).authorized).toBe(false);
        expect(bacACDF(
            [twoContextAddGrant], undefined, additionMissingTheMarker,
            [PERMISSION_CATEGORY_ADD], absentContextsMatch,
        ).authorized).toBe(true);
    });

    it("does not use contexts as a protected-item selector", () => {
        // This clause grants read, but selects no entries, attribute types, or values.
        // A context constraint alone must not make it apply to a protected item.
        const readGrantWithoutASelector = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                contexts: [ENGLISH_CONTEXT_ASSERTION],
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantRead),
            100, // precedence
            1, // allUsers specificity
        );
        const englishValueToRead: ValueRequest = {
            value: ALICE_COMMON_NAME,
            contexts: [ENGLISH_CONTEXT],
        };

        expect(bacACDF(
            [readGrantWithoutASelector], undefined, englishValueToRead,
            [PERMISSION_CATEGORY_READ], matchingSettings,
        ).authorized).toBe(false);
    });

    it("does not apply add constraints to a read permission", () => {
        const commonNameReadGrant = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                contexts: [ENGLISH_CONTEXT_ASSERTION],
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantRead),
            100, // precedence
            1, // allUsers specificity
        );
        const frenchValueToRead: ValueRequest = {
            value: ALICE_COMMON_NAME,
            contexts: [FRENCH_CONTEXT],
        };

        // contexts constrains addition, not reading an already-stored French value.
        expect(bacACDF(
            [commonNameReadGrant], undefined, frenchValueToRead,
            [PERMISSION_CATEGORY_READ], matchingSettings,
        ).authorized).toBe(true);
    });

    it("disables denyAdd only when all context constraints match", () => {
        const unconditionalAddGrant = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantAdd),
            100, // lower precedence: used if the denial is disabled
            1, // allUsers specificity
        );
        const higherPrecedenceContextualDenial = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                contexts: [ENGLISH_CONTEXT_ASSERTION],
                _unrecognizedExtensionsList: [],
            }),
            permissions(denyAdd),
            200, // wins over the grant if denyAdd remains set
            1, // allUsers specificity
        );
        const englishAddition: ValueRequest = { value: ALICE_COMMON_NAME, contexts: [ENGLISH_CONTEXT] };
        const frenchAddition: ValueRequest = { value: ALICE_COMMON_NAME, contexts: [FRENCH_CONTEXT] };

        // X.501's contexts rule disables denyAdd when the assertions are satisfied.
        // English therefore falls back to the lower grant; French retains the denial.
        const tuples = [unconditionalAddGrant, higherPrecedenceContextualDenial];
        expect(bacACDF(
            tuples, undefined, englishAddition,
            [PERMISSION_CATEGORY_ADD], matchingSettings,
        ).authorized).toBe(true);
        expect(bacACDF(
            tuples, undefined, frenchAddition,
            [PERMISSION_CATEGORY_ADD], matchingSettings,
        ).authorized).toBe(false);
    });

    it("fails closed when context matching throws", () => {
        const unavailableContextMatching: EvaluateFilterSettings = {
            ...matchingSettings,
            getContextMatcher: () => () => {
                throw new Error("unavailable");
            },
        };
        const englishOnlyAddGrant = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                contexts: [ENGLISH_CONTEXT_ASSERTION],
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantAdd),
            100, // precedence
            1, // allUsers specificity
        );
        const unconditionalAddGrant = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantAdd),
            100, // lower precedence than the denial below
            1, // allUsers specificity
        );
        const higherPrecedenceContextualDenial = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                contexts: [ENGLISH_CONTEXT_ASSERTION],
                _unrecognizedExtensionsList: [],
            }),
            permissions(denyAdd),
            200, // must still override the unconditional grant
            1, // allUsers specificity
        );
        const englishAddition: ValueRequest = { value: ALICE_COMMON_NAME, contexts: [ENGLISH_CONTEXT] };

        // An evaluation error proves neither that a constrained grant is usable
        // nor that a contextual denial may be removed. Both requests must fail.
        expect(bacACDF(
            [englishOnlyAddGrant], undefined, englishAddition,
            [PERMISSION_CATEGORY_ADD], unavailableContextMatching,
        ).authorized).toBe(false);
        expect(bacACDF(
            [unconditionalAddGrant, higherPrecedenceContextualDenial], undefined, englishAddition,
            [PERMISSION_CATEGORY_ADD], unavailableContextMatching,
        ).authorized).toBe(false);
    });

    it("checks the post-add count on individual attribute values", () => {
        // Policy: grant addition only if there will be at most two commonName values.
        // A bigint limit also checks that ASN.1 INTEGER representations interoperate.
        const atMostTwoValuesAddGrant = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                maxValueCount: [new MaxValueCount(COMMON_NAME_TYPE, 2n)],
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantAdd),
            100, // precedence
            1, // allUsers specificity
        );
        const zeroValuesAllowedAddGrant = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                maxValueCount: [new MaxValueCount(COMMON_NAME_TYPE, 0)],
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantAdd),
            100, // precedence
            1, // allUsers specificity
        );
        const additionProducingTwoValues: ValueRequest = {
            value: ALICE_COMMON_NAME, contexts: [ENGLISH_CONTEXT], valuesCount: 2,
        };
        const additionProducingThreeValues: ValueRequest = {
            value: ALICE_COMMON_NAME, contexts: [ENGLISH_CONTEXT], valuesCount: 3,
        };
        const firstValueAddition: ValueRequest = {
            value: ALICE_COMMON_NAME, contexts: [ENGLISH_CONTEXT], valuesCount: 1,
        };

        // Counts describe the resulting attribute, including the value being added.
        expect(bacACDF(
            [atMostTwoValuesAddGrant], undefined, additionProducingTwoValues,
            [PERMISSION_CATEGORY_ADD], matchingSettings,
        ).authorized).toBe(true);
        expect(bacACDF(
            [atMostTwoValuesAddGrant], undefined, additionProducingThreeValues,
            [PERMISSION_CATEGORY_ADD], matchingSettings,
        ).authorized).toBe(false);
        expect(bacACDF(
            [zeroValuesAllowedAddGrant], undefined, firstValueAddition,
            [PERMISSION_CATEGORY_ADD], matchingSettings,
        ).authorized).toBe(false);
    });

    it.each([undefined, NaN, Infinity, -1, 1.5])("does not grant a counted addition with invalid or missing count %s", (count) => {
        const countedAddGrant = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                maxValueCount: [new MaxValueCount(COMMON_NAME_TYPE, 2)],
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantAdd),
            100, // precedence
            1, // allUsers specificity
        );
        const additionWithUnusableCount: ValueRequest = {
            value: ALICE_COMMON_NAME,
            contexts: [ENGLISH_CONTEXT],
            valuesCount: count,
        };

        // Without a reliable non-negative integer count, this grant is not usable.
        expect(bacACDF(
            [countedAddGrant], undefined, additionWithUnusableCount,
            [PERMISSION_CATEGORY_ADD], matchingSettings,
        ).authorized).toBe(false);
    });

    it("checks restrictedBy against every value, including contextual values", () => {
        // Policy: a commonName value may be added only if it also appears in description.
        const descriptionRestrictedAddGrant = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                restrictedBy: [new RestrictedValue(COMMON_NAME_TYPE, DESCRIPTION_TYPE)],
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantAdd),
            100, // precedence
            1, // allUsers specificity
        );
        const additionWithoutEntryData: ValueRequest = {
            value: ALICE_COMMON_NAME, contexts: [ENGLISH_CONTEXT],
        };
        const additionWithAnEmptyEntry: ValueRequest = {
            value: ALICE_COMMON_NAME, contexts: [ENGLISH_CONTEXT], entryAttributes: [],
        };
        const additionWhoseDescriptionIsBob: ValueRequest = {
            value: ALICE_COMMON_NAME,
            contexts: [ENGLISH_CONTEXT],
            entryAttributes: [new Attribute(DESCRIPTION_TYPE, [utf8("Bob")])],
        };
        const additionWhoseDescriptionIsAlice: ValueRequest = {
            value: ALICE_COMMON_NAME,
            contexts: [ENGLISH_CONTEXT],
            entryAttributes: [new Attribute(DESCRIPTION_TYPE, [utf8("Alice")])],
        };
        const additionWithContextualAliceInDescription: ValueRequest = {
            value: ALICE_COMMON_NAME,
            contexts: [ENGLISH_CONTEXT],
            entryAttributes: [new Attribute(DESCRIPTION_TYPE, [], [
                new Attribute_valuesWithContext_Item(utf8("Alice"), [FRENCH_CONTEXT]),
            ])],
        };

        // omitted entryAttributes: restrictedBy is not evaluated, so the grant stands
        expect(bacACDF(
            [descriptionRestrictedAddGrant], undefined, additionWithoutEntryData,
            [PERMISSION_CATEGORY_ADD], matchingSettings,
        ).authorized).toBe(true);
        expect(bacACDF(
            [descriptionRestrictedAddGrant], undefined, additionWithAnEmptyEntry,
            [PERMISSION_CATEGORY_ADD], matchingSettings,
        ).authorized).toBe(false);
        expect(bacACDF(
            [descriptionRestrictedAddGrant], undefined, additionWhoseDescriptionIsBob,
            [PERMISSION_CATEGORY_ADD], matchingSettings,
        ).authorized).toBe(false);
        expect(bacACDF(
            [descriptionRestrictedAddGrant], undefined, additionWhoseDescriptionIsAlice,
            [PERMISSION_CATEGORY_ADD], matchingSettings,
        ).authorized).toBe(true);
        // restrictedBy ignores source-value contexts: the French source still contains Alice.
        expect(bacACDF(
            [descriptionRestrictedAddGrant], undefined, additionWithContextualAliceInDescription,
            [PERMISSION_CATEGORY_ADD], matchingSettings,
        ).authorized).toBe(true);
    });

    it("does not apply restrictions for a different attribute type", () => {
        const addGrantWithADescriptionOnlyRestriction = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                restrictedBy: [new RestrictedValue(DESCRIPTION_TYPE, DESCRIPTION_TYPE)],
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantAdd),
            100, // precedence
            1, // allUsers specificity
        );
        const commonNameAddition: ValueRequest = { value: ALICE_COMMON_NAME, contexts: [ENGLISH_CONTEXT] };

        // The restriction's type is description, not the commonName being added.
        // Therefore no description/source-entry lookup is needed for this request.
        expect(bacACDF(
            [addGrantWithADescriptionOnlyRestriction], undefined, commonNameAddition,
            [PERMISSION_CATEGORY_ADD], matchingSettings,
        ).authorized).toBe(true);
    });

    it("still evaluates contexts after restrictedBy unsets grantAdd", () => {
        const contextMatcherLookup = vi.fn(matchingSettings.getContextMatcher);
        // Deliberately mixed permissions: call the constraint helper directly,
        // before bacACDF would split grants and denials into separate tuples.
        const mixedPermissionTuple = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                restrictedBy: [
                    new RestrictedValue(COMMON_NAME_TYPE, DESCRIPTION_TYPE),
                    new RestrictedValue(COMMON_NAME_TYPE, ALTERNATE_SOURCE_ATTRIBUTE_TYPE),
                ],
                contexts: [ENGLISH_CONTEXT_ASSERTION],
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantAdd, denyAdd, grantRead),
            100, // precedence
            1, // allUsers specificity
        );
        const englishAdditionWithNoSourceValues: ValueRequest = {
            value: ALICE_COMMON_NAME,
            contexts: [ENGLISH_CONTEXT],
            entryAttributes: [],
        };

        const constrainedTuple = applyACDFConstraints(mixedPermissionTuple, englishAdditionWithNoSourceValues, [PERMISSION_CATEGORY_ADD], {
            ...matchingSettings, getContextMatcher: contextMatcherLookup,
        });
        const updatedPermissions = constrainedTuple.grantsAndDenials;
        // restrictedBy disables the add grant; English contexts separately disable
        // the add denial. The unrelated read grant must survive both steps.
        expect(grantsAndDenialsHasBit(updatedPermissions, grantAdd)).toBe(false);
        expect(grantsAndDenialsHasBit(updatedPermissions, denyAdd)).toBe(false);
        expect(grantsAndDenialsHasBit(updatedPermissions, grantRead)).toBe(true);
        expect(contextMatcherLookup).toHaveBeenCalledExactlyOnceWith(TEST_LANGUAGE_CONTEXT_TYPE);
        // The original tuple is reusable for another request and must not be mutated.
        expect(grantsAndDenialsHasBit(mixedPermissionTuple.grantsAndDenials, grantAdd)).toBe(true);
        expect(grantsAndDenialsHasBit(mixedPermissionTuple.grantsAndDenials, denyAdd)).toBe(true);
    });

    it("does not remove count or restrictedBy denials", () => {
        const unconditionalAddGrant = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantAdd),
            100, // lower precedence
            1, // allUsers specificity
        );
        const higherPrecedenceAddDenial = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                maxValueCount: [new MaxValueCount(COMMON_NAME_TYPE, 0)],
                restrictedBy: [new RestrictedValue(COMMON_NAME_TYPE, DESCRIPTION_TYPE)],
                _unrecognizedExtensionsList: [],
            }),
            permissions(denyAdd),
            200, // denial should still win
            1, // allUsers specificity
        );
        const additionWithoutCountOrSourceData: ValueRequest = {
            value: ALICE_COMMON_NAME,
            contexts: [ENGLISH_CONTEXT],
        };

        // These two constraints can disable grants, not erase existing denials.
        // Missing constraint data must not remove the higher-precedence denial.
        expect(bacACDF(
            [unconditionalAddGrant, higherPrecedenceAddDenial], undefined, additionWithoutCountOrSourceData,
            [PERMISSION_CATEGORY_ADD], matchingSettings,
        ).authorized).toBe(false);
    });

    it.each([
        { operationName: "add", operation: PERMISSION_CATEGORY_ADD, grantedBit: grantAdd },
        { operationName: "import", operation: PERMISSION_CATEGORY_IMPORT, grantedBit: grantImport },
    ])("checks immediate-subordinate counts for $operationName", ({ operation, grantedBit }) => {
        // Policy: add/import an entry only if its superior will have at most two children.
        const entryGrantWithTwoChildLimit = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                entry: null,
                maxImmSub: 2,
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantedBit), // explicitly grantAdd or grantImport, as listed above
            100, // precedence
            1, // allUsers specificity
        );
        const resultingTwoChildren: ProtectedItem = { entry: [], siblingsCount: 2 };
        const resultingThreeChildren: ProtectedItem = { entry: [], siblingsCount: 3 };
        const unknownChildCount: ProtectedItem = { entry: [] };
        const superiorInAnotherDSA: ProtectedItem = {
            entry: [],
            immediateSuperiorInSameDSA: false,
        };

        expect(bacACDF(
            [entryGrantWithTwoChildLimit], undefined, resultingTwoChildren,
            [operation], matchingSettings,
        ).authorized).toBe(true);
        expect(bacACDF(
            [entryGrantWithTwoChildLimit], undefined, resultingThreeChildren,
            [operation], matchingSettings,
        ).authorized).toBe(false);
        expect(bacACDF(
            [entryGrantWithTwoChildLimit], undefined, unknownChildCount,
            [operation], matchingSettings,
        ).authorized).toBe(false);
        // X.501 does not apply maxImmSub when the immediate superior is in another DSA.
        expect(bacACDF(
            [entryGrantWithTwoChildLimit], undefined, superiorInAnotherDSA,
            [operation], matchingSettings,
        ).authorized).toBe(true);
    });

    it("discards a constrained grant before selecting the highest precedence", () => {
        const lowerPrecedenceUnconditionalGrant = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantAdd),
            100, // remains eligible when the higher grant fails its constraint
            1, // allUsers specificity
        );
        const higherPrecedenceZeroValueGrant = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                maxValueCount: [new MaxValueCount(COMMON_NAME_TYPE, 0)],
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantAdd),
            200, // would win precedence, but must be discarded first
            1, // allUsers specificity
        );
        const firstValueAddition: ValueRequest = {
            value: ALICE_COMMON_NAME,
            contexts: [ENGLISH_CONTEXT],
            valuesCount: 1,
        };

        const result = bacACDF(
            [higherPrecedenceZeroValueGrant, lowerPrecedenceUnconditionalGrant],
            undefined,
            firstValueAddition,
            [PERMISSION_CATEGORY_ADD],
            matchingSettings,
        );
        // A failed conditional grant is not an explicit denial: the lower grant wins.
        expect(result.authorized).toBe(true);
        expect(result.relevantTuples).toHaveLength(1);
        expect(grantsAndDenialsHasBit(higherPrecedenceZeroValueGrant.grantsAndDenials, grantAdd)).toBe(true);
    });
});

describe("BAC specificity (H2)", () => {
    it.each([1, 2])("retains denials at the same floored specificity %i in either input order", (specificity) => {
        // Supply synthetic specificity results directly; user/group matching is
        // outside this test. The .5 marker must not create a new specificity rank.
        const readGrantWithUncertainMembership = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantRead),
            100, // same precedence as the denial
            specificity + 0.5, // uncertainty marker added to the base rank
        );
        const readDenialAtTheSameBaseRank = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                _unrecognizedExtensionsList: [],
            }),
            permissions(denyRead),
            100, // same precedence as the grant
            specificity,
        );
        const valueToRead: ValueRequest = { value: ALICE_COMMON_NAME, contexts: [ENGLISH_CONTEXT] };

        // Both tuples survive specificity selection, so the denial wins in either order.
        expect(bacACDF(
            [readGrantWithUncertainMembership, readDenialAtTheSameBaseRank], undefined, valueToRead,
            [PERMISSION_CATEGORY_READ], matchingSettings,
        ).authorized).toBe(false);
        expect(bacACDF(
            [readDenialAtTheSameBaseRank, readGrantWithUncertainMembership], undefined, valueToRead,
            [PERMISSION_CATEGORY_READ], matchingSettings,
        ).authorized).toBe(false);
    });
});

describe("BAC permission splitting (H3)", () => {
    // An extra grant/deny pair beyond the 26 named X.500 permission bits.
    // The splitter must preserve unfamiliar extension bits too.
    const GRANT_EXTENSION_PERMISSION = 30;
    const DENY_EXTENSION_PERMISSION = 31;

    it("retains invoke and extension bits in mixed grant/deny tuples", () => {
        const bitString = permissions(
            grantRead, denyRead,
            grantInvoke, denyInvoke,
            GRANT_EXTENSION_PERMISSION, DENY_EXTENSION_PERMISSION,
        );
        const input = grantsAndDenialsToMask(bitString);
        const expectedGrants = (1 << grantRead) | (1 << grantInvoke) | (1 << GRANT_EXTENSION_PERMISSION);
        const expectedDenials = (1 << denyRead) | (1 << denyInvoke) | (1 << DENY_EXTENSION_PERMISSION);

        const [grants, denials] = splitGrantsAndDenials(input);
        expect(grants).toBe(expectedGrants);
        expect(denials).toBe(expectedDenials);
        expect(bitString[denyInvoke]).toBe(TRUE_BIT); // Splitting must not mutate the BIT STRING.
        expect(grantsAndDenialsToMask(bitString)).toBe(input);
    });

    it("does not lose an invoke denial during ACDF preprocessing", () => {
        // The read bits force this mixed clause down the splitting path. Its
        // denyInvoke bit must survive even though it lies beyond the old 24-bit limit.
        const mixedReadPermissionsAndInvokeDenial = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantRead, denyRead, denyInvoke),
            100, // same precedence as the invoke grant
            1, // allUsers specificity
        );
        const invokeGrant = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantInvoke),
            100, // same precedence as the denial
            1, // allUsers specificity
        );
        const valueForInvocation: ValueRequest = { value: ALICE_COMMON_NAME, contexts: [ENGLISH_CONTEXT] };

        expect(bacACDF(
            [mixedReadPermissionsAndInvokeDenial, invokeGrant], undefined, valueForInvocation,
            [PERMISSION_CATEGORY_INVOKE], matchingSettings,
        ).authorized).toBe(false);
    });

    it("preserves pure grants and denials without splitting", () => {
        const onlyGrants = grantsAndDenialsToMask(permissions(grantInvoke, GRANT_EXTENSION_PERMISSION));
        const onlyDenials = grantsAndDenialsToMask(permissions(denyInvoke, DENY_EXTENSION_PERMISSION));
        for (const input of [onlyGrants, onlyDenials]) {
            const result = splitGrantsAndDenials(input);
            expect(result).toHaveLength(1);
            expect(result[0]).toBe(input); // Already-pure masks are returned as the same number.
        }
    });

    it("reads tuples from an iterator", () => {
        const addGrant = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantAdd),
            100,
            1,
        );
        const valueRequest: ValueRequest = { value: ALICE_COMMON_NAME };
        expect(discardNonRelevantACDFTuples(
            [addGrant].values(),
            undefined,
            valueRequest,
            [PERMISSION_CATEGORY_ADD],
            matchingSettings,
        )).toHaveLength(1);
    });

    it("keeps a bit-31 execute denial through ACDF splitting", () => {
        // Category 15 is grantExecuteMethod / denyExecuteMethod (bits 30 and 31).
        const execute = [ grantExecuteMethod / 2 ];
        const mixed = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantRead, denyRead, grantExecuteMethod, denyExecuteMethod),
            100,
            1,
        );
        const executeGrant = new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                allAttributeValues: [COMMON_NAME_TYPE],
                _unrecognizedExtensionsList: [],
            }),
            permissions(grantExecuteMethod),
            100,
            1,
        );
        const valueForInvocation: ValueRequest = { value: ALICE_COMMON_NAME, contexts: [ENGLISH_CONTEXT] };

        expect(bacACDF(
            [executeGrant], undefined, valueForInvocation, execute, matchingSettings,
        ).authorized).toBe(true);
        expect(bacACDF(
            [mixed, executeGrant], undefined, valueForInvocation, execute, matchingSettings,
        ).authorized).toBe(false);
    });
});

describe("BAC ranking", () => {
    function entryTuple (
        precedence: number | bigint,
        specificity: number,
        bits: number[],
    ): ACDFTupleExtended {
        return new ACDFTupleExtended(
            ALL_USERS,
            AUTH_NONE,
            Object.assign(new ProtectedItems(), {
                entry: null,
                _unrecognizedExtensionsList: [],
            }),
            permissions(...bits),
            precedence,
            specificity,
        );
    }

    const entryRequest: ProtectedItem = { entry: [] };
    const read = [ PERMISSION_CATEGORY_READ ];

    it("does not reorder the caller's tuples and keeps equal precedences stable", () => {
        const low = entryTuple(10, 1, [ grantRead ]);
        const highFirst = entryTuple(50, 1, [ grantRead ]);
        const mid = entryTuple(30, 1, [ grantRead ]);
        const highSecond = entryTuple(50, 4, [ grantRead ]);
        const input = [ low, highFirst, mid, highSecond ];
        const result = bacACDF(input, undefined, entryRequest, read, matchingSettings);

        expect(input.map((tuple) => tuple.precedence)).toEqual([ 10, 50, 30, 50 ]);
        expect(result.relevantTuples.map((tuple) => tuple.userClassSpecificity)).toEqual([ 1, 4, 1, 1 ]);
        expect(result.relevantTuples[0]).toBe(highFirst);
        expect(result.relevantTuples[1]).toBe(highSecond);
        expect(result.mostUserSpecificTuples).toEqual([ highSecond ]);
        expect(result.authorized).toBe(true);
    });

    it("ranks more than eight tuples by descending precedence", () => {
        const precedences = [ 3, 9, 1, 8, 2, 7, 4, 6, 5, 0 ];
        const tuples = precedences.map((precedence) => entryTuple(
            precedence,
            1,
            precedence === 9 ? [ denyRead ] : [ grantRead ],
        ));
        const inputOrder = tuples.slice();
        const result = bacACDF(tuples, undefined, entryRequest, read, matchingSettings);

        expect(tuples).toEqual(inputOrder);
        expect(result.relevantTuples.map((tuple) => tuple.precedence)).toEqual(
            [ 9, 8, 7, 6, 5, 4, 3, 2, 1, 0 ],
        );
        expect(result.authorized).toBe(false);
        expect(result.precedentTuples).toEqual([ result.relevantTuples[0] ]);
    });

    it("reuses pure tuples when every precedence is the same", () => {
        const tuples = [ 0, 1, 2, 3, 4, 5, 6, 7, 8, 9 ].map(() => entryTuple(40, 1, [ grantRead ]));
        const result = bacACDF(tuples, undefined, entryRequest, read, matchingSettings);

        expect(result.authorized).toBe(true);
        expect(result.relevantTuples[0]).toBe(tuples[0]);
        expect(result.relevantTuples[9]).toBe(tuples[9]);
    });

    it("keeps pure tuples that precede a mixed grant and denial", () => {
        const earlier = entryTuple(10, 1, [ grantRead ]);
        const mixed = entryTuple(5, 1, [ grantRead, denyRead ]);
        const later = entryTuple(1, 1, [ grantRead ]);
        const result = bacACDF([ earlier, mixed, later ], undefined, entryRequest, read, matchingSettings);

        expect(result.relevantTuples[0]).toBe(earlier);
        expect(result.relevantTuples).toHaveLength(4);
        expect(result.relevantTuples[3]).toBe(later);
        expect(result.authorized).toBe(true);
    });

    it("ranks an unsafe integer precedence beyond every safe precedence", () => {
        const hugeDenial = entryTuple(BigInt(Number.MAX_SAFE_INTEGER) + 2n, 1, [ denyRead ]);
        const ordinaryGrant = entryTuple(255, 1, [ grantRead ]);
        const denied = bacACDF(
            [ ordinaryGrant, hugeDenial ],
            undefined,
            entryRequest,
            read,
            matchingSettings,
        );
        expect(denied.authorized).toBe(false);
        expect(denied.precedentTuples).toEqual([ hugeDenial ]);

        const hugeNegativeDenial = entryTuple(BigInt(Number.MIN_SAFE_INTEGER) - 2n, 1, [ denyRead ]);
        const weakestGrant = entryTuple(0, 1, [ grantRead ]);
        const allowed = bacACDF(
            [ hugeNegativeDenial, weakestGrant ],
            undefined,
            entryRequest,
            read,
            matchingSettings,
        );
        expect(allowed.authorized).toBe(true);
        expect(allowed.precedentTuples).toEqual([ weakestGrant ]);
    });
});
