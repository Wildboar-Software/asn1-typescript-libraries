import { ObjectIdentifier } from "@wildboar/asn1";
import { DER, _encodeUTF8String } from "@wildboar/asn1/functional";
import { AttributeValueAssertion } from "../modules/InformationFramework/AttributeValueAssertion.ta.mjs";
import type { Filter } from "../modules/DirectoryAbstractService/Filter.ta.mjs";
import { getOverspecFilter } from "./getOverspecFilter.mjs";

const CN = ObjectIdentifier.fromString("2.5.4.3");
const SN = ObjectIdentifier.fromString("2.5.4.4");
const TITLE = ObjectIdentifier.fromString("2.5.4.12");
const DEPT = ObjectIdentifier.fromString("2.5.4.11");

function eqFilter (oid: ObjectIdentifier, text: string): Filter {
    return {
        item: {
            equality: new AttributeValueAssertion(oid, _encodeUTF8String(text, DER)),
        },
    };
}

describe("getOverspecFilter", () => {
    it("returns the leaf filter when it matched and undefined when it did not", () => {
        const a = eqFilter(CN, "Alice");

        expect(getOverspecFilter(a, new Set([a]))).toBe(a);
        expect(getOverspecFilter(a, new Set())).toBeUndefined();
    });

    it("matches Filter nodes strictly by object reference, not structural equality", () => {
        const a1 = eqFilter(CN, "Alice");
        const a2 = eqFilter(CN, "Alice");

        expect(getOverspecFilter(a1, new Set([a2]))).toBeUndefined();
        expect(getOverspecFilter(a1, new Set([a1]))).toBe(a1);
    });

    it("prunes and-filters and unwraps single remaining child", () => {
        const a = eqFilter(CN, "Alice");
        const b = eqFilter(SN, "Smith");
        const c = eqFilter(TITLE, "Astronaut");
        const filter: Filter = { and: [a, b, c] };

        expect(getOverspecFilter(filter, new Set())).toBeUndefined();
        expect(getOverspecFilter(filter, new Set([a]))).toBe(a);
        expect(getOverspecFilter(filter, new Set([a, b]))).toEqual({ and: [a, b] });
        expect(getOverspecFilter(filter, new Set([a, b, c]))).toEqual({ and: [a, b, c] });
        // Original filter is untouched.
        expect(filter.and).toHaveLength(3);
    });

    it("prunes or-filters and unwraps single remaining child", () => {
        const a = eqFilter(CN, "Alice");
        const b = eqFilter(SN, "Smith");
        const c = eqFilter(TITLE, "Astronaut");
        const filter: Filter = { or: [a, b, c] };

        expect(getOverspecFilter(filter, new Set())).toBeUndefined();
        expect(getOverspecFilter(filter, new Set([filter, b]))).toBe(b);
        expect(getOverspecFilter(filter, new Set([filter, a, c]))).toEqual({ or: [a, c] });
    });

    it("drops an unmatched and-branch inside a matching or even if its leaves matched separately", () => {
        const cnAlice = eqFilter(CN, "Alice");
        const snSmith = eqFilter(SN, "Smith");
        const titleCEO = eqFilter(TITLE, "CEO");
        const deptEng = eqFilter(DEPT, "Engineering");

        const innerAnd: Filter = { and: [cnAlice, snSmith] };
        const orBranch: Filter = { or: [innerAnd, titleCEO] };
        const root: Filter = { and: [orBranch, deptEng] };

        // cnAlice and snSmith matched separate entries, so innerAnd is NOT in matchedFilters,
        // while titleCEO (and hence orBranch) and deptEng DID match.
        const matched = new Set<Filter>([cnAlice, snSmith, titleCEO, orBranch, deptEng]);
        expect(getOverspecFilter(root, matched)).toEqual({ and: [titleCEO, deptEng] });

        // If innerAnd DID match an entry, both or-branches are retained.
        const matchedBoth = new Set<Filter>([cnAlice, snSmith, innerAnd, titleCEO, orBranch, deptEng]);
        expect(getOverspecFilter(root, matchedBoth)).toEqual({
            and: [{ or: [{ and: [cnAlice, snSmith] }, titleCEO] }, deptEng],
        });
    });

    it("salvages nested matched items inside an unmatched or-filter", () => {
        const cnAlice = eqFilter(CN, "Alice");
        const titleAstronaut = eqFilter(TITLE, "Astronaut");
        const snTypo = eqFilter(SN, "Typo");
        const innerAnd: Filter = { and: [cnAlice, titleAstronaut] };
        const orNode: Filter = { or: [innerAnd, snTypo] };

        // Neither branch of orNode matched as a whole, only cnAlice matched.
        expect(getOverspecFilter(orNode, new Set([cnAlice]))).toBe(cnAlice);
    });

    it("returns undefined for empty and / or filters", () => {
        const a = eqFilter(CN, "Alice");
        const emptyAnd: Filter = { and: [] };
        const emptyOr: Filter = { or: [] };
        expect(getOverspecFilter(emptyAnd, new Set([emptyAnd, a]))).toBeUndefined();
        expect(getOverspecFilter(emptyOr, new Set([a]))).toBeUndefined();
    });

    it("retains not-filters intact iff the not node itself matched", () => {
        const a = eqFilter(CN, "Alice");
        const b = eqFilter(TITLE, "Boss");
        const c = eqFilter(SN, "Exec");
        const notB: Filter = { not: b };
        const innerOr: Filter = { or: [b, c] };
        const notOr: Filter = { not: innerOr };
        const compound: Filter = { and: [a, notOr] };

        // Inner item b matched, but notB itself did NOT match -> omitted.
        expect(getOverspecFilter(notB, new Set([b]))).toBeUndefined();
        // notB itself matched (even though b did not) -> retained intact.
        expect(getOverspecFilter(notB, new Set([notB]))).toBe(notB);

        // Compound: only a matched, notOr did not (even if innerOr/b matched).
        expect(getOverspecFilter(compound, new Set([a, b, innerOr]))).toBe(a);
        // Compound: only notOr matched.
        expect(getOverspecFilter(compound, new Set([notOr]))).toBe(notOr);
        // Compound: both a and notOr matched.
        expect(getOverspecFilter(compound, new Set([a, notOr]))).toEqual({ and: [a, notOr] });
    });

    it("retains nested double negation iff the outer not node matched", () => {
        const a = eqFilter(CN, "Alice");
        const innerNot: Filter = { not: a };
        const outerNot: Filter = { not: innerNot };

        expect(getOverspecFilter(outerNot, new Set([outerNot, a]))).toBe(outerNot);
        expect(getOverspecFilter(outerNot, new Set([innerNot]))).toBeUndefined();
        expect(getOverspecFilter(outerNot, new Set([a]))).toBeUndefined();
    });

    it("returns undefined for unknown filter alternatives", () => {
        const a = eqFilter(CN, "Alice");
        expect(getOverspecFilter({} as Filter, new Set([a]))).toBeUndefined();
    });

    it("respects recursionTTL bounds and rejects invalid budgets", () => {
        const a = eqFilter(CN, "Alice");
        const deep: Filter = { and: [{ and: [a] }] }; // 3 nodes on the path

        expect(getOverspecFilter(deep, new Set([a]), 3)).toBe(a);
        expect(getOverspecFilter(deep, new Set([a]), 2)).toBeUndefined();
        expect(getOverspecFilter(deep, new Set([a]), 0)).toBeUndefined();
        expect(getOverspecFilter(deep, new Set([a]), -1)).toBeUndefined();
        expect(getOverspecFilter(deep, new Set([a]), Number.NaN)).toBeUndefined();
        expect(getOverspecFilter(deep, new Set([a]), Number.POSITIVE_INFINITY)).toBeUndefined();
        expect(getOverspecFilter(deep, new Set([a]), 2.5)).toBeUndefined();
    });
});
