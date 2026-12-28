import { ASN1Construction, ASN1TagClass, ASN1UniversalType, BERElement, CERElement, DERElement, ObjectIdentifier, type ASN1Element } from "@wildboar/asn1";
import { BER, DER, _encodeObjectDescriptor, _encodePrintableString, _encodeUTF8String, _encodeVisibleString, _encodeSequence } from "@wildboar/asn1/functional";
import { describe, expect, it, vi } from "vitest";
import { AttributeTypeAndValue } from "../../modules/InformationFramework/AttributeTypeAndValue.ta.mjs";
import { Attribute } from "../../modules/InformationFramework/Attribute.ta.mjs";
import { AttributeValueAssertion } from "../../modules/InformationFramework/AttributeValueAssertion.ta.mjs";
import { EntryInformation } from "../../modules/DirectoryAbstractService/EntryInformation.ta.mjs";
import { evaluateFilter, type EvaluateFilterSettings } from "../../utils/evaluateFilter.mjs";
import { readDirectoryString, type DirectoryStringInput } from "../readValue.mjs";
import { approximatelyEqualStrings } from "../approximate.mjs";
import { stringsEqual } from "../constantTime.mjs";
import * as printableFastPath from "./printableStringMatch.mjs";
import * as caseIgnore from "./caseIgnoreMatch.mjs";
import { directoryStringFirstComponentMatchTyped } from "./directoryStringFirstComponentMatch.mjs";
import { dnsNameMatchTyped } from "./dnsNameMatch.mjs";
import {
    createEqualityMatcher,
    MATCH_FLAG_APPROXIMATE,
    MATCH_FLAG_ASSERTION_NORMALIZED,
    MATCH_FLAG_ASSERTION_PRINTABLE,
    MATCH_FLAG_CONSTANT_TIME,
    MATCH_FLAG_READ_ASSERTION_CACHE,
    MATCH_FLAG_USED_FOR_NAME,
    MATCH_FLAG_VALUE_NORMALIZED,
    MATCH_FLAG_VALUE_PRINTABLE,
    MATCH_FLAG_WRITE_ASSERTION_CACHE,
    type Matcher,
} from "../../types/matching.mjs";
import caseExactMatch, { caseExactMatchTyped, decodeCaseExactMatchAssertion, normalizeCaseExactMatchAssertion } from "./caseExactMatch.mjs";
import caseIgnoreMatch, { caseIgnoreMatchTyped, decodeCaseIgnoreMatchAssertion, normalizeCaseIgnoreMatchAssertion } from "./caseIgnoreMatch.mjs";
import { asDITDescending } from "@wildboar/dn";

const type = ObjectIdentifier.fromString("2.5.4.3");
const atav = (value: ASN1Element) => new AttributeTypeAndValue(type, value);
const printable = (text: string) => _encodePrintableString(text, DER);
function ordinaryTyped(caseFold: boolean) {
    return (assertion: string, value: DirectoryStringInput, _get?: unknown, flags = 0): boolean | undefined => {
        const stored = (flags & MATCH_FLAG_VALUE_NORMALIZED)
            ? readDirectoryString(value)
            : readDirectoryString(value, { caseFold });
        if (stored === undefined) return undefined;
        if (flags & MATCH_FLAG_APPROXIMATE) return approximatelyEqualStrings(assertion, stored);
        return stringsEqual(assertion, stored, flags & MATCH_FLAG_CONSTANT_TIME);
    };
}
const ordinaryIgnoreTyped = ordinaryTyped(true);
const ordinaryExactTyped = ordinaryTyped(false);
const ordinaryIgnore = createEqualityMatcher(
    decodeCaseIgnoreMatchAssertion, ordinaryIgnoreTyped, undefined, false, normalizeCaseIgnoreMatchAssertion,
);
const ordinaryExact = createEqualityMatcher(
    decodeCaseExactMatchAssertion, ordinaryExactTyped, undefined, false, normalizeCaseExactMatchAssertion,
);
const matchers = [
    ["caseIgnoreMatch", caseIgnoreMatch, ordinaryIgnore, caseIgnoreMatchTyped, ordinaryIgnoreTyped],
    ["caseExactMatch", caseExactMatch, ordinaryExact, caseExactMatchTyped, ordinaryExactTyped],
] as const;

