import { describe, expect, it } from "vitest";
import {
    findRFC1685LabelValueSeparator,
    findRFC2156LabelValueSeparator,
    escape_oraddress_attribute_value,
    make_string_safe,
    rfc1685LabelValuePairs,
    rfc2156LabelValuePairs,
    splitRFC1685AddressComponents,
    splitRFC2156AddressComponents,
} from "./utils.mjs";

describe("make_string_safe", () => {
    it.each([
        ["a;b;c", ";", "a;;b;;c"],
        ["/a//b/", "/", "//a////b//"],
        ["a b  c", " ", "a  b    c"],
        ["a$b$c", "$", "a$$b$$c"],
        ["unchanged", ";", "unchanged"],
        ["a😀b😀", "😀", "a😀😀b😀😀"],
    ])("escapes %j with delimiter %j", (input, delimiter, expected) => {
        expect(make_string_safe(input, delimiter.codePointAt(0)!)).toBe(expected);
        expect(escape_oraddress_attribute_value(input, delimiter.codePointAt(0)!)).toBe(expected);
    });
});

describe("findRFC1685LabelValueSeparator", () => {
    it("should return the index of the first equals sign", () => {
        expect(findRFC1685LabelValueSeparator("name=value")).toBe(4);
    });

    it("should skip a doubled equals sign in a DDA type", () => {
        const component = "DDA:deadb==f=value";
        expect(findRFC1685LabelValueSeparator(component)).toBe(component.indexOf("=value"));
    });

    it("should skip doubled equals signs in a bare DDA type when requested", () => {
        expect(findRFC1685LabelValueSeparator("b==fb==f=b==f", true)).toBe(8);
    });

    it("should use the first equals sign in an ordinary label", () => {
        expect(findRFC1685LabelValueSeparator("O==Foo")).toBe(1);
        expect(findRFC1685LabelValueSeparator("deadb==f=value")).toBe(5);
        expect(findRFC1685LabelValueSeparator("O===Foo")).toBe(1);
    });

    it("should use the first equals sign when a DDA has no undoubled separator", () => {
        expect(findRFC1685LabelValueSeparator("DDA:x==value")).toBe(5);
        expect(findRFC1685LabelValueSeparator("dda:x==value==more")).toBe(5);
        expect(findRFC1685LabelValueSeparator("x==value", true)).toBe(1);
    });

    it("should prefer a doubled equals as a DDA type escape when a separator follows", () => {
        const component = "DDA:x==value=more";
        expect(findRFC1685LabelValueSeparator(component)).toBe(component.indexOf("=more"));
        expect(findRFC1685LabelValueSeparator("DDA:x===value")).toBe(7);
    });

    it("should report a missing separator", () => {
        expect(findRFC1685LabelValueSeparator("O")).toBe(-1);
        expect(findRFC1685LabelValueSeparator("DDA:type")).toBe(-1);
    });

    it("should treat a literal equals in the value as part of the value", () => {
        expect(findRFC1685LabelValueSeparator("O=foo=bar")).toBe(1);
    });
});

describe("findRFC2156LabelValueSeparator", () => {
    it("should return the index of the first equals sign", () => {
        expect(findRFC2156LabelValueSeparator("ADMD=ATT")).toBe(4);
    });

    it("should skip an equals sign quoted by $", () => {
        expect(findRFC2156LabelValueSeparator("DD.a$=b=c")).toBe(7);
    });

    it("should return -1 when every equals sign is quoted", () => {
        expect(findRFC2156LabelValueSeparator("a$=b")).toBe(-1);
    });
});

describe("splitRFC1685AddressComponents", () => {
    const semicolon = ";".codePointAt(0)!;
    const slash = "/".codePointAt(0)!;

    it("should split on a semicolon", () => {
        expect(Array.from(splitRFC1685AddressComponents("G=John;S=Smith", semicolon)))
            .toEqual(["G=John", "S=Smith"]);
    });

    it("should not split on a doubled delimiter", () => {
        expect(Array.from(splitRFC1685AddressComponents("O=a;;bank;S=b", semicolon)))
            .toEqual(["O=a;;bank", "S=b"]);
    });

    it("should skip a leading slash", () => {
        expect(Array.from(splitRFC1685AddressComponents("/O=a//b/C=US/", slash)))
            .toEqual(["O=a//b", "C=US"]);
    });

    it("should trim a space after a delimiter", () => {
        expect(Array.from(splitRFC1685AddressComponents("G=Andy; S=Wharol", semicolon)))
            .toEqual(["G=Andy", "S=Wharol"]);
    });
});

