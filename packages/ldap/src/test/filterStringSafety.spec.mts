import { ASN1Construction, ASN1TagClass, BERElement } from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import parseFilter from "../lib/filterFromString.mjs";
import stringifyFilter from "../lib/filterToString.mjs";
import { _decode_Filter, _encode_Filter, type Filter } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/Filter.ta.mjs";
import { SubstringFilter } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/SubstringFilter.ta.mjs";

describe("lossless filter stringification", () => {
    it("rejects unknown BER filter alternatives instead of dropping them", () => {
        const extension = new BERElement(ASN1TagClass.context, ASN1Construction.primitive, 10);
        extension.value = Buffer.from("x");
        const unknown = _decode_Filter(extension);
        expect(_encode_Filter(unknown, $.BER)).toBe(extension);
        const known: Filter = { present: Buffer.from("cn") };
        for (const filter of [
            unknown,
            { and: [known, unknown] },
            { and: [unknown, known] },
            { or: [known, unknown] },
            { not: unknown },
        ]) {
            expect(() => stringifyFilter(filter)).toThrow("unrecognized LDAP filter choice");
        }
    });

    it.each<{ components: SubstringFilter["substrings"] }>([
        { components: [{ initial: Buffer.alloc(0) }] },
        { components: [{ final: Buffer.alloc(0) }] },
        { components: [{ initial: Buffer.alloc(0) }, { any_: Buffer.from("x") }] },
        { components: [{ any_: Buffer.from("x") }, { final: Buffer.alloc(0) }] },
        { components: [{ initial: Buffer.alloc(0) }, { final: Buffer.alloc(0) }] },
    ])("rejects unrepresentable empty endpoint components", ({ components }) => {
        const substrings = new SubstringFilter(Buffer.from("cn"), components);
        const encoded = _encode_Filter({ substrings }, $.BER);
        const decoded = _decode_Filter(encoded);
        expect("substrings" in decoded && decoded.substrings.substrings).toHaveLength(components.length);
        expect(() => substrings.toString()).toThrow("cannot be represented unambiguously");
        expect(() => stringifyFilter({ substrings })).toThrow("cannot be represented unambiguously");
    });

    it("preserves an empty any component rather than producing a presence filter", () => {
        const filter: Filter = { substrings: new SubstringFilter(Buffer.from("cn"), [{ any_: Buffer.alloc(0) }]) };
        const text = stringifyFilter(filter);
        expect(text).toBe("(cn=**)");
        const parsed = parseFilter({ input: text, index: 0, filter: { and: [] } }).filter;
        expect("substrings" in parsed).toBe(true);
        if ("substrings" in parsed) expect(parsed.substrings.substrings).toEqual([{ any_: Buffer.alloc(0) }]);
    });

    it("does not discard unknown, duplicate, or absent substring components", () => {
        const unknown = new BERElement(ASN1TagClass.context, ASN1Construction.primitive, 10);
        const cases: SubstringFilter["substrings"][] = [
            [],
            [unknown],
            [{ any_: Buffer.from("a") }, unknown],
            [{ initial: Buffer.from("a") }, { initial: Buffer.from("b") }],
            [{ final: Buffer.from("a") }, { final: Buffer.from("b") }],
        ];
        for (const components of cases) {
            expect(() => new SubstringFilter(Buffer.from("cn"), components).toString()).toThrow();
        }
    });
});