function outcome(matcher: Matcher, assertion: ASN1Element, value: ASN1Element, flags = 0): unknown {
    try {
        return { result: matcher(assertion, atav(value), undefined, flags) };
    } catch (error) {
        return { error: (error as Error).constructor.name };
    }
}

function constructed(parts: string[]): BERElement {
    const element = new BERElement(ASN1TagClass.universal, ASN1Construction.constructed, ASN1UniversalType.printableString);
    element.sequence = parts.map((part) => {
        const child = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.octetString);
        child.octetString = Buffer.from(part);
        return child;
    });
    return element;
}

describe.each(matchers)("%s printable fast path", (_name, matcher, ordinary, typed, ordinaryValue) => {
    it("agrees with the ordinary matcher on case, whitespace, and mismatches", () => {
        const inputs = ["A", "a", "  A ", "A  B", " a b ", "A B C", "  ", " ", "0", "A!B", ""];
        for (const left of inputs) {
            for (const right of inputs) {
                expect(outcome(matcher, printable(left), printable(right)))
                    .toEqual(outcome(ordinary, printable(left), printable(right)));
            }
        }
    });

    it("handles constructed BER strings and spaces across fragments", () => {
        for (const [left, right] of [
            [constructed(["  Ab", "  ", "C "]), printable("ab c")],
            [printable("AB C"), constructed(["a", "b  ", "c"])],
            [constructed([" ", " "]), constructed([" "])],
        ]) {
            expect(outcome(matcher, left, right)).toEqual(outcome(ordinary, left, right));
        }
    });

    it("handles nested BER OCTET STRING fragments parsed from bytes", () => {
        // X.690 8.23.3 and 8.7.3.2: PrintableString fragments are OCTET STRINGs.
        const input = new BERElement();
        input.fromBytes(Uint8Array.of(
            0x33, 0x80, 0x04, 0x02, 0x20, 0x41,
            0x24, 0x80, 0x04, 0x02, 0x20, 0x20,
            0x04, 0x02, 0x42, 0x20, 0x00, 0x00, 0x00, 0x00,
        ));
        expect(outcome(matcher, input, printable("A B"))).toEqual({ result: true });
        expect(outcome(matcher, input, printable("A B"))).toEqual(outcome(ordinary, input, printable("A B")));
        expect(outcome(matcher, printable("A B"), input)).toEqual(outcome(ordinary, printable("A B"), input));
    });

    it("handles canonical constructed CER PrintableStrings", () => {
        const input = new CERElement();
        input.printableString = `${"A".repeat(1000)} B`;
        input.tagClass = ASN1TagClass.universal;
        input.tagNumber = ASN1UniversalType.printableString;
        const parsed = new CERElement();
        parsed.fromBytes(input.toBytes());
        expect(parsed.construction).toBe(ASN1Construction.constructed);
        expect(parsed.sequence.map((fragment) => fragment.tagNumber))
            .toEqual([ASN1UniversalType.octetString, ASN1UniversalType.octetString]);
        const same = printable(`${"A".repeat(1000)} B`);
        for (const flag of [0, MATCH_FLAG_USED_FOR_NAME, MATCH_FLAG_CONSTANT_TIME]) {
            expect(outcome(matcher, parsed, same, flag)).toEqual({ result: true });
            expect(outcome(matcher, parsed, same, flag)).toEqual(outcome(ordinary, parsed, same, flag));
            expect(outcome(matcher, same, parsed, flag)).toEqual(outcome(ordinary, same, parsed, flag));
        }
    });

    it("preserves rejection of incorrectly tagged PrintableString fragments", () => {
        const invalid = constructed(["AB"]);
        invalid.sequence[0].tagNumber = ASN1UniversalType.printableString;
        for (const flag of [0, MATCH_FLAG_USED_FOR_NAME, MATCH_FLAG_CONSTANT_TIME]) {
            expect(outcome(matcher, invalid, printable("AB"), flag))
                .toEqual(outcome(ordinary, invalid, printable("AB"), flag));
            expect(outcome(matcher, printable("AB"), invalid, flag))
                .toEqual(outcome(ordinary, printable("AB"), invalid, flag));
        }
    });

    it("preserves errors and undefined results for malformed assertions and values", () => {
        for (const bytes of [[], [0x2a], [0xff], [0x41, 0x00]]) {
            const invalid = new DERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.printableString);
            invalid.value = Uint8Array.from(bytes);
            const valid = printable("ABC");
            expect(outcome(matcher, invalid, valid)).toEqual(outcome(ordinary, invalid, valid));
            expect(outcome(matcher, valid, invalid)).toEqual(outcome(ordinary, valid, invalid));
        }
    });

    it("agrees for every possible content octet", () => {
        for (const tag of [ASN1UniversalType.printableString, ASN1UniversalType.visibleString, ASN1UniversalType.objectDescriptor]) {
            for (let byte = 0; byte <= 0xff; byte++) {
                const element = new DERElement(ASN1TagClass.universal, ASN1Construction.primitive, tag);
                element.value = Uint8Array.of(byte);
                expect(outcome(matcher, element, printable("A"))).toEqual(outcome(ordinary, element, printable("A")));
                expect(outcome(matcher, printable("A"), element)).toEqual(outcome(ordinary, printable("A"), element));
            }
        }
    });

    it("compares all ASCII letter pairs under the selected rule", () => {
        for (let code = 0x41; code <= 0x5a; code++) {
            const upper = printable(String.fromCharCode(code));
            const lower = printable(String.fromCharCode(code + 0x20));
            expect(outcome(matcher, upper, lower)).toEqual(outcome(ordinary, upper, lower));
        }
    });

    it("preserves errors for malformed constructed values", () => {
        const invalid = constructed(["AB"]);
        invalid.sequence[0].tagNumber = ASN1UniversalType.integer;
        const valid = printable("AB");
        expect(outcome(matcher, invalid, valid)).toEqual(outcome(ordinary, invalid, valid));
        expect(outcome(matcher, valid, invalid)).toEqual(outcome(ordinary, valid, invalid));
        const invalidDER = new DERElement(ASN1TagClass.universal, ASN1Construction.constructed, ASN1UniversalType.printableString);
        invalidDER.sequence = [];
        expect(outcome(matcher, invalidDER, valid)).toEqual(outcome(ordinary, invalidDER, valid));
        expect(outcome(matcher, valid, invalidDER)).toEqual(outcome(ordinary, valid, invalidDER));
    });

    it("preserves flags and mixed syntax handling", () => {
        const flags = [0, MATCH_FLAG_USED_FOR_NAME, MATCH_FLAG_ASSERTION_NORMALIZED,
            MATCH_FLAG_VALUE_NORMALIZED, MATCH_FLAG_CONSTANT_TIME, MATCH_FLAG_APPROXIMATE];
        for (const flag of flags) {
            for (const value of [printable(" A  B "), _encodeUTF8String("a b", BER)]) {
                expect(outcome(matcher, printable(" A  B "), value, flag))
                    .toEqual(outcome(ordinary, printable(" A  B "), value, flag));
            }
        }
    });

    it("compares every typed assertion as-is, including non-normalized and Unicode strings", () => {
        const assertions = ["", " ", "A", "a", " A ", "A  B", "a b", "é", "a\u0000b", "😀"];
        const values = ["", " ", "  ", "A", "a", " A ", "A  B", "a b", "AB"];
        for (const assertion of assertions) {
            for (const text of values) {
                for (const flags of [0, MATCH_FLAG_ASSERTION_NORMALIZED, MATCH_FLAG_VALUE_NORMALIZED,
                    MATCH_FLAG_APPROXIMATE, MATCH_FLAG_CONSTANT_TIME]) {
                    expect(typed(assertion, printable(text), undefined, flags))
                        .toBe(ordinaryValue(assertion, printable(text), undefined, flags));
                }
            }
        }
    });

    it("compares strings marked printable without preparing them again", () => {
        const fast = vi.spyOn(printableFastPath, "matchPreparedPrintableValue");
        try {
            const flags = MATCH_FLAG_ASSERTION_PRINTABLE | MATCH_FLAG_VALUE_PRINTABLE;
            for (const assertion of ["", " ", "A", "a", "a b", "A B", "é"]) {
                for (const value of ["", " ", " A ", "A  B", "a b", "a@b.example", "!#$%"]) {
                    expect(typed(assertion, value, undefined, flags))
                        .toBe(ordinaryValue(assertion, value, undefined, flags));
                }
            }
            expect(fast).toHaveBeenCalled();
            fast.mockClear();
            typed("a", "A", undefined, flags | MATCH_FLAG_CONSTANT_TIME);
            typed("a", "A", undefined, flags | MATCH_FLAG_APPROXIMATE);
            typed("a", "A", undefined, flags | MATCH_FLAG_VALUE_NORMALIZED);
            expect(fast).not.toHaveBeenCalled();
        } finally {
            fast.mockRestore();
        }
    });

    it("does not decode primitive or constructed stored values, even for multi-value attributes", () => {
        const assertion = printable("Alice");
        const other = _encodePrintableString("Nobody", BER);
        const stored = constructed(["Al", "ice"]);
        const matches = new Attribute(type, []);
        const getter = vi.spyOn(BERElement.prototype, "printableString", "get");
        try {
            expect(matcher(assertion, new Attribute(type, [other, stored]), undefined, 0, matches)).toBe(true);
            expect(matches.values).toEqual([stored]);
            expect(getter).not.toHaveBeenCalled();
        } finally {
            getter.mockRestore();
        }
    });

    it("uses the ordinary value decoder when constant-time matching is requested", () => {
        const stored = _encodePrintableString("Alice", BER);
        const getter = vi.spyOn(BERElement.prototype, "printableString", "get");
        try {
            expect(matcher(printable("Alice"), new Attribute(type, [stored]), undefined, MATCH_FLAG_CONSTANT_TIME))
                .toBe(true);
            expect(getter).toHaveBeenCalled();
        } finally {
            getter.mockRestore();
        }
    });

    it("checks a whole stored value for invalid characters before returning a mismatch", () => {
        const invalid = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.printableString);
        invalid.value = Uint8Array.of(0x5a, 0xff);
        expect(outcome(matcher, printable("A"), invalid)).toEqual({ result: undefined });
    });

    it("optimizes values reached through search filter evaluation", () => {
        const stored = [_encodePrintableString("Nobody", BER), constructed(["Al", "ice"])];
        const entry = new EntryInformation({ rdnSequence: asDITDescending([]) }, true, [{
            attribute: new Attribute(type, stored),
        }]);
        const options: EvaluateFilterSettings = {
            getEqualityMatcher: () => matcher,
            getApproximateMatcher: () => matcher,
            getOrderingMatcher: () => matcher,
            getSubstringsMatcher: () => matcher,
            getContextMatcher: () => undefined,
            determineAbsentMatch: () => true,
            isMatchingRuleCompatibleWithAttributeType: () => true,
            isAttributeSubtype: (a, b) => a.isEqualTo(b),
            permittedToMatch: () => true,
            matchedValuesOnly: true,
        };
        const filter = { item: { equality: new AttributeValueAssertion(type, printable("Alice")) } };
        const getter = vi.spyOn(BERElement.prototype, "printableString", "get");
        try {
            const result = evaluateFilter(filter, [entry], options);
            expect(result.matched).toBe(true);
            expect(result.matchedValues?.[0].attributes[0].values).toEqual([stored[1]]);
            expect(getter).not.toHaveBeenCalled();
        } finally {
            getter.mockRestore();
        }
    });

    it("retains multi-value, matched-value, and assertion-cache behavior", () => {
        const assertion = printable("ALICE");
        const value = printable("ALICE");
        const other = printable("BOB");
        const attribute = new Attribute(type, [other, value]);
        const found = new Attribute(type, []);
        expect(matcher(assertion, attribute, undefined, 0, found)).toBe(true);
        expect(found.values).toEqual([value]);
        const foundSingle = new Attribute(type, []);
        expect(matcher(assertion, atav(value), undefined, 0, foundSingle)).toBe(true);
        expect(foundSingle.values).toEqual([value]);

        expect(matcher(assertion, atav(value), undefined, MATCH_FLAG_WRITE_ASSERTION_CACHE)).toBe(true);
        assertion.value = printable("BOB").value;
        expect(matcher(assertion, atav(value), undefined, MATCH_FLAG_READ_ASSERTION_CACHE)).toBe(true);
        expect(matcher(assertion, atav(value))).toBe(false);
    });
});