describe("splitRFC2156AddressComponents", () => {
    it("should split on mixed slashes and semicolons", () => {
        expect(Array.from(splitRFC2156AddressComponents("/G=Andy;S=Wharol/O=MMNY/")))
            .toEqual(["G=Andy", "S=Wharol", "O=MMNY"]);
    });

    it("should not split on a $-quoted delimiter", () => {
        expect(Array.from(splitRFC2156AddressComponents("/O=a$/b/C=US/")))
            .toEqual(["O=a$/b", "C=US"]);
    });

    it("should treat $$/ as an escaped dollar then a real separator", () => {
        expect(Array.from(splitRFC2156AddressComponents("/O=a$$/S=b/")))
            .toEqual(["O=a$$", "S=b"]);
    });
});

describe("rfc1685LabelValuePairs", () => {
    it("should unescape a doubled delimiter only in the value", () => {
        expect(Array.from(rfc1685LabelValuePairs("O=a;;bank;S=b")))
            .toEqual([["O", "a;bank"], ["S", "b"]]);
    });

    it("should unescape == only in a DDA type", () => {
        expect(Array.from(rfc1685LabelValuePairs("DDA:foo==bar=value")))
            .toEqual([["DDA:foo=bar", "value"]]);
    });

    it("should leave a literal equals in a value", () => {
        expect(Array.from(rfc1685LabelValuePairs("O=foo=bar")))
            .toEqual([["O", "foo=bar"]]);
    });

    it("should preserve equals signs at the beginning of ordinary values", () => {
        expect(Array.from(rfc1685LabelValuePairs("O==Foo;S===Smith")))
            .toEqual([["O", "=Foo"], ["S", "==Smith"]]);
    });

    it("should handle DDA values beginning with equals and escaped types", () => {
        expect(Array.from(rfc1685LabelValuePairs("DDA:x==value==more")))
            .toEqual([["DDA:x", "=value==more"]]);
        expect(Array.from(rfc1685LabelValuePairs("dda:x==value=more")))
            .toEqual([["dda:x=value", "more"]]);
    });

    it("should unescape doubled slashes in a value", () => {
        expect(Array.from(rfc1685LabelValuePairs("/O=a//b/C=US/")))
            .toEqual([["O", "a/b"], ["C", "US"]]);
    });

    it("should treat a third semicolon as a real separator", () => {
        expect(Array.from(rfc1685LabelValuePairs("O=a;;;S=b")))
            .toEqual([["O", "a;"], ["S", "b"]]);
    });
});

describe("rfc2156LabelValuePairs", () => {
    it("should unescape $/, $=, and $$", () => {
        expect(Array.from(rfc2156LabelValuePairs("/O=a$/b$=c$$d/C=US/")))
            .toEqual([["O", "a/b=c$d"], ["C", "US"]]);
    });

    it("should unescape $= in a DDA type", () => {
        expect(Array.from(rfc2156LabelValuePairs("/DD.a$=b=c/C=US/")))
            .toEqual([["DD.a=b", "c"], ["C", "US"]]);
    });

    it("should unescape $$$ as $ plus the next character", () => {
        expect(Array.from(rfc2156LabelValuePairs("/O=a$$$b/C=US/")))
            .toEqual([["O", "a$b"], ["C", "US"]]);
    });

    it("should unescape $$$$ as two dollars", () => {
        expect(Array.from(rfc2156LabelValuePairs("/O=a$$$$b/C=US/")))
            .toEqual([["O", "a$$b"], ["C", "US"]]);
    });

    it("should yield null for a trailing $", () => {
        expect(Array.from(rfc2156LabelValuePairs("/O=a$")))
            .toContain(null);
    });
});
