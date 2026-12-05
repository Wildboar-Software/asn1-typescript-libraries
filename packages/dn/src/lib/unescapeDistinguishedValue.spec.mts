import { describe, expect, it } from "vitest";
import escapeDistinguishedValue from "./escapeDistinguishedValue.mjs";
import unescapeDistinguishedValue from "./unescapeDistinguishedValue.mjs";

const samples = [
    "",
    "plain",
    "foo#bar",
    "a b",
    "#foo",
    " foo",
    "# ",
    "  ",
    "a ",
    "a b,",
    " #",
    "a\"+,;<=>\\\0 ",
    "\0",
    " ",
    "#",
    "a  ",
    "  foo",
    "Lučić",
    "a\0b",
    "\\",
    "=",
];

describe("unescapeDistinguishedValue()", () => {
    it("inverts escapeDistinguishedValue", () => {
        for (const value of samples) {
            expect(unescapeDistinguishedValue(escapeDistinguishedValue(value))).toBe(value);
        }
    });

    it("decodes hex pairs as UTF-8", () => {
        expect(unescapeDistinguishedValue("\\00")).toBe("\0");
        expect(unescapeDistinguishedValue("Before\\0dAfter")).toBe("Before\rAfter");
        expect(unescapeDistinguishedValue("Before\\0DAfter")).toBe("Before\rAfter");
        expect(unescapeDistinguishedValue("Lu\\C4\\8Di\\C4\\87")).toBe("Lučić");
    });

    it.each([
        ["\\EF\\BB\\BF", "\uFEFF"],
        ["\\EF\\BB\\BFa", "\uFEFFa"],
        ["x\\EF\\BB\\BFy", "x\uFEFFy"],
        ["x\\ef\\bb\\bfy\\EF\\BB\\BFz", "x\uFEFFy\uFEFFz"],
        ["\\EF\\BB\\BF\\EF\\BB\\BF", "\uFEFF\uFEFF"],
        ["\\41\\EF\\BB\\BF\\42", "A\uFEFFB"],
        ["x\\,\\EF\\BB\\BF\\+y", "x,\uFEFF+y"],
        ["\\EF\\BB\\BF\\00", "\uFEFF\0"],
        ["\\EF\\BB\\BF\\F0\\9F\\98\\80", "\uFEFF\u{1F600}"],
    ])("preserves U+FEFF in the escaped value %s", (escaped, expected) => {
        expect(unescapeDistinguishedValue(escaped)).toBe(expected);
    });

    it("treats literal and hex-escaped U+FEFF identically", () => {
        for (const [escaped, literal] of [
            ["\\EF\\BB\\BFa", "\uFEFFa"],
            ["x\\EF\\BB\\BFy", "x\uFEFFy"],
            ["x\\EF\\BB\\BFy\\EF\\BB\\BFz", "x\uFEFFy\uFEFFz"],
        ]) {
            expect(unescapeDistinguishedValue(escaped)).toBe(unescapeDistinguishedValue(literal));
        }
    });

    it("throws a syntax error with a lowercase message", () => {
        expect(() => unescapeDistinguishedValue("\\")).toThrow(new SyntaxError("malformed escape"));
        expect(() => unescapeDistinguishedValue("\\q")).toThrow(new SyntaxError("malformed escape"));
        expect(() => unescapeDistinguishedValue("\\0")).toThrow(new SyntaxError("malformed escape"));
        expect(() => unescapeDistinguishedValue("\\FF")).toThrow(new SyntaxError("malformed escape"));
        expect(() => unescapeDistinguishedValue("\\C4")).toThrow(new SyntaxError("malformed escape"));
        expect(() => unescapeDistinguishedValue("\\EF\\BB")).toThrow(new SyntaxError("malformed escape"));
        expect(() => unescapeDistinguishedValue("\\EF\\BB\\BF\\FF")).toThrow(new SyntaxError("malformed escape"));
    });
});
