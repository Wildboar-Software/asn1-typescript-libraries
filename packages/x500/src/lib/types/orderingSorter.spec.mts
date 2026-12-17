import { ObjectIdentifier, type ASN1Element, type OBJECT_IDENTIFIER } from "@wildboar/asn1";
import {
    DER,
    _encodeInteger,
    _encodePrintableString,
    _encodeUTF8String,
} from "@wildboar/asn1/functional";
import {
    createOrderingMatcher,
    MATCH_FLAG_CONSTANT_TIME,
    MATCH_FLAG_ORDERING_GREATER,
    MATCH_FLAG_ORDERING_OR_EQUAL,
    MATCH_FLAG_USED_FOR_NAME,
    type Matcher,
} from "./matching.mjs";
import { AttributeTypeAndValue } from "../modules/InformationFramework/AttributeTypeAndValue.ta.mjs";

describe("createOrderingMatcher sorter", () => {
    it("decodes and normalizes assertions before comparing", () => {
        const decoder = vi.fn((el: ASN1Element) => el.utf8String);
        const normalizer = vi.fn((s: string) => s.toLowerCase());
        const compare = vi.fn((assertion: string, value: string | ASN1Element) => (
            assertion.localeCompare((typeof value === "string" ? value : value.utf8String).toLowerCase())
        ));
        const sorter = createOrderingMatcher(decoder, compare, normalizer).sorter;
        const a = _encodeUTF8String("ALPHA", DER);
        const b = _encodeUTF8String("beta", DER);
        const getMatcher = vi.fn((): Matcher | undefined => undefined);

        expect(sorter(a, b, getMatcher)).toBeLessThan(0);
        expect(decoder).toHaveBeenCalledOnce();
        expect(normalizer).toHaveBeenCalledWith("ALPHA", a);
        expect(compare).toHaveBeenCalledWith("alpha", b, getMatcher, 0);
    });

    it("propagates indeterminate results and malformed-value errors", () => {
        const a = _encodeInteger(1, DER);
        expect(createOrderingMatcher(() => 1, () => undefined).sorter(a, a)).toBeUndefined();
        const error = new Error("invalid value");
        const sorter = createOrderingMatcher(() => 1, () => { throw error; }).sorter;
        expect(() => sorter(a, a)).toThrow(error);
    });

    it("keeps numeric ordering ascending regardless of predicate flags", () => {
        const decoder = vi.fn((el: ASN1Element, _flags: number) => Number(el.integer));
        const comparator = vi.fn((
            a: number,
            value: number | ASN1Element,
            _getMatcher?: (type: OBJECT_IDENTIFIER) => Matcher | undefined,
            _flags?: number,
        ) => a - Number(typeof value === "number" ? value : value.integer));
        const sorter = createOrderingMatcher(decoder, comparator).sorter;
        const flags = MATCH_FLAG_ORDERING_GREATER | MATCH_FLAG_ORDERING_OR_EQUAL | MATCH_FLAG_CONSTANT_TIME;
        expect(sorter(_encodeInteger(1, DER), _encodeInteger(2, DER), undefined, flags)).toBeLessThan(0);
        expect(decoder.mock.calls[0][1]).toBe(MATCH_FLAG_CONSTANT_TIME);
        expect(comparator.mock.calls[0][3]).toBe(MATCH_FLAG_CONSTANT_TIME);
    });

    it("marks heterogeneous rules and omits their sorter", () => {
        const matcher = createOrderingMatcher(
            (el) => Number(el.utf8String),
            (assertion, stored) => assertion - Number(typeof stored === "number" ? stored : stored.integer),
            undefined,
            true,
        );
        const assertion = _encodeUTF8String("2", DER);
        const stored = new AttributeTypeAndValue(ObjectIdentifier.fromString("1.2.3"), _encodeInteger(1, DER));
        expect(matcher.sorter).toBeUndefined();
        expect(matcher.assertionSyntaxDiffersFromValueSyntax).toBe(true);
        expect(matcher(assertion, stored)).toBe(true);
        expect(matcher(assertion, stored, undefined, MATCH_FLAG_USED_FOR_NAME)).toBeUndefined();
    });
});
