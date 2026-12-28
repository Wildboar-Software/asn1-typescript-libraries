import { ObjectIdentifier, type ASN1Element } from "@wildboar/asn1";
import { DER, _encodeInteger, _encodeUTF8String } from "@wildboar/asn1/functional";
import { Attribute, AttributeTypeAndValue } from "@wildboar/pki-stub";
import { EntryInformation } from "../modules/DirectoryAbstractService/EntryInformation.ta.mjs";
import { SortKey } from "../modules/DirectoryAbstractService/SortKey.ta.mjs";
import { ListResultData_listInfo_subordinates_Item as Subordinate } from "../modules/DirectoryAbstractService/ListResultData-listInfo-subordinates-Item.ta.mjs";
import { integerOrderingMatch } from "../matching/ordering/integerOrderingMatch.mjs";
import { compareEntries } from "./compareEntries.mjs";
import { compareSubordinates } from "./compareSubordinates.mjs";
import { createEqualityMatcher, createOrderingMatcher, type Matcher } from "../types/matching.mjs";
import { asDITDescending } from "@wildboar/dn";

const type = ObjectIdentifier.fromString("1.2.3.4");
const rule = ObjectIdentifier.fromString("1.2.3.5");
const otherType = ObjectIdentifier.fromString("1.2.3.6");
const unavailableRule = ObjectIdentifier.fromString("1.2.3.7");
const integer = (n: number) => _encodeInteger(n, DER);
const entry = (...values: number[]) => new EntryInformation(
    { rdnSequence: asDITDescending([]) },
    true,
    [{ attribute: new Attribute(type, values.map(integer)) }],
);
const subordinate = (n: number) => new Subordinate([
    new AttributeTypeAndValue(type, integer(n)),
]);
const keys = [new SortKey(type, rule)];
const lookup = (oid: ObjectIdentifier) => oid.isEqualTo(rule) ? integerOrderingMatch : undefined;

