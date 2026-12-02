import parseFilter from "../lib/filterFromString.mjs";

function parse(input: string, index = 0) {
    return parseFilter({ input, index, filter: { and: [] } });
}

describe("filter string structure", () => {
    it.each([
        "Xcn=x)",
        "cn=x)",
        "",
        "(cn=x",
        "(&(cn=x)",
        "(|(cn=x)",
        "(!(cn=x)",
        "(&(cn=x] )",
        "(&(cn=x)junk)",
        "(&(cn=x)(sn=y)",
        "(!(cn=x)(sn=y))",
        "(!)",
        "(!cn=x)",
        "(&)",
        "(|)",
        "(cn)(sn=x)",
        "(cn=x(y))",
        "(&(cn=x(y))(sn=z))",
    ])("rejects invalid or missing delimiters: %s", (input) => {
        expect(() => parse(input)).toThrow();
    });

    it.each([
        "(=x)",
        "(*=x)",
        "(cn_=x)",
        "(cn\n=x)",
        "(cn\r=x)",
        "(cn\u2028=x)",
        "(cn;=x)",
        "(cn;lang_en=x)",
        "(123=x)",
        "(01.2=x)",
        "(1.2.03=x)",
        "(cn><=x)",
        "(cn:rule=x)",
        "(cn::=x)",
        "(:=x)",
        "(cn:dn:rule:extra:=x)",
        "(cn:rule:dn:=x)",
        "(cn:bad_rule:=x)",
        "(cn:rule:\n=x)",
        "(cn>=*)",
        "(cn<=x*y)",
        "(cn~=x*y)",
        "(cn:=x*y)",
        "(cn=x\0y)",
    ])("rejects invalid attribute, operator, or assertion syntax: %s", (input) => {
        expect(() => parse(input)).toThrow();
    });

    it("parses nested filters with exactly one NOT child", () => {
        const input = "(&(!(cn=x))(|(sn=y)(cn=*z*)))";
        const result = parse(input);
        expect(result.index).toBe(input.length);
        expect("and" in result.filter && result.filter.and.length).toBe(2);
    });

    it.each([
        "(cn=)",
        "(cn;lang-en;binary=x)",
        "(2.5.4.3=x)",
        "(cn>=x)",
        "(cn<=x)",
        "(cn~=x)",
        "(cn=*)",
        "(cn=a*b)",
        "(cn:=x)",
        "(cn:dn:2.5.13.2:=x)",
        "(:1.2.3:=x)",
        "(:DN:2.5.13.2:=x)",
        String.raw`(cn=\28x\29)`,
    ])("accepts a valid filter: %s", (input) => {
        expect(parse(input).index).toBe(input.length);
    });

    it.each([
        ["=", "equalityMatch"],
        [">=", "greaterOrEqual"],
        ["<=", "lessOrEqual"],
        ["~=", "approxMatch"],
    ])("preserves the attribute and value for operator %s", (operator, kind) => {
        const result = parse(`(cn;lang-en${operator}value)`);
        expect(result.filter).toMatchObject({
            [kind]: {
                attributeDesc: Buffer.from("cn;lang-en"),
                assertionValue: Buffer.from("value"),
            },
        });
    });

    it("returns the next index without consuming trailing input", () => {
        const input = "prefix(&(cn=x)(sn=y))suffix";
        const result = parse(input, 6);
        expect(input.slice(result.index)).toBe("suffix");
        expect("and" in result.filter).toBe(true);
    });

    it("rejects an invalid starting index", () => {
        expect(() => parse("(cn=x)", -1)).toThrow();
        expect(() => parse("(cn=x)", 1)).toThrow();
        expect(() => parse("(cn=x)", 6)).toThrow();
    });

    it("rejects a long malformed extensible attribute", () => {
        expect(() => parse(`(cn${":".repeat(65536)}=x)`)).toThrow();
    });
});
