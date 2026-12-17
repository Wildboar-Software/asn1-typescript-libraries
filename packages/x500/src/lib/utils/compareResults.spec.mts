import { ObjectIdentifier } from "@wildboar/asn1";
import { DER, _encodeInteger } from "@wildboar/asn1/functional";
import { Attribute, AttributeTypeAndValue } from "@wildboar/pki-stub";
import { EntryInformation } from "../modules/DirectoryAbstractService/EntryInformation.ta.mjs";
import { SortKey } from "../modules/DirectoryAbstractService/SortKey.ta.mjs";
import { ListResultData_listInfo_subordinates_Item as Subordinate } from "../modules/DirectoryAbstractService/ListResultData-listInfo-subordinates-Item.ta.mjs";
import { integerOrderingMatch } from "../matching/ordering/integerOrderingMatch.mjs";
import { compareEntries } from "./compareEntries.mjs";
import { compareSubordinates } from "./compareSubordinates.mjs";

const type = ObjectIdentifier.fromString("1.2.3.4");
const rule = ObjectIdentifier.fromString("1.2.3.5");
const integer = (n: number) => _encodeInteger(n, DER);
const entry = (...values: number[]) => new EntryInformation(
    { rdnSequence: [] },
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

    it("retains existing missing-value ordering", () => {
        expect(compareEntries(lookup, entry(), entry(1), keys)).toBeGreaterThan(0);
        expect(compareEntries(lookup, entry(), entry(1), keys, true)).toBeGreaterThan(0);
        expect(compareEntries(lookup, entry(), entry(1), keys, true, true)).toBeLessThan(0);
    });
});
