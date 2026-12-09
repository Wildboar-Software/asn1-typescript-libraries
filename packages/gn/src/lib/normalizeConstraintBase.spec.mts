import { describe, expect, it } from "vitest";
import { normalizeConstraintBase } from "../index.js";

describe("normalizeConstraintBase", () => {
    it.each([
        [{ rfc822Name: "Example.COM" }, { rfc822Name: "example.com" }],
        [{ rfc822Name: ".Example.COM" }, { rfc822Name: ".example.com" }],
        [{ uniformResourceIdentifier: "Example.COM" }, { uniformResourceIdentifier: "example.com" }],
        [{ uniformResourceIdentifier: ".Example.COM" }, { uniformResourceIdentifier: ".example.com" }],
    ])("folds domain-only constraint bases", (input, expected) => {
        expect(normalizeConstraintBase(input)).toEqual(expected);
    });

    it.each([
        { rfc822Name: "User@Example.COM" },
        { uniformResourceIdentifier: "https://Example.COM/Path" },
        { uniformResourceIdentifier: "K.example" },
        { rfc822Name: "K.example" },
        { dNSName: "Example.COM" },
    ])("leaves other and non-IA5 values untouched", (input) => {
        expect(normalizeConstraintBase(input)).toBe(input);
    });
});
