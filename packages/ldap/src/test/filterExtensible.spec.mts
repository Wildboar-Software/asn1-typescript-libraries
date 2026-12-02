import { BERElement } from "@wildboar/asn1";
import { _decode_Filter, _encode_Filter } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/Filter.ta.mjs";
import parseFilter from "../lib/filterFromString.mjs";
import stringifyFilter from "../lib/filterToString.mjs";

function parse(input: string) {
    const result = parseFilter({ input, index: 0, filter: { and: [] } });
    expect(result.index).toBe(input.length);
    if (!("extensibleMatch" in result.filter)) throw new Error("Expected extensible filter");
    return result.filter;
}

describe("extensible filter parsing", () => {
    it.each([
        { input: "(cn:caseExactMatch:=Fred Flintstone)", attr: "cn", rule: "caseExactMatch", dn: false, value: "Fred Flintstone" },
        { input: "(cn:=Betty Rubble)", attr: "cn", rule: undefined, dn: false, value: "Betty Rubble" },
        { input: "(sn:dn:2.4.6.8.10:=Barney Rubble)", attr: "sn", rule: "2.4.6.8.10", dn: true, value: "Barney Rubble" },
        { input: "(o:dn:=Ace Industry)", attr: "o", rule: undefined, dn: true, value: "Ace Industry" },
        { input: "(:1.2.3:=Wilma Flintstone)", attr: undefined, rule: "1.2.3", dn: false, value: "Wilma Flintstone" },
        { input: "(:DN:2.4.6.8.10:=Dino)", attr: undefined, rule: "2.4.6.8.10", dn: true, value: "Dino" },
        { input: "(cn:DN:2.5.13.2:=A)", attr: "cn", rule: "2.5.13.2", dn: true, value: "A" },
        { input: "(cn;lang-en:dN:=A)", attr: "cn;lang-en", rule: undefined, dn: true, value: "A" },
        { input: "(:caseExactMatch:=A)", attr: undefined, rule: "caseExactMatch", dn: false, value: "A" },
        { input: "(:dN:caseExactMatch:=A)", attr: undefined, rule: "caseExactMatch", dn: true, value: "A" },
        { input: "(:DN:=A)", attr: undefined, rule: "DN", dn: false, value: "A" },
        { input: "(:DN:dn:=A)", attr: undefined, rule: "dn", dn: true, value: "A" },
        { input: "(cn:dn:dn:=A)", attr: "cn", rule: "dn", dn: true, value: "A" },
    ])("parses $input", ({ input, attr, rule, dn, value }) => {
        const assertion = parse(input).extensibleMatch;
        expect(assertion.type_).toEqual(attr === undefined ? undefined : Buffer.from(attr));
        expect(assertion.matchingRule).toEqual(rule === undefined ? undefined : Buffer.from(rule));
        expect(assertion.dnAttributes).toBe(dn);
        expect(assertion.matchValue).toEqual(Buffer.from(value));
    });

    it("preserves arbitrary escaped assertion octets", () => {
        const assertion = parse(String.raw`(:DN:2.5.13.2:=\00\ff\2a)`).extensibleMatch;
        expect(assertion.type_).toBeUndefined();
        expect(assertion.matchingRule).toEqual(Buffer.from("2.5.13.2"));
        expect(assertion.dnAttributes).toBe(true);
        expect(assertion.matchValue).toEqual(Buffer.from([0x00, 0xff, 0x2a]));
    });

    it.each([
        "(:1.2.3:=Wilma Flintstone)",
        "(:DN:2.4.6.8.10:=Dino)",
        "(cn:DN:2.5.13.2:=A)",
        "(:DN:=A)",
    ])("preserves fields through stringify/parse and BER round trips: %s", (input) => {
        const original = parse(input);
        const reparsed = parse(stringifyFilter(original));
        expect(reparsed.extensibleMatch).toEqual(original.extensibleMatch);
        const decoded = _decode_Filter(_encode_Filter(original, () => new BERElement()));
        expect("extensibleMatch" in decoded).toBe(true);
        if (!("extensibleMatch" in decoded)) throw new Error("Expected extensible filter");
        expect(decoded.extensibleMatch.matchingRule && Buffer.from(decoded.extensibleMatch.matchingRule))
            .toEqual(original.extensibleMatch.matchingRule);
        expect(decoded.extensibleMatch.type_ && Buffer.from(decoded.extensibleMatch.type_))
            .toEqual(original.extensibleMatch.type_);
        expect(decoded.extensibleMatch.dnAttributes ?? false).toBe(original.extensibleMatch.dnAttributes);
        expect(Buffer.from(decoded.extensibleMatch.matchValue)).toEqual(original.extensibleMatch.matchValue);
    });

    it.each([
        "(:=A)",
        "(::=A)",
        "(:dn::=A)",
        "(:dn:rule:extra:=A)",
        "(cn::=A)",
        "(cn:rule:dn:=A)",
        "(cn:dn:rule:extra:=A)",
        "(cn:rule=A)",
    ])("rejects an incomplete or misplaced extensible component: %s", (input) => {
        expect(() => parseFilter({ input, index: 0, filter: { and: [] } })).toThrow();
    });
});
