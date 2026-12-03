import type { Filter } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/Filter.ta.mjs";
import { AttributeValueAssertion } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/AttributeValueAssertion.ta.mjs";
import { MatchingRuleAssertion } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/MatchingRuleAssertion.ta.mjs";
import { SubstringFilter } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/SubstringFilter.ta.mjs";
import parseFilter from "../lib/filterFromString.mjs";
import stringifyFilter from "../lib/filterToString.mjs";
import { rfc4515Value } from "../lib/textual.mjs";

function parse(input: string): Filter {
    const result = parseFilter({ input, index: 0, filter: { and: [] } });
    expect(result.index).toBe(input.length);
    return result.filter;
}

describe("binary RFC 4515 serialization", () => {
    it.each([
        { bytes: [0xff, 0x00, 0xfe], expected: String.raw`\ff\00\fe` },
        { bytes: [0x61, 0xff, 0xc3, 0xa9, 0x2a], expected: String.raw`\61\ff\c3\a9\2a` },
        { bytes: [0xc0, 0xaf], expected: String.raw`\c0\af` },
        { bytes: [0xe2, 0x82], expected: String.raw`\e2\82` },
        { bytes: [0xed, 0xa0, 0x80], expected: String.raw`\ed\a0\80` },
        { bytes: [0xef, 0xbb, 0xbf, 0xff], expected: String.raw`\ef\bb\bf\ff` },
    ])("hex-escapes every octet of invalid UTF-8", ({ bytes, expected }) => {
        expect(rfc4515Value(Uint8Array.from(bytes))).toBe(expected);
    });

    it("uses only the bytes in a Uint8Array view", () => {
        const backing = Uint8Array.from([0x41, 0xff, 0x00, 0xfe, 0x42]);
        expect(rfc4515Value(backing.subarray(1, 4))).toBe(String.raw`\ff\00\fe`);
    });

    it("retains ordinary UTF-8 and escapes filter metacharacters", () => {
        expect(rfc4515Value(Buffer.from("é😀*(x)\\\0")))
            .toBe(String.raw`é😀\2a\28x\29\5c\00`);
        expect(rfc4515Value(new Uint8Array())).toBe("");
    });

    const attribute = Buffer.from("jpegPhoto");
    const binary = Buffer.from([0xff, 0x00, 0xfe, 0x2a, 0x28, 0x5c]);
    const value = String.raw`\ff\00\fe\2a\28\5c`;
    const assertion = new AttributeValueAssertion(attribute, binary);

    it.each<{ filter: Filter; expected: string }>([
        { filter: { equalityMatch: assertion }, expected: `(jpegPhoto=${value})` },
        { filter: { greaterOrEqual: assertion }, expected: `(jpegPhoto>=${value})` },
        { filter: { lessOrEqual: assertion }, expected: `(jpegPhoto<=${value})` },
        { filter: { approxMatch: assertion }, expected: `(jpegPhoto~=${value})` },
        {
            filter: { extensibleMatch: new MatchingRuleAssertion(Buffer.from("2.5.13.2"), attribute, binary, true) },
            expected: `(jpegPhoto:dn:2.5.13.2:=${value})`,
        },
        {
            filter: { extensibleMatch: new MatchingRuleAssertion(Buffer.from("2.5.13.2"), undefined, binary, false) },
            expected: `(:2.5.13.2:=${value})`,
        },
    ])("round-trips a binary $expected assertion", ({ filter, expected }) => {
        const text = stringifyFilter(filter);
        expect(text).toBe(expected);
        expect(parse(text)).toEqual(filter);
    });

    it("round-trips binary initial, any, and final substring components", () => {
        const filter: Filter = {
            substrings: new SubstringFilter(attribute, [
                { initial: Buffer.from([0xff]) },
                { any_: Buffer.from([0x80, 0x2a]) },
                { final: Buffer.from([0x00, 0xfe]) },
            ]),
        };
        const text = stringifyFilter(filter);
        expect(text).toBe(String.raw`(jpegPhoto=\ff*\80\2a*\00\fe)`);
        expect(parse(text)).toEqual(filter);
    });

    it("round-trips an assertion containing every possible octet", () => {
        const bytes = Buffer.from(Array.from({ length: 256 }, (_, i) => i));
        const filter: Filter = { equalityMatch: new AttributeValueAssertion(attribute, bytes) };
        const escaped = Array.from(bytes, (byte) => "\\" + byte.toString(16).padStart(2, "0")).join("");
        const text = stringifyFilter(filter);
        expect(text).toBe(`(jpegPhoto=${escaped})`);
        expect(parse(text)).toEqual(filter);
    });
});
