import { ASN1CharactersError, DERElement, ASN1TagClass, ASN1Construction, ASN1UniversalType } from "@wildboar/asn1";
import caseIgnoreMatch_, { caseIgnoreMatchTyped } from "./caseIgnoreMatch.mjs";
import caseExactMatch_, { caseExactMatchTyped } from "./caseExactMatch.mjs";
import { MATCH_FLAG_DEBUG } from "../../types/matching.mjs";
import { onStoredValue } from "./onStoredValue.spec.mjs";

const caseIgnoreMatch = onStoredValue(caseIgnoreMatch_);
const caseExactMatch = onStoredValue(caseExactMatch_);

function utf8 (s: string): DERElement {
    return new DERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.utf8String,
        s,
    );
}

describe("caseIgnoreMatch", () => {
    it("ignores case and insignificant spaces", () => {
        expect(caseIgnoreMatch(utf8("  Dundee "), utf8("DUNDEE"))).toBe(true);
        expect(caseIgnoreMatch(utf8("Dundee"), utf8("Perth"))).toBe(false);
    });

    it("treats TAB as a space", () => {
        expect(caseIgnoreMatch(utf8("big\tboi"), utf8("big boi"))).toBe(true);
    });

    it("matches sharp s after case folding", () => {
        expect(caseIgnoreMatch(utf8("STRASSE"), utf8("Straße"))).toBe(true);
    });

    it.each([0, 70])("matches supplementary case pairs at prefix length %s", (length) => {
        const upper = `${"A".repeat(length)}\u{10400}`;
        const lower = `${"a".repeat(length)}\u{10428}`;
        expect(caseIgnoreMatch(utf8(upper), utf8(lower))).toBe(true);
        expect(caseExactMatch(utf8(upper), utf8(upper))).toBe(true);
        expect(caseExactMatch(utf8(upper), utf8(lower))).toBe(false);
    });

    it("matches final sigma and polytonic Greek using the case-ignore rule", () => {
        expect(caseIgnoreMatch(utf8("σ"), utf8("ς"))).toBe(true);
        expect(caseIgnoreMatch(utf8("\u1F80"), utf8("\u1F00\u03B9"))).toBe(true);
        expect(caseExactMatch(utf8("σ"), utf8("ς"))).toBe(false);
    });

    it("uses Unicode 3.2 normalization for CJK compatibility characters", () => {
        expect(caseIgnoreMatch(utf8("\u{2F868}"), utf8("\u{2136A}"))).toBe(true);
        expect(caseIgnoreMatch(utf8("\u{2F868}"), utf8("\u36FC"))).toBe(false);
    });

    it.each(["\u0378", "\u1E9E", "\u1D2C", "\uE000", "\uFDD0", "\u{10FFFF}", "\u0301a"])(
        "rejects prohibited characters in assertions and stored values: %s",
        (invalid) => {
            expect(() => caseIgnoreMatch(utf8(invalid), utf8("a"))).toThrow(ASN1CharactersError);
            expect(() => caseExactMatch(utf8(invalid), utf8("a"))).toThrow(ASN1CharactersError);
            expect(caseIgnoreMatchTyped("a", utf8(invalid))).toBeUndefined();
            expect(caseExactMatchTyped("a", utf8(invalid))).toBeUndefined();
        },
    );

    it("logs when a stored value fails string preparation with MATCH_FLAG_DEBUG", () => {
        const spy = vi.spyOn(console, "error").mockImplementation(() => {});
        try {
            expect(caseIgnoreMatchTyped("dundee", utf8("\uFFFD"), undefined, MATCH_FLAG_DEBUG)).toBeUndefined();
            expect(caseExactMatchTyped("Dundee", utf8("\uFFFD"), undefined, MATCH_FLAG_DEBUG)).toBeUndefined();
            expect(spy).toHaveBeenCalledTimes(2);
            expect(String(spy.mock.calls[0][0])).toContain("caseIgnoreMatch");
            expect(String(spy.mock.calls[1][0])).toContain("caseExactMatch");
        } finally {
            spy.mockRestore();
        }
    });
});

describe("caseExactMatch", () => {
    it("treats case as significant", () => {
        expect(caseExactMatch(utf8("Dundee"), utf8("Dundee"))).toBe(true);
        expect(caseExactMatch(utf8("Dundee"), utf8("DUNDEE"))).toBe(false);
    });
});
