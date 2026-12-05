import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { foldB2Character, mappedToSpaceUnicode32, normalizeUnicode32 } from "./unicode32.mjs";
import { prepString, prohibitedCharacters } from "./prepString.mjs";
import { noncharacter, separator, unassigned } from "./unicode32Data.mjs";

const hex = (value: number): string => value.toString(16).toUpperCase().padStart(4, "0");
const hash = (rows: string[]): string => createHash("sha256").update(rows.join("\n")).digest("hex");
const row = (source: number, value: string): string =>
    `${hex(source)};${Array.from(value, (c) => hex(c.codePointAt(0)!)).join(" ")}`;

describe("Unicode 3.2 data", () => {
    it("derives the X.520 SPACE mappings without changing the Separator category", () => {
        const mismatches: string[] = [];
        for (let cp = 0; cp <= 0x10FFFF; cp++) {
            const character = String.fromCodePoint(cp);
            const isControlToSpace = (cp >= 0x09 && cp <= 0x0D) || cp === 0x85;
            const isSeparatorToSpace = cp !== 0x20 && cp !== 0x200B && separator.test(character);
            mappedToSpaceUnicode32.lastIndex = 0;
            if (mappedToSpaceUnicode32.test(character) !== (isControlToSpace || isSeparatorToSpace)) {
                if (mismatches.length < 10) mismatches.push(hex(cp));
            }
        }
        expect(mismatches).toEqual([]);
        expect(separator.test("\u200B")).toBe(true); // Unicode 3.2 Zs; X.520 deletes it.
        expect(separator.test(" ")).toBe(true); // Unicode 3.2 Zs; already SPACE.
        mappedToSpaceUnicode32.lastIndex = 0;
        expect(mappedToSpaceUnicode32.test("\u200B")).toBe(false);
        mappedToSpaceUnicode32.lastIndex = 0;
        expect(mappedToSpaceUnicode32.test(" ")).toBe(false);
    });

    it("contains every RFC 3454 A.1 unassigned range", () => {
        const rows: string[] = [];
        let start = -1;
        let end = -1;
        for (let cp = 0; cp <= 0x110000; cp++) {
            const character = cp <= 0x10FFFF ? String.fromCodePoint(cp) : "";
            // Unicode's Cn category also includes noncharacters, whereas A.1
            // lists those separately as prohibited in Appendix C.4.
            const found = cp <= 0x10FFFF && unassigned.test(character) && !noncharacter.test(character);
            if (found) {
                if (start < 0) start = cp;
                end = cp;
            } else if (start >= 0) {
                rows.push(`${hex(start)}-${hex(end)}`);
                start = -1;
            }
        }
        expect(rows).toHaveLength(396);
        expect(hash(rows)).toBe("e23bda05f4268664e56ce185920178d753c4c77ab1ed16295577d7b0a2f31bfa");
    });

    it("derives every RFC 3454 B.2 mapping and no additional mappings", () => {
        const rows: string[] = [];
        for (let cp = 0; cp <= 0x10FFFF; cp++) {
            const character = String.fromCodePoint(cp);
            if (prohibitedCharacters.test(character)) continue;
            const folded = foldB2Character(character);
            if (folded !== character) rows.push(row(cp, folded));
        }
        expect(rows).toHaveLength(1371);
        // SHA-256 of canonicalized rows extracted from RFC 3454 Appendix B.2.
        expect(hash(rows)).toBe("72a15f523c8e5ae7ad9eef3bb48edc70127f43b4fb37e05ed8c1e2c7910e21ba");
    });

    it("normalizes every assigned code point as Unicode 3.2 NFKC", () => {
        const rows: string[] = [];
        for (let cp = 0; cp <= 0x10FFFF; cp++) {
            const character = String.fromCodePoint(cp);
            if (prohibitedCharacters.test(character)) continue;
            const normalized = normalizeUnicode32(character);
            if (normalized !== character) rows.push(row(cp, normalized));
        }
        // Independently generated with Python's unicodedata.ucd_3_2_0.
        expect(rows).toHaveLength(4238);
        expect(hash(rows)).toBe("b04e660a175e86be4a8457127df86c8d5893b3e0168884989bc9821a5925dd8b");
    });

    it("reorders and composes multi-character sequences", () => {
        // Unicode 3.2 NormalizationTest, part 0.
        expect(normalizeUnicode32("D\u0307\u0323")).toBe("\u1E0C\u0307");
        expect(normalizeUnicode32("\u1E0A\u031B\u0323")).toBe("\u1E0C\u031B\u0307");
        expect(normalizeUnicode32("E\u0304\u0300")).toBe("\u1E14");
    });

    it("applies every B.2 mapping in both preparation paths", () => {
        for (let cp = 0; cp <= 0x10FFFF; cp++) {
            const character = String.fromCodePoint(cp);
            if (prohibitedCharacters.test(character)) continue;
            const folded = foldB2Character(character);
            if (folded === character) continue;
            for (const prefix of ["x", "x".repeat(65)]) {
                const expected = normalizeUnicode32(`${prefix}${folded}`).replace(/ +/g, " ").trim();
                expect(prepString(`${prefix}${character}`, { caseFold: true })).toBe(expected);
            }
        }
    });
});
