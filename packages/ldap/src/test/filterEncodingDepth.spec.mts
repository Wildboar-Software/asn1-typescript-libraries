import { BERElement } from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import stringifyFilter from "../lib/filterToString.mjs";
import parseFilter from "../lib/filterFromString.mjs";
import { _decode_Filter, _encode_Filter, type Filter } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/Filter.ta.mjs";

function nested(count: number): Filter {
    let result: Filter = { present: Buffer.from("cn") };
    for (let i = 0; i < count; i++) result = { not: result };
    return result;
}

describe("filter serialization depth and cycles", () => {
    it("round-trips the parser's maximum nesting depth through text and BER", () => {
        const text = "(!".repeat(20) + "(cn=*)" + ")".repeat(20);
        const parsed = parseFilter({ input: text, index: 0, filter: { and: [] } });
        expect(parsed.index).toBe(text.length);
        expect(stringifyFilter(parsed.filter)).toBe(text);
        const encoded = _encode_Filter(parsed.filter, $.BER);
        expect(encoded).toBeInstanceOf(BERElement);
        expect(stringifyFilter(_decode_Filter(encoded))).toBe(text);
    });

    it("rejects filters beyond the default nesting limit", () => {
        const tooDeep = nested(21);
        expect(() => stringifyFilter(tooDeep)).toThrow("Filter nesting too deep");
        expect(() => _encode_Filter(tooDeep, $.BER)).toThrow("Filter nesting too deep");
        const text = "(!".repeat(21) + "(cn=*)" + ")".repeat(21);
        expect(() => parseFilter({ input: text, index: 0, filter: { and: [] } }))
            .toThrow("Filter string nesting too deep");
    });

    it("retains the caller-supplied parser TTL semantics", () => {
        const input = "(cn=*)";
        expect(parseFilter({ input, index: 0, filter: { and: [] } }, 0).index).toBe(input.length);
        expect(() => parseFilter({ input: `(!${input})`, index: 0, filter: { and: [] } }, 0)).toThrow();
    });

    it("rejects cycles and subsequently accepts unrelated filters", () => {
        const cycle: { not: Filter } = { not: { present: Buffer.from("cn") } };
        cycle.not = cycle;
        expect(() => stringifyFilter(cycle)).toThrow("Cyclic LDAP filter");
        expect(() => _encode_Filter(cycle, $.BER)).toThrow("Cyclic LDAP filter");
        const parent: { and: Filter[] } = { and: [] };
        parent.and.push(parent);
        expect(() => stringifyFilter(parent)).toThrow("Cyclic LDAP filter");
        expect(() => _encode_Filter(parent, $.BER)).toThrow("Cyclic LDAP filter");
        expect(stringifyFilter(nested(1))).toBe("(!(cn=*))");
    });

    it("permits shared but acyclic subfilters", () => {
        const leaf: Filter = { present: Buffer.from("cn") };
        const filter: Filter = { and: [leaf, leaf] };
        expect(stringifyFilter(filter)).toBe("(&(cn=*)(cn=*))");
        expect(_encode_Filter(filter, $.BER)).toBeInstanceOf(BERElement);
    });
});
