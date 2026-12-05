import { describe, expect, it } from "vitest";
import { AttributeTypeAndValue } from "../AttributeTypeAndValue.ta.mjs";
import { rdnSequenceFromStringX520 } from "./fromstr.mjs";
import { rdnSequenceToString } from "./tostr.mjs";
import validateRDNSequenceString, { isRDNSequenceString } from "./validate.mjs";

describe("isRDNSequenceString()", () => {
    it("returns whether the string is valid", () => {
        expect(isRDNSequenceString("")).toBe(true);
        expect(isRDNSequenceString("cn=a+sn=b,dc=example")).toBe(true);
        expect(isRDNSequenceString("cn=a,,dc=example")).toBe(false);
        expect(isRDNSequenceString("1.2.3=foo")).toBe(true);
    });
});

function expectInvalid (dn: string): void {
    let caught: unknown;
    try {
        validateRDNSequenceString(dn);
    } catch (error) {
        caught = error;
    }
    expect(caught).toBeInstanceOf(SyntaxError);
}

describe("validateRDNSequenceString()", () => {
    it("accepts the empty DN", () => {
        expect(() => validateRDNSequenceString("")).not.toThrow();
    });

    it("accepts the RFC 4514 examples", () => {
        expect(() => validateRDNSequenceString(
            "UID=jsmith,DC=example,DC=net",
        )).not.toThrow();
        expect(() => validateRDNSequenceString(
            "OU=Sales+CN=J.  Smith,DC=example,DC=net",
        )).not.toThrow();
        expect(() => validateRDNSequenceString(
            "CN=James \\\"Jim\\\" Smith\\, III,DC=example,DC=net",
        )).not.toThrow();
        expect(() => validateRDNSequenceString(
            "CN=Before\\0dAfter,DC=example,DC=net",
        )).not.toThrow();
        expect(() => validateRDNSequenceString(
            "1.3.6.1.4.1.1466.0=#04024869",
        )).not.toThrow();
        expect(() => validateRDNSequenceString(
            "CN=Lu\\C4\\8Di\\C4\\87",
        )).not.toThrow();
    });

    it("validates and round-trips escaped NUL in the supplied RDN order", () => {
        const atav = AttributeTypeAndValue.fromStringX520("cn=a\\00b");
        expect(atav.value.utf8String).toBe("a\0b");
        expect(atav.toString()).toBe("cn=a\\00b");
        expect(AttributeTypeAndValue.isString(atav.toString(), true)).toBe(true);

        const dn = "cn=a\\00b+sn=Smith,dc=example";
        expect(isRDNSequenceString(dn)).toBe(true);
        expect(() => validateRDNSequenceString(dn)).not.toThrow();
        const parsed = rdnSequenceFromStringX520(dn);
        expect(parsed[0][0].value.utf8String).toBe("a\0b");
        expect(rdnSequenceToString(parsed)).toBe(dn);
        expect(isRDNSequenceString(rdnSequenceToString(parsed))).toBe(true);
    });

    it("rejects a literal NUL in a DN", () => {
        expect(isRDNSequenceString("cn=a\0b,dc=example")).toBe(false);
        expectInvalid("cn=a\0b,dc=example");
    });

    it("rejects empty RDNs", () => {
        expectInvalid("cn=foo,");
        expectInvalid(",cn=foo");
        expectInvalid("cn=foo,,ou=bar");
        expectInvalid(",");
    });

    it("rejects RDNs without an unescaped equals sign", () => {
        expectInvalid("cn");
        expectInvalid("cn=foo,ou");
    });

    it("accepts hexstring values in any RDN", () => {
        expect(() => validateRDNSequenceString(
            "cn=Smith,1.2.3=#0402,dc=example",
        )).not.toThrow();
        expect(() => validateRDNSequenceString(
            "dc=example,cn=#0C03416263",
        )).not.toThrow();
    });

    it("accepts numeric OIDs with string values in any RDN", () => {
        expect(() => validateRDNSequenceString("1.2.3=foo,dc=example")).not.toThrow();
        expect(() => validateRDNSequenceString("dc=example,2.5.4.3=Bob")).not.toThrow();
        expectInvalid("dc=example,1.2.3= bad");
    });

    it("rejects malformed escapes", () => {
        expectInvalid("cn=foo,ou=bar\\");
        expectInvalid("cn=foo\\q,ou=bar");
    });

    it("does not split on escaped commas", () => {
        expect(() => validateRDNSequenceString(
            "cn=Smith\\, Jr,ou=People",
        )).not.toThrow();
    });
});
