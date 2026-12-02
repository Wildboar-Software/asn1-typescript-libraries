import type { Filter } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/Filter.ta.mjs";
import parseFilter from "../lib/filterFromString.mjs";
import stringifyFilter from "../lib/filterToString.mjs";

function parse(input: string): Filter {
    const result = parseFilter({ input, index: 0, filter: { and: [] } });
    expect(result.index).toBe(input.length);
    return result.filter;
}

function assertionValue(filter: Filter): Uint8Array {
    if ("equalityMatch" in filter) return filter.equalityMatch.assertionValue;
    if ("greaterOrEqual" in filter) return filter.greaterOrEqual.assertionValue;
    if ("lessOrEqual" in filter) return filter.lessOrEqual.assertionValue;
    if ("approxMatch" in filter) return filter.approxMatch.assertionValue;
    if ("extensibleMatch" in filter) return filter.extensibleMatch.matchValue;
    throw new Error("Expected an assertion filter");
}

describe("RFC 4515 assertion escapes", () => {
    it.each(["", "plain ASCII", "café 😀", "\ud800", "texté😀".repeat(8192)])(
        "encodes an assertion without escapes as UTF-8",
        (value) => {
            expect(assertionValue(parse(`(cn=${value})`))).toEqual(Buffer.from(value, "utf-8"));
        },
    );

    it.each(["=", ">=", "<=", "~=", ":="])(
        "decodes escaped octets and unescaped UTF-8 in a %s assertion",
        (operator) => {
            const input = "(cn" + operator + String.raw`A\2a\28\29\5C\00\ff\c4\8d\41é😀` + ")";
            const expected = Buffer.concat([
                Buffer.from("A*()\\\0"),
                Buffer.from([0xff, 0xc4, 0x8d, 0x41]),
                Buffer.from("é😀"),
            ]);
            expect(assertionValue(parse(input))).toEqual(expected);
        },
    );

    it("decodes every escaped octet, with case-insensitive hex digits", () => {
        const escaped = Array.from({ length: 256 }, (_, n) => {
            const hex = n.toString(16).padStart(2, "0");
            return "\\" + (n % 2 ? hex.toUpperCase() : hex);
        }).join("");
        expect(assertionValue(parse(`(bin=${escaped})`))).toEqual(
            Buffer.from(Array.from({ length: 256 }, (_, n) => n)),
        );
    });

    it("handles many consecutive escapes", () => {
        const count = 16384;
        const value = assertionValue(parse(`(bin=${String.raw`\5c`.repeat(count)})`));
        expect(Buffer.from(value).equals(Buffer.alloc(count, 0x5c))).toBe(true);
    });

    it("rejects a long sequence of malformed backslashes", () => {
        expect(() => parse(`(bin=${"\\".repeat(65536)})`)).toThrow();
    });

    it("decodes the assertion value of a no-type extensible match", () => {
        const filter = parse(String.raw`(:1.2.3:=\00\ff\41)`);
        expect("extensibleMatch" in filter).toBe(true);
        expect(assertionValue(filter)).toEqual(Buffer.from([0x00, 0xff, 0x41]));
    });

    it("treats escaped stars as assertion data, not wildcard syntax", () => {
        const filter = parse(String.raw`(cn=\2a\2A)`);
        expect("equalityMatch" in filter).toBe(true);
        expect(assertionValue(filter)).toEqual(Buffer.from("**"));
    });

    it("decodes once, without interpreting a decoded backslash as another escape", () => {
        expect(assertionValue(parse(String.raw`(cn=\5c2a)`))).toEqual(Buffer.from(String.raw`\2a`));
        expect(assertionValue(parse(String.raw`(cn=\001)`))).toEqual(Buffer.from([0, 0x31]));
    });

    it("preserves UTF-8 text and binary escapes on either side of an escape", () => {
        const input = "(cn=é😀" + String.raw`\ff` + "č\ud800" + String.raw`\00` + ")";
        expect(assertionValue(parse(input))).toEqual(Buffer.concat([
            Buffer.from("é😀"),
            Buffer.from([0xff]),
            Buffer.from("č\ud800"),
            Buffer.from([0x00]),
        ]));
    });

    it("decodes initial, any, and final substring components after splitting on literal stars", () => {
        const filter = parse(String.raw`(cn=begin\2a*mid\28é\29*end\5c)`);
        if (!("substrings" in filter)) throw new Error("Expected substring filter");
        const parts = filter.substrings.substrings;
        expect(parts.find((part) => "initial" in part)).toEqual({ initial: Buffer.from("begin*") });
        expect(parts.find((part) => "any_" in part)).toEqual({ any_: Buffer.from("mid(é)") });
        expect(parts.find((part) => "final" in part)).toEqual({ final: Buffer.from("end\\") });
    });

    it("preserves an escaped star in a wildcard substring", () => {
        const filter = parse(String.raw`(cn=*\2A*)`);
        if (!("substrings" in filter)) throw new Error("Expected substring filter");
        expect(filter.substrings.substrings).toContainEqual({ any_: Buffer.from("*") });
        expect("present" in parse("(cn=*)")).toBe(true);
    });

    it("preserves arbitrary escaped octets in substring components", () => {
        const filter = parse(String.raw`(cn=\ff\00*é\80*\c4\8d)`);
        if (!("substrings" in filter)) throw new Error("Expected substring filter");
        expect(filter.substrings.substrings).toContainEqual({ initial: Buffer.from([0xff, 0x00]) });
        expect(filter.substrings.substrings).toContainEqual({ any_: Buffer.from([0xc3, 0xa9, 0x80]) });
        expect(filter.substrings.substrings).toContainEqual({ final: Buffer.from([0xc4, 0x8d]) });
    });

    it("decodes escaped values inside nested filters", () => {
        const filter = parse(String.raw`(&(cn=\28x\29)(sn=Lu\c4\8di\c4\87))`);
        if (!("and" in filter)) throw new Error("Expected AND filter");
        expect(assertionValue(filter.and[0])).toEqual(Buffer.from("(x)"));
        expect(assertionValue(filter.and[1])).toEqual(Buffer.from("Lučić"));
    });

    it("round-trips valid UTF-8 assertion values serialized with escapes", () => {
        const original = parse(String.raw`(cn=é\2a\28x\29\5c\00)`);
        const reparsed = parse(stringifyFilter(original));
        expect(assertionValue(reparsed)).toEqual(assertionValue(original));
    });

    it.each(["=", ">=", "<=", "~=", ":="])(
        "rejects malformed escapes in a %s assertion",
        (operator) => {
            for (const invalid of ["\\", String.raw`\0`, String.raw`\0g`, String.raw`\g0`, String.raw`\\`]) {
                expect(() => parse(`(cn${operator}${invalid})`)).toThrow();
            }
        },
    );

    it("rejects malformed escapes in every substring position", () => {
        for (const value of [String.raw`\2*tail`, String.raw`head*\x0*tail`, String.raw`head*\0`]) {
            expect(() => parse(`(cn=${value})`)).toThrow();
        }
    });
});