describe("printable match flags", () => {
    it("passes assertion syntax information to every value and reuses it on cache hits", () => {
        const seen: number[] = [];
        const matcher = createEqualityMatcher(
            readDirectoryString,
            (_assertion, _value, _get, flags = 0) => {
                seen.push(flags);
                return false;
            },
        );
        const attr = new Attribute(type, [printable("A"), printable("B")]);
        const assertion = printable("A");
        matcher(assertion, attr, undefined, MATCH_FLAG_WRITE_ASSERTION_CACHE);
        expect(seen).toHaveLength(2);
        expect(seen.every((flags) => Boolean(flags & MATCH_FLAG_ASSERTION_PRINTABLE))).toBe(true);
        seen.length = 0;
        assertion.tagNumber = ASN1UniversalType.utf8String;
        assertion.value = _encodeUTF8String("é", DER).value;
        matcher(assertion, attr, undefined, MATCH_FLAG_READ_ASSERTION_CACHE);
        expect(seen.every((flags) => Boolean(flags & MATCH_FLAG_ASSERTION_PRINTABLE))).toBe(true);
        seen.length = 0;
        matcher(assertion, attr, undefined, MATCH_FLAG_WRITE_ASSERTION_CACHE);
        expect(seen.every((flags) => !(flags & MATCH_FLAG_ASSERTION_PRINTABLE))).toBe(true);
        seen.length = 0;
        assertion.tagNumber = ASN1UniversalType.printableString;
        assertion.value = printable("A").value;
        matcher(assertion, attr, undefined, MATCH_FLAG_READ_ASSERTION_CACHE);
        expect(seen.every((flags) => !(flags & MATCH_FLAG_ASSERTION_PRINTABLE))).toBe(true);
    });

    it("recognizes printable ASCII syntax tags without validating unrelated strings", () => {
        const seen: number[] = [];
        const matcher = createEqualityMatcher(
            readDirectoryString,
            (_assertion, _value, _get, flags = 0) => {
                seen.push(flags);
                return true;
            },
        );
        for (const assertion of [
            _encodePrintableString("A", DER),
            _encodeVisibleString("A@", DER),
            _encodeObjectDescriptor("A@", DER),
            _encodeUTF8String("A", DER),
        ]) matcher(assertion, atav(printable("A")));
        expect(seen.map((flags) => Boolean(flags & MATCH_FLAG_ASSERTION_PRINTABLE)))
            .toEqual([true, true, true, false]);
    });

    it("retains an explicitly supplied assertion hint in the cache", () => {
        const seen: number[] = [];
        const matcher = createEqualityMatcher(
            readDirectoryString,
            (_assertion, _value, _get, flags = 0) => {
                seen.push(flags);
                return true;
            },
        );
        const assertion = _encodeUTF8String("Alice", DER);
        matcher(assertion, atav(printable("A")), undefined,
            MATCH_FLAG_ASSERTION_PRINTABLE | MATCH_FLAG_WRITE_ASSERTION_CACHE);
        matcher(assertion, atav(printable("A")), undefined, MATCH_FLAG_READ_ASSERTION_CACHE);
        expect(seen.every((flags) => Boolean(flags & MATCH_FLAG_ASSERTION_PRINTABLE))).toBe(true);
    });

    it("marks an extracted printable first component when delegating", () => {
        const compare = vi.spyOn(caseIgnore, "caseIgnoreMatchTyped");
        try {
            const sequence = _encodeSequence([printable(" Alice ")], DER);
            expect(directoryStringFirstComponentMatchTyped("alice", sequence, undefined, MATCH_FLAG_ASSERTION_PRINTABLE))
                .toBe(true);
            expect(compare.mock.calls[0][3]! & MATCH_FLAG_VALUE_PRINTABLE).not.toBe(0);
            compare.mockClear();
            const unicode = _encodeSequence([_encodeUTF8String("É", DER)], DER);
            directoryStringFirstComponentMatchTyped("é", unicode, undefined,
                MATCH_FLAG_ASSERTION_PRINTABLE | MATCH_FLAG_VALUE_PRINTABLE);
            expect(compare.mock.calls[0][3]! & MATCH_FLAG_VALUE_PRINTABLE).toBe(0);
        } finally {
            compare.mockRestore();
        }
    });

    it("does not reuse printable hints after IDNA conversion", () => {
        const compare = vi.spyOn(caseIgnore, "caseIgnoreMatchTyped");
        try {
            const flags = MATCH_FLAG_VALUE_PRINTABLE;
            expect(dnsNameMatchTyped("bücher.example", "xn--bcher-kva.example", undefined, flags))
                .toBe(true);
            expect(compare.mock.calls.length).toBeGreaterThan(0);
            for (const call of compare.mock.calls) {
                expect(call[3]! & flags).toBe(0);
            }
        } finally {
            compare.mockRestore();
        }
    });
});
