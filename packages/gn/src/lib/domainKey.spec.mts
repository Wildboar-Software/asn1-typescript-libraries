import { describe, expect, it } from "vitest";
import { domainKey } from "./domainKey.mjs";

describe("domainKey", () => {
    it.each([
        ["BÜCHER.Example.", "xn--bcher-kva.example"],
        ["ＢÜＣＨＥＲ。Example", "xn--bcher-kva.example"],
        ["faß.de", "xn--fa-hia.de"],
        ["127.1", "127.1"],
        ["0x7f.1", "0x7f.1"],
    ])("normalizes %s without URL reinterpretation", (value, expected) => {
        expect(domainKey(value)).toBe(expected);
    });

    it.each([
        "", ".", "exa%6dple.com", "example.com:443", "example.com/path",
        "example.com?query", "example.com#fragment", "example.com\\path",
        "exa\tmple.com", "example％2ecom", "example．com：443",
        "example\u00ad.com", "example\ufeff.com", "a\u200cb.example",
    ])("rejects unsafe or unconvertible input %j", (value) => {
        expect(domainKey(value)).toBeUndefined();
    });
});
