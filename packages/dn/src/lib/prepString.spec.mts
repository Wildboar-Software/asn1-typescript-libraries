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
        expect(prepString("\u{20000}\u{10400}")).toBe("\u{20000}\u{10400}");
        expect(prepString("\u{1D400}")).toBe("A");
    });

    it("case-folds the Deseret supplementary alphabet", () => {
        for (let cp = 0x10400; cp <= 0x10425; cp++) {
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
        for (const valid of ["\u{10400}", "\u{10400}\u{10428}", "A\u{20000}B"]) {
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
        expect(prepString("\u{20000}\u0301")).toBe("\u{20000}\u0301");
        expect(prepString("x\u{1D165}")).toBe("x\u{1D165}");
        expect(prepString("\u034Fa")).toBe("a");
        expect(prepString("\uFE00a")).toBe("a");
        // The prohibited-character stage precedes insignificant-space removal.
        expect(prepString(" \u0301a")).toBeDefined();
    });

    it.each(["\u1E9E", "\u08E2", "\u2064", "\u1D2C", "\u{10426}", "\u{1F600}", "\u{1FAE9}"])(
        "rejects characters unassigned in Unicode 3.2: %s",
        (character) => {
            expect(prohibitedCharacters.test(character)).toBe(true);
            for (const prefix of ["", "a".repeat(70)]) {
                expect(prepString(`${prefix}${character}`)).toBeUndefined();
                expect(prepString(`${prefix}${character}`, { caseFold: true })).toBeUndefined();
            }
        },
    );

    it("uses Unicode 3.2 mark and separator properties", () => {
        // U+06DE was an enclosing mark in 3.2, but is now a symbol.
        expect(prepString("\u06DEa")).toBeUndefined();
        expect(prepString("a\u2028b\u2029c")).toBe("a b c");
        expect(prepString("a\u200Bb")).toBe("ab");
        expect(prepString("a\u200B\u00A0b")).toBe("a b");
        expect(prepString("\u00A0\u0301a")).toBe(" \u0301a");
        expect(prepString(" \u0301a")).toBe(" \u0301a");
        expect(prepString("a  \u0301b")).toBe("a  \u0301b");
    });

    it.each([0, 62, 63, 64, 70])("maps separators and deletes U+200B at prefix length %s", (length) => {
        const input = `${"A".repeat(length)}x\u200By\u1680z\t\u0085t`;
        const suffix = "xy z t";
        expect(prepString(input)).toBe(`${"A".repeat(length)}${suffix}`);
        expect(prepString(input, { caseFold: true })).toBe(`${"a".repeat(length)}${suffix}`);
    });

    it.each([
        [0x2F868, 0x2136A],
        [0x2F874, 0x5F33],
        [0x2F91F, 0x43AB],
        [0x2F95F, 0x7AAE],
        [0x2F9BF, 0x4D57],
    ])("uses the original Unicode 3.2 normalization for U+%s", (source, target) => {
        const character = String.fromCodePoint(source);
        const expected = String.fromCodePoint(target);
        expect(prepString(character)).toBe(expected);
        expect(prepString(character, { caseFold: true })).toBe(expected);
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

    it.each([0, 62, 63, 70])("folds final sigma with a prefix of length %s", (length) => {
        const prefix = "A".repeat(length);
        expect(prepString(`${prefix}ς`, { caseFold: true })).toBe(`${"a".repeat(length)}σ`);
        expect(prepString(`${prefix}σ`, { caseFold: true })).toBe(`${"a".repeat(length)}σ`);
    });

    it.each([
        ["\u1F80", "\u1F00\u03B9"],
        ["\u1F88", "\u1F00\u03B9"],
        ["\u1FB7", "\u03B1\u0342\u03B9"],
        ["\u03D2", "\u03C5"],
        ["\u{1D400}", "a"],
        ["\u2103", "\u00B0c"],
    ])("uses the RFC B.2 mapping of %s", (input, expected) => {
        expect(prepString(input, { caseFold: true })).toBe(expected.normalize("NFKC"));
    });

    it("uses B.2 rather than later lowercase mappings for Unicode 3.2", () => {
        // U+10A0 was assigned in 3.2 but has no B.2 mapping; modern lowercase
        // rules must not introduce a mapping that the RFC does not have.
        expect(prepString("\u10A0", { caseFold: true })).toBe("\u10A0");
        expect(prepString("\u13A0", { caseFold: true })).toBe("\u13A0");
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
            "\u2060", "\uFEFF", "\u0000", "\u0001", "\u007F", "\u009F",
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