describe("ordering results with Matcher", () => {
    it("orders search entries, including multi-valued attributes and reverse order", () => {
        expect(compareEntries(lookup, entry(1), entry(2), keys)).toBeLessThan(0);
        expect(compareEntries(lookup, entry(2), entry(1), keys)).toBeGreaterThan(0);
        expect(compareEntries(lookup, entry(1), entry(1), keys)).toBe(0);
        expect(compareEntries(lookup, entry(1, 5), entry(3), keys)).toBeLessThan(0);
        expect(compareEntries(lookup, entry(1, 5), entry(3), keys, true)).toBeLessThan(0);
        expect(compareEntries(lookup, entry(1), entry(2), keys, true)).toBeGreaterThan(0);
    });

    it("orders list subordinates and reverses the result", () => {
        expect(compareSubordinates(lookup, subordinate(1), subordinate(2), keys)).toBeLessThan(0);
        expect(compareSubordinates(lookup, subordinate(2), subordinate(1), keys)).toBeGreaterThan(0);
        expect(compareSubordinates(lookup, subordinate(1), subordinate(1), keys)).toBe(0);
        expect(compareSubordinates(lookup, subordinate(1), subordinate(2), keys, true)).toBeGreaterThan(0);
    });

    it.each([false, true])("places missing list sort values last (reverse=%s)", (reverse) => {
        const missing = new Subordinate([new AttributeTypeAndValue(otherType, integer(0))]);
        const present = subordinate(1);
        expect(compareSubordinates(lookup, missing, present, keys, reverse)).toBeGreaterThan(0);
        expect(compareSubordinates(lookup, present, missing, keys, reverse)).toBeLessThan(0);
        const sorted = [missing, subordinate(2), present].sort(
            (a, b) => compareSubordinates(lookup, a, b, keys, reverse),
        );
        expect(sorted.map((item) => item.rdn[0].type_.isEqualTo(type)
            ? Number(item.rdn[0].value.integer) : undefined))
            .toEqual(reverse ? [2, 1, undefined] : [1, 2, undefined]);
    });

    it("retains existing missing-value ordering", () => {
        expect(compareEntries(lookup, entry(), entry(1), keys)).toBeGreaterThan(0);
        expect(compareEntries(lookup, entry(), entry(1), keys, true)).toBeGreaterThan(0);
        expect(compareEntries(lookup, entry(), entry(1), keys, true, true)).toBeLessThan(0);
    });

    it("uses a supplied sorter for both result types", () => {
        const sorter = vi.fn((a: ASN1Element, b: ASN1Element) => Number(a.integer) - Number(b.integer));
        const matcher: Matcher = Object.assign(vi.fn<Matcher>(() => false), { sorter });
        const getMatcher = () => matcher;
        expect(compareEntries(getMatcher, entry(1), entry(2), keys)).toBeLessThan(0);
        expect(compareSubordinates(getMatcher, subordinate(2), subordinate(1), keys)).toBeGreaterThan(0);
        expect(sorter).toHaveBeenCalledTimes(2);
        expect(matcher).not.toHaveBeenCalled();
    });

    it("does not use a heterogeneous matcher to sort stored values", () => {
        const decoder = vi.fn((el: ASN1Element) => Number(el.utf8String));
        const comparator = vi.fn((a: number, b: number | ASN1Element) => (
            a - Number(typeof b === "number" ? b : b.integer)
        ));
        const matcher = createOrderingMatcher(decoder, comparator, undefined, true);
        const getMatcher = () => matcher;

        expect(compareEntries(getMatcher, entry(1), entry(2), keys)).toBe(0);
        expect(compareEntries(getMatcher, entry(), entry(2), keys)).toBe(0);
        expect(compareSubordinates(getMatcher, subordinate(1), subordinate(2), keys)).toBe(0);
        expect(decoder).not.toHaveBeenCalled();
        expect(comparator).not.toHaveBeenCalled();
    });

    it("also skips a heterogeneous matcher built with createEqualityMatcher", () => {
        const decoder = vi.fn((el: ASN1Element) => el.utf8String);
        const matcher = createEqualityMatcher(decoder, () => true, undefined, true);
        const getMatcher = () => matcher;
        expect(matcher.assertionSyntaxDiffersFromValueSyntax).toBe(true);
        expect(compareEntries(getMatcher, entry(1), entry(2), keys)).toBe(0);
        expect(compareSubordinates(getMatcher, subordinate(1), subordinate(2), keys)).toBe(0);
        expect(decoder).not.toHaveBeenCalled();
    });

    it("ignores an unavailable rule and compares the next key", () => {
        const getMatcher = vi.fn((oid: ObjectIdentifier) => (
            oid.isEqualTo(rule) ? integerOrderingMatch : undefined
        ));
        const sortKeys = [new SortKey(type, unavailableRule), ...keys];

        expect(compareEntries(getMatcher, entry(1), entry(2), sortKeys)).toBeLessThan(0);
        expect(compareSubordinates(getMatcher, subordinate(1), subordinate(2), sortKeys)).toBeLessThan(0);
        expect(compareEntries(getMatcher, entry(1), entry(2), sortKeys, true)).toBeGreaterThan(0);
        expect(compareSubordinates(getMatcher, subordinate(1), subordinate(2), sortKeys, true)).toBeGreaterThan(0);
        expect(getMatcher.mock.calls.map(([oid]) => oid.toString())).not.toContain(type.toString());
    });

    it("continues to the next key when both results lack the first attribute", () => {
        const sortKeys = [new SortKey(otherType, rule), ...keys];

        expect(compareEntries(lookup, entry(1), entry(2), sortKeys)).toBeLessThan(0);
        expect(compareSubordinates(lookup, subordinate(1), subordinate(2), sortKeys)).toBeLessThan(0);
        expect(compareEntries(lookup, entry(1), entry(2), sortKeys, true)).toBeGreaterThan(0);
        expect(compareSubordinates(lookup, subordinate(1), subordinate(2), sortKeys, true)).toBeGreaterThan(0);
    });

    it("ignores a heterogeneous rule and compares the next key", () => {
        const decoder = vi.fn((el: ASN1Element) => Number(el.utf8String));
        const heterogeneous = createOrderingMatcher(
            decoder,
            (a, b) => a - Number(typeof b === "number" ? b : b.integer),
            undefined,
            true,
        );
        const getMatcher = (oid: ObjectIdentifier): Matcher | undefined => (
            oid.isEqualTo(unavailableRule) ? heterogeneous : lookup(oid)
        );
        const sortKeys = [new SortKey(type, unavailableRule), ...keys];

        expect(compareEntries(getMatcher, entry(1), entry(2), sortKeys)).toBeLessThan(0);
        expect(compareSubordinates(getMatcher, subordinate(1), subordinate(2), sortKeys)).toBeLessThan(0);
        expect(decoder).not.toHaveBeenCalled();
    });

    it("does not ignore a key when only one result lacks its value", () => {
        const sortKeys = [new SortKey(otherType, rule), ...keys];
        const a = new EntryInformation({ rdnSequence: asDITDescending([]) }, true, [
            { attribute: new Attribute(otherType, [integer(1)]) },
            { attribute: new Attribute(type, [integer(2)]) },
        ]);
        const b = entry(1);
        const aSub = new Subordinate([
            new AttributeTypeAndValue(otherType, integer(1)),
            new AttributeTypeAndValue(type, integer(2)),
        ]);
        const bSub = subordinate(1);

        expect(compareEntries(lookup, a, b, sortKeys)).toBeLessThan(0);
        expect(compareSubordinates(lookup, aSub, bSub, sortKeys)).toBeLessThan(0);
    });

    it("returns equality when no usable keys remain", () => {
        const sortKeys = [new SortKey(type, unavailableRule), new SortKey(otherType, rule)];
        expect(compareEntries(lookup, entry(1), entry(2), sortKeys)).toBe(0);
        expect(compareSubordinates(lookup, subordinate(1), subordinate(2), sortKeys)).toBe(0);
    });
});
