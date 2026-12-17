import { ObjectIdentifier } from "@wildboar/asn1";
import { DER, _encodeInteger, _encodeUTF8String } from "@wildboar/asn1/functional";
import { MATCH_FLAG_ORDERING_GREATER, type Matcher } from "../types/matching.mjs";
import { caseIgnoreOrderingMatch } from "../matching/ordering/caseIgnoreOrderingMatch.mjs";
import { compareOrderingValues } from "./compareOrderingValues.mjs";

const type = ObjectIdentifier.fromString("1.2.3.4");
const a = _encodeInteger(1, DER);
const b = _encodeInteger(2, DER);

describe("compareOrderingValues", () => {
    it("uses the sorter once when it is available", () => {
        const sorter = vi.fn(() => 7);
        const matcher: Matcher = Object.assign(vi.fn<Matcher>(() => false), { sorter });
        expect(compareOrderingValues(matcher, type, a, b)).toBe(7);
        expect(sorter).toHaveBeenCalledExactlyOnceWith(a, b);
        expect(matcher).not.toHaveBeenCalled();
    });

    it("uses the ordering rule's assertion normalization", () => {
        const uppercase = _encodeUTF8String("ZULU", DER);
        const lowercase = _encodeUTF8String("alpha", DER);
        expect(compareOrderingValues(caseIgnoreOrderingMatch, type, uppercase, lowercase)).toBeGreaterThan(0);
        expect(compareOrderingValues(caseIgnoreOrderingMatch, type, lowercase, uppercase)).toBeLessThan(0);
    });

    it("does not fall back when the sorter is indeterminate", () => {
        const matcher: Matcher = Object.assign(vi.fn<Matcher>(() => true), {
            sorter: vi.fn(() => undefined),
        });
        expect(compareOrderingValues(matcher, type, a, b)).toBeUndefined();
        expect(matcher).not.toHaveBeenCalled();
    });

    it("does not compare values with a heterogeneous matcher", () => {
        const matcher: Matcher = Object.assign(vi.fn<Matcher>(() => true), {
            assertionSyntaxDiffersFromValueSyntax: true,
        });
        expect(compareOrderingValues(matcher, type, a, b)).toBeUndefined();
        expect(matcher).not.toHaveBeenCalled();
    });

    it("distinguishes less than, equality, and indeterminate matches", () => {
        const less = vi.fn<Matcher>(() => true);
        expect(compareOrderingValues(less, type, a, b)).toBe(-1);
        expect(less).toHaveBeenCalledTimes(1);
        expect(compareOrderingValues(() => false, type, a, b)).toBe(0);
        expect(compareOrderingValues(() => undefined, type, a, b)).toBeUndefined();
        expect(compareOrderingValues((_a, _v, _get, flags) => (
            flags ? undefined : false
        ), type, a, b)).toBeUndefined();
    });

    it("uses the greater-than flag in the fallback", () => {
        const matcher = vi.fn<Matcher>((_a, _v, _get, flags) => (
            flags === MATCH_FLAG_ORDERING_GREATER
        ));
        expect(compareOrderingValues(matcher, type, a, b)).toBe(1);
        expect(matcher).toHaveBeenCalledTimes(2);
    });
});
