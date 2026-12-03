import { prepString, prohibitedCharacters } from "./prepString.mjs";

describe("prepString()", () => {
    it("maps TAB/LF/CR to space and collapses insignificant spaces", () => {
        const input: string = "  \r\n \t HEy there  big\r\nboi\u00AD, \x00\x01watchu up 2???";
        const expectedOutput: string = "HEy there big boi, watchu up 2???";
        expect(prepString(input)).toBe(expectedOutput);
        expect(prepString(input)).toBe(expectedOutput);
    });

    it("works with a string containing 'F'", () => {
        const input: string = "F";
        const expectedOutput: string = "F";
        expect(prepString(input)).toBe(expectedOutput);
        expect(prepString(input)).toBe(expectedOutput);
    });

    it("does not transform a string that is already normal", () => {
        const input: string = "Wildboar Software";
        const expectedOutput: string = input;
        expect(prepString(input)).toBe(expectedOutput);
        expect(prepString(input)).toBe(expectedOutput);
    });

    it("rejects unpaired surrogates", () => {
        const input: string = "HEy there \uDFFF big oi";
        expect(prepString(input)).toBeUndefined();
        expect(prepString(input)).toBeUndefined();
    });

    it.each([0, 62, 63, 64, 70])("prepares supplementary characters at prefix length %s", (length) => {
        const prefix = "A".repeat(length);
        const input = `${prefix}\u{10400}`;
        expect(prepString(input)).toBe(input);
        expect(prepString(input, { caseFold: true }))
            .toBe(`${"a".repeat(length)}\u{10428}`);
    });

    it("case-folds supplementary characters alongside special BMP mappings", () => {
        expect(prepString("\u{10400}ΣStraße", { caseFold: true }))
            .toBe("\u{10428}σstrasse");
        expect(prepString("\u{1F600}\u{20000}")).toBe("\u{1F600}\u{20000}");
        expect(prepString("\u{1D400}")).toBe("A");
    });

    it("case-folds the Deseret supplementary alphabet", () => {
        for (let cp = 0x10400; cp <= 0x10427; cp++) {
            expect(prepString(String.fromCodePoint(cp), { caseFold: true }))
                .toBe(String.fromCodePoint(cp + 0x28));
        }
    });

    it.each([0, 62, 63, 64, 70])("rejects lone surrogates at prefix length %s", (length) => {
        const prefix = "a".repeat(length);
        for (const invalid of [
            "\uD800", "\uDBFF", "\uDC00", "\uDFFF",
            "\uD800A", "A\uDC00", "\uD800\uD800\uDC00",
            "\uDC00\uD800\uDC00", "\uD800\uDC00\uDC00",
            "\uDC00\uD800", "\uFFFD",
        ]) {
            expect(prepString(`${prefix}${invalid}`)).toBeUndefined();
            expect(prepString(`${prefix}${invalid}`, { caseFold: true })).toBeUndefined();
        }
    });

    it("allows valid pairs in the exported prohibited-character expression", () => {
        for (const valid of ["\u{10000}", "\u{10400}\u{10428}", "A\u{1F600}B"]) {
            expect(prohibitedCharacters.test(valid)).toBe(false);
        }
        for (const invalid of ["\uD800", "\uDC00", "\uD800\uD800\uDC00", "\uFFFD"]) {
            expect(prohibitedCharacters.test(invalid)).toBe(true);
            expect(prohibitedCharacters.test(invalid)).toBe(true);
        }
        // Leading marks are checked separately after mapping and normalization.
        expect(prohibitedCharacters.test("\u0301")).toBe(false);
    });

    it.each([
        0x0378, 0xE000, 0xF8FF, 0xFDD0, 0xFDEF, 0xFFFE, 0xFFFF,
        0x1FFFE, 0x10FFFF, 0xF0000, 0xFFFFD, 0x100000, 0x10FFFD,
    ])("rejects prohibited code point U+%s", (cp) => {
        const char = String.fromCodePoint(cp);
        expect(prohibitedCharacters.test(char)).toBe(true);
        for (const prefix of ["", "a", "a".repeat(62), "a".repeat(70)]) {
            const input = `${prefix}${char}b`;
            expect(prepString(input)).toBeUndefined();
            expect(prepString(input, { caseFold: true })).toBeUndefined();
        }
    });

    it.each([
        "\u0301a", // Nonspacing mark.
        "\u093Ea", // Spacing combining mark.
        "\u0488a", // Enclosing mark.
        "\u{1D165}a", // Supplementary combining mark.
        "\uFF9Ea", // Normalizes to a combining mark.
        "\u00AD\u0301a", // Mapping reveals a leading mark.
        "\u200B\u0301a",
        "\u0000\u0301a",
    ])("rejects a leading combining mark after mapping and normalization: %s", (input) => {
        for (const suffix of ["", "a".repeat(70)]) {
            expect(prepString(input + suffix)).toBeUndefined();
            expect(prepString(input + suffix, { caseFold: true })).toBeUndefined();
        }
    });

    it("allows non-leading marks and maps ignorable leading marks before checking", () => {
        expect(prepString("x\u0301")).toBe("x\u0301".normalize("NFKC"));
        expect(prepString("a\u093Eb")).toBe("a\u093Eb");
        expect(prepString("\u{1F600}\u0301")).toBe("\u{1F600}\u0301");
        expect(prepString("x\u{1D165}")).toBe("x\u{1D165}");
        expect(prepString("\u034Fa")).toBe("a");
        expect(prepString("\uFE00a")).toBe("a");
        // The prohibited-character stage precedes insignificant-space removal.
        expect(prepString(" \u0301a")).toBeDefined();
    });

    it("uses the runtime's Unicode assignment data", () => {
        const character = "\u{1FAE9}";
        expect(prepString(character)).toBe(/\p{Cn}/u.test(character) ? undefined : character);
    });

    it.each([0, 70])("maps supplementary format characters at prefix length %s", (length) => {
        const prefix = "a".repeat(length);
        expect(prepString(`${prefix}x\u{E0001}y`)).toBe(`${prefix}xy`);
    });

    it("treats a string of only spaces as a single space", () => {
        expect(prepString("   ")).toBe(" ");
        expect(prepString("\t\n")).toBe(" ");
    });

    it("rejects empty strings and strings that map to nothing", () => {
        expect(prepString("")).toBeUndefined();
        expect(prepString("\u00AD")).toBeUndefined();
    });

    it("does not strip CJK compatibility forms or Arabic presentation forms", () => {
        expect(prepString("\uFE30")).toBe("\uFE30".normalize("NFKC"));
        expect(prepString("\uFE80")).toBe("\uFE80".normalize("NFKC"));
    });

    it("maps variation selectors U+FE00..U+FE0F to nothing", () => {
        expect(prepString("a\uFE00b")).toBe("ab");
        expect(prepString("a\uFE0Fb")).toBe("ab");
    });

    it("maps Cf characters such as ZWNJ to nothing", () => {
        expect(prepString("a\u200Cb")).toBe("ab");
    });

    it("case-folds sharp s when requested", () => {
        expect(prepString("STRASSE", { caseFold: true }))
            .toBe(prepString("Straße", { caseFold: true }));
    });

    it("lowercases a trailing capital sigma one code point at a time", () => {
        expect(prepString("ΟΣ", { caseFold: true })).toBe("οσ");
        expect(prepString("AΣ", { caseFold: true })).toBe("aσ");
    });

    it("case-folds printable ASCII and collapses its spaces", () => {
        expect(prepString("  AbC  DeF ", { caseFold: true })).toBe("abc def");
        expect(prepString("already fine")).toBe("already fine");
        expect(prepString("Already Fine", { caseFold: true })).toBe("already fine");
    });

    it("maps the clause 7.2 space controls, including NEL and VT", () => {
        for (const ch of [ "\t", "\n", "\v", "\f", "\r", "\u0085" ]) {
            expect(prepString(`a${ch}b`)).toBe("a b");
            expect(prepString(ch)).toBe(" ");
        }
    });

    it("maps clause 7.2 deletions to nothing and drops other controls", () => {
        const deleted: string[] = [
            "\u00AD", "\u1806", "\u034F", "\u180B", "\u180C", "\u180D",
            "\uFE00", "\uFE0F", "\uFFFC", "\u200B", "\u200C", "\u200D",
            "\u2060", "\uFEFF", "\u08E2", "\u0000", "\u0001", "\u007F", "\u009F",
        ];
        for (const ch of deleted) {
            expect(prepString(`a${ch}b`)).toBe("ab");
            expect(prepString(ch)).toBeUndefined();
        }
        expect(prepString("\u0001 \u0001 \u0001")).toBe(" ");
    });

    it("prepares long printable strings and long strings with a mapped character", () => {
        const long = "Organizational Unit for the North American Sales Region covering enterprise accounts";
        expect(long.length).toBeGreaterThan(64);
        expect(prepString(long)).toBe(long);
        expect(prepString(long, { caseFold: true })).toBe(long.toLowerCase());
        expect(prepString(`${"A".repeat(70)}  B`, { caseFold: true })).toBe(`${"a".repeat(70)} b`);
        expect(prepString(`${"a".repeat(80)}\u00AD`)).toBe("a".repeat(80));
        expect(prepString(`${"a".repeat(80)}\u00A0b`)).toBe(`${"a".repeat(80)} b`);
    });

    it("still normalizes compatibility characters and no-break spaces", () => {
        expect(prepString("\uFB01le")).toBe("file");
        expect(prepString("\uFF21", { caseFold: true })).toBe("a");
        expect(prepString("\u00A0\u00A0")).toBe(" ");
        expect(prepString("Jos\u00E9 Garc\u00EDa", { caseFold: true })).toBe("jos\u00E9 garc\u00EDa");
    });
});
