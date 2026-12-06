import { BERElement } from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import stringifyFilter from "../lib/filterToString.mjs";
import { _encode_Filter, type Filter } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/Filter.ta.mjs";

function nested(count: number): Filter {
    let result: Filter = { present: Buffer.from("cn") };
    for (let i = 0; i < count; i++) result = { not: result };
    return result;
}

describe("filter serialization depth and cycles", () => {
    it("accepts 20 nodes and rejects deeper filters before encoding", () => {
        const valid = nested(19);
        expect(stringifyFilter(valid)).toContain("(cn=*)");
        expect(_encode_Filter(valid, $.BER)).toBeInstanceOf(BERElement);
        const tooDeep = nested(20);
        expect(() => stringifyFilter(tooDeep)).toThrow("Filter nesting too deep");
        expect(() => _encode_Filter(tooDeep, $.BER)).toThrow("Filter nesting too deep");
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
