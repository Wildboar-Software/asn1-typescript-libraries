import { compareCodePoints } from "./prepString.mjs";

describe("compareCodePoints", () => {
    it.each([
        ["", "", 0],
        ["abc", "abc", 0],
        ["ab", "abc", -1],
        ["abc", "ab", 1],
        ["a", "b", -1],
        ["\uD7FF", "\uE000", -1],
        ["\u{10000}", "\uFF01", 1],
        ["\uFF01", "\u{10000}", -1],
        ["x\u{10000}", "x\uFFFF", 1],
        ["\u{10000}", "\u{10001}", -1],
        ["\u{10000}", "\u{10400}", -1],
        ["\u{10000}", "\u{10000}a", -1],
        ["\uD800", "\u{10000}", -1],
        ["\uD800a", "\u{10000}", -1],
        ["\uDC00", "\u{10000}", -1],
        ["a".repeat(64) + "b", "a".repeat(64) + "c", -1],
        ["a".repeat(64), "a".repeat(65), -1],
        ["a".repeat(64) + "\u{10000}", "a".repeat(64) + "\uFF01", 1],
    ])("orders %j and %j", (a, b, expected) => {
        expect(compareCodePoints(a, b)).toBe(expected);
    });

    it("agrees with a code-point iteration oracle for mixed strings", () => {
        const parts = ["", "a", "\uD7FF", "\uD800", "\uDC00", "\uE000", "\uFF01", "\u{10000}", "\u{10001}", "\u{10FFFF}"];
        const strings = parts.flatMap((first) => parts.map((second) => first + second));
        const oracle = (a: string, b: string): number => {
            const ac = Array.from(a, (c) => c.codePointAt(0)!);
            const bc = Array.from(b, (c) => c.codePointAt(0)!);
            for (let i = 0; i < Math.min(ac.length, bc.length); i++) {
                if (ac[i] !== bc[i]) return ac[i] < bc[i] ? -1 : 1;
            }
            return Math.sign(ac.length - bc.length);
        };
        for (const a of strings) {
            for (const b of strings) {
                expect(compareCodePoints(a, b), `${JSON.stringify(a)} vs ${JSON.stringify(b)}`).toBe(oracle(a, b));
            }
        }
    });
});
