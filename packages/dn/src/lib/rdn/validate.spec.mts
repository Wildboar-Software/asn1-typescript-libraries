import { describe, expect, it } from "vitest";
import validateRDNString, {
    isRDNString,
} from "./validate.mjs";

describe("isRelativeDistinguishedNameString()", () => {
    it("returns whether the string is valid", () => {
        expect(isRDNString("cn=a+sn=b")).toBe(true);
        expect(isRDNString("")).toBe(false);
        expect(isRDNString("cn=a,dc=b")).toBe(false);
        expect(isRDNString("cn=a++sn=b")).toBe(false);
    });
});

function expectInvalid (rdn: string): void {
    let caught: unknown;
    try {
        validateRDNString(rdn);
    } catch (error) {
        caught = error;
    }
    expect(caught).toBeInstanceOf(SyntaxError);
}

describe("validateRelativeDistinguishedNameString()", () => {
    it("accepts single- and multi-valued RDNs", () => {
        expect(() => validateRDNString("cn=Smith")).not.toThrow();
        expect(() => validateRDNString(
            "OU=Sales+CN=J.  Smith",
        )).not.toThrow();
        expect(() => validateRDNString(
            "cn=Smith\\, Jr+gn=Jonathan",
        )).not.toThrow();
    });

    it("rejects empty RDNs and empty values", () => {
        expectInvalid("");
        expectInvalid("+cn=a");
        expectInvalid("cn=a+");
        expectInvalid("cn=a++sn=b");
        expectInvalid("+");
    });

    it("rejects RDNs without an unescaped equals sign", () => {
        expectInvalid("cn");
        expectInvalid("cn+sn=b");
    });

    it("accepts hexstring values in multi-valued RDNs", () => {
        expect(() => validateRDNString(
            "cn=Smith+1.2.3=#0402",
        )).not.toThrow();
        expect(() => validateRDNString(
            "2.5.4.3=#0402+cn=#0C03416263",
        )).not.toThrow();
    });

    it("accepts numeric types with string values in multi-valued RDNs", () => {
        expect(isRDNString("cn=Smith+1.2.3=a0402")).toBe(true);
        expect(() => validateRDNString("2.5.4.3=Bob+sn=Smith")).not.toThrow();
        expectInvalid("cn=Smith+1.2.3= bad");
    });

    it("validates each attribute type and value as escaped", () => {
        expectInvalid("cn=a,b");
        expectInvalid("cn= a+sn=b");
        expectInvalid("cn=a+sn=b\\q");
        expect(() => validateRDNString(
            "cn=a\\,b+sn=\\ b",
        )).not.toThrow();
    });

    it("accepts escaped NUL but rejects literal NUL in an RDN", () => {
        const escaped = "cn=a\\00b+sn=Smith";
        expect(isRDNString(escaped)).toBe(true);
        expect(() => validateRDNString(escaped)).not.toThrow();
        expect(isRDNString("cn=a\0b+sn=Smith")).toBe(false);
        expectInvalid("cn=a\0b+sn=Smith");
    });

    it("does not split on escaped plus signs", () => {
        expect(() => validateRDNString(
            "cn=a\\+b",
        )).not.toThrow();
    });
});
