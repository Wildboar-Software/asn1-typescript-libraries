import type { Filter } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/Filter.ta.mjs";
import { AttributeValueAssertion } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/AttributeValueAssertion.ta.mjs";
import { MatchingRuleAssertion } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/MatchingRuleAssertion.ta.mjs";
import { PartialAttribute } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/PartialAttribute.ta.mjs";
import { SubstringFilter } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/SubstringFilter.ta.mjs";
import parseFilter from "../lib/filterFromString.mjs";
import stringifyFilter from "../lib/filterToString.mjs";
import { octetsToJSON, rfc4515Value } from "../lib/textual.mjs";

function parse(input: string): Filter {
    const result = parseFilter({ input, index: 0, filter: { and: [] } });
    expect(result.index).toBe(input.length);
    return result.filter;
}

describe("leading UTF-8 BOM values", () => {
    it.each([
        { text: "\uFEFF", filterValue: "\uFEFF" },
        { text: "\uFEFFA", filterValue: "\uFEFFA" },
        { text: "\uFEFFé😀", filterValue: "\uFEFFé😀" },
        { text: "\uFEFF\uFEFFA", filterValue: "\uFEFF\uFEFFA" },
        { text: "\uFEFF*(x)\\\0", filterValue: "\uFEFF" + String.raw`\2a\28x\29\5c\00` },
    ])("preserves BOM bytes in filter text and JSON", ({ text, filterValue }) => {
        const bytes = Buffer.from(text, "utf-8");
        expect(rfc4515Value(bytes)).toBe(filterValue);
        const json = octetsToJSON(bytes);
        expect(json).toEqual({ hex: bytes.toString("hex"), utf8: text });
        expect(Buffer.from(json.utf8!, "utf-8")).toEqual(bytes);
        expect(JSON.parse(JSON.stringify(json))).toEqual(json);
    });

    it("preserves a BOM at the start of a Uint8Array view", () => {
        const backing = Buffer.concat([Buffer.from("x"), Buffer.from("\uFEFFA"), Buffer.from("y")]);
        const view = backing.subarray(1, backing.length - 1);
        expect(rfc4515Value(view)).toBe("\uFEFFA");
        expect(octetsToJSON(view)).toEqual({ hex: "efbbbf41", utf8: "\uFEFFA" });
    });

    it("keeps BOM-prefixed invalid UTF-8 binary", () => {
        const bytes = Buffer.from([0xef, 0xbb, 0xbf, 0xff]);
        expect(rfc4515Value(bytes)).toBe(String.raw`\ef\bb\bf\ff`);
        expect(octetsToJSON(bytes)).toEqual({ hex: "efbbbfff" });
        const filter: Filter = {
            equalityMatch: new AttributeValueAssertion(Buffer.from("cn"), bytes),
        };
        expect(parse(stringifyFilter(filter))).toEqual(filter);
    });

    it("preserves a BOM in assertion and attribute JSON", () => {
        const value = Buffer.from("\uFEFFA");
        const json = { hex: "efbbbf41", utf8: "\uFEFFA" };
        expect(new AttributeValueAssertion(Buffer.from("cn"), value).toJSON())
            .toEqual({ attributeDesc: "cn", assertionValue: json });
        expect(new PartialAttribute(Buffer.from("cn"), [value]).toJSON())
            .toEqual({ type: "cn", vals: [json] });
    });

    it.each(["\uFEFF", "\uFEFFA*(é)\\\0"])(
        "round-trips BOM-prefixed values across assertion filter types",
        (text) => {
            const value = Buffer.from(text, "utf-8");
            const attribute = Buffer.from("cn");
            const assertion = new AttributeValueAssertion(attribute, value);
            const filters: Filter[] = [
                { equalityMatch: assertion },
                { greaterOrEqual: assertion },
                { lessOrEqual: assertion },
                { approxMatch: assertion },
                { extensibleMatch: new MatchingRuleAssertion(Buffer.from("2.5.13.2"), attribute, value, true) },
                { extensibleMatch: new MatchingRuleAssertion(Buffer.from("2.5.13.2"), undefined, value, false) },
            ];
            for (const filter of filters) {
                expect(parse(stringifyFilter(filter))).toEqual(filter);
            }
        },
    );

    it("round-trips BOMs in initial, any, and final substring components", () => {
        const filter: Filter = {
            substrings: new SubstringFilter(Buffer.from("cn"), [
                { initial: Buffer.from("\uFEFF") },
                { any_: Buffer.from("\uFEFF*") },
                { final: Buffer.from("\uFEFFé") },
            ]),
        };
        expect(stringifyFilter(filter)).toBe("(cn=\uFEFF*\uFEFF\\2a*\uFEFFé)");
        expect(parse(stringifyFilter(filter))).toEqual(filter);
    });
});
