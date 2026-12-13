import {
    ASN1Construction, ASN1TagClass, ASN1UniversalType, BERElement,
    DERElement, External, ObjectIdentifier,
} from "@wildboar/asn1";
import { BER, _decodeUTF8String, _encodeIA5String, _encodeOctetString, _encodeUTF8String } from "@wildboar/asn1/functional";
import { describe, expect, it } from "vitest";
import { compareGeneralName } from "./compareGeneralName.mjs";
import type { GeneralName } from "./GeneralName.ta.mjs";
import { generalNameToKey } from "./generalNameToKey.mjs";

const type = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.9");
const options = { matchSmtpUTF8MailboxToRfc822Name: true };

function smtp(text: string): GeneralName {
    return { otherName: new External(type, undefined, undefined, _encodeUTF8String(text, BER)) };
}

function rfc822(text: string): GeneralName {
    return { rfc822Name: text };
}

describe("SmtpUTF8Mailbox matching", () => {
    it.each([
        ["üser@example.com", "üser@example.com", true],
        ["üser@example.com", "Üser@example.com", false],
        ["é@example.com", "e\u0301@example.com", false],
        ["üser@bücher.example", "üser@bu\u0308cher.example", false],
        ["üser@EXAMPLE.com", "üser@example.com", false],
        ["üser@bücher.example", "üser@xn--bcher-kva.example", false],
        ["üser*@example.com", "üser1@example.com", false],
    ])("compares SmtpUTF8Mailbox octets exactly: %s / %s", (left, right, expected) => {
        const a = smtp(left);
        const b = smtp(right);
        expect(compareGeneralName(a, b)).toBe(expected);
        expect(compareGeneralName(a, b, options)).toBe(expected);
        expect(generalNameToKey(a) === generalNameToKey(b)).toBe(expected);
    });

    it("compares constructed BER UTF8String content with primitive UTF8String", () => {
        const bytes = new TextEncoder().encode("üser@example.com");
        const el = new BERElement(ASN1TagClass.universal, ASN1Construction.constructed, ASN1UniversalType.utf8String);
        el.sequence = [_encodeOctetString(bytes.subarray(0, 1), BER), _encodeOctetString(bytes.subarray(1), BER)];
        const a: GeneralName = { otherName: new External(type, undefined, undefined, el) };
        const b = smtp("üser@example.com");
        expect(compareGeneralName(a, b)).toBe(true);
        expect(generalNameToKey(a)).toBe(generalNameToKey(b));
    });

    it("checks the tag but leaves UTF-8 and mailbox validation to callers", () => {
        const bad = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.utf8String);
        bad.value = Uint8Array.of(0xff);
        const overlong = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.utf8String);
        overlong.value = Uint8Array.of(0xc0, 0xaf);
        const surrogate = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.utf8String);
        surrogate.value = Uint8Array.of(0xed, 0xa0, 0x80);
        const malformed = new BERElement(ASN1TagClass.universal, ASN1Construction.constructed, ASN1UniversalType.utf8String);
        malformed.sequence = [_encodeUTF8String("test", BER)];
        const badDER = new DERElement(ASN1TagClass.universal, ASN1Construction.constructed, ASN1UniversalType.utf8String);
        badDER.sequence = [_encodeOctetString(new TextEncoder().encode("user@example.com"), BER)];
        const wrongTag: GeneralName = { otherName: new External(type, undefined, undefined, _encodeIA5String("user@example.com", BER)) };
        expect(compareGeneralName(wrongTag, wrongTag)).toBe(false);
        expect(() => generalNameToKey(wrongTag)).toThrow(SyntaxError);
        for (const el of [bad, overlong, surrogate, _encodeUTF8String("", BER), _encodeUTF8String("\ufeffuser@example.com", BER)]) {
            const value: GeneralName = { otherName: new External(type, undefined, undefined, el) };
            expect(compareGeneralName(value, value)).toBe(true);
            expect(generalNameToKey(value)).toBe(generalNameToKey(smtp(_decodeUTF8String(el))));
        }
        const badValue: GeneralName = { otherName: new External(type, undefined, undefined, bad) };
        expect(compareGeneralName(badValue, smtp("\uFFFD"))).toBe(true);
        expect(generalNameToKey(badValue)).toBe(generalNameToKey(smtp("\uFFFD")));
        for (const el of [malformed, badDER]) {
            const value: GeneralName = { otherName: new External(type, undefined, undefined, el) };
            expect(() => compareGeneralName(value, value)).toThrow();
            expect(() => generalNameToKey(value)).toThrow();
        }
    });

    it.each([
        ["User@example.com", "User@EXAMPLE.COM"],
        ["user@bücher.example", "user@xn--bcher-kva.example"],
        ["user@faß.de", "user@xn--fa-hia.de"],
        ['"a@b"@example.com', '"a@b"@EXAMPLE.COM'],
        ["a@b@example.com", "a@b@EXAMPLE.COM"],
        ["a b@example.com", "a b@EXAMPLE.COM"],
        ["a..b@example.com", "a..b@EXAMPLE.COM"],
        ["user@EXAMPLE.com", "user@example.com"],
        ["user@xn--bcher-kva.example", "user@xn--bcher-kva.example"],
        ["user@ｅxample.com", "user@example.com"],
        ["user@e\u0301.example", "user@xn--9ca.example"],
        ["user@bücher。example", "user@xn--bcher-kva.example"],
        ["user@💩.example", "user@xn--ls8h.example"],
        [`user@${"a".repeat(64)}.example`, `user@${"a".repeat(64)}.example`],
        ["user@example.com.", "user@example.com."],
    ])("only matches other email forms when explicitly requested: %s / %s", (left, right) => {
        const a = smtp(left);
        const b = rfc822(right);
        expect(compareGeneralName(a, b)).toBe(false);
        expect(compareGeneralName(b, a)).toBe(false);
        expect(compareGeneralName(a, b, options)).toBe(true);
        expect(compareGeneralName(b, a, options)).toBe(true);
        expect(compareGeneralName(a, b, undefined, options)).toBe(true);
        expect(compareGeneralName(a, b, () => undefined, options)).toBe(true);
        expect(generalNameToKey(a)).not.toBe(generalNameToKey(b));
        expect(generalNameToKey(a, options)).toBe(generalNameToKey(b, options));
        expect(generalNameToKey(a, undefined, options)).toBe(generalNameToKey(b, undefined, options));
    });

    it.each([
        ["User@example.com", "user@example.com"],
        ["üser@example.com", "user@example.com"],
        ["user@bücher.example", "user@other.example"],
        ["user@faß.de", "user@fass.de"],
        ["user@bü\u00adcher.example", "user@xn--bcher-kva.example"],
        ["user@127.1", "user@127.0.0.1"],
        ["user@[127.0.0.1]", "user@[127.0.0.1]"],
    ])("does not match distinct or nonconforming cross-form values: %s / %s", (left, right) => {
        expect(compareGeneralName(smtp(left), rfc822(right), options)).toBe(false);
        expect(compareGeneralName(rfc822(right), smtp(left), options)).toBe(false);
    });

    it("documents cross-form key collisions between distinct SMTP values", () => {
        const a = smtp("user@EXAMPLE.com");
        const b = smtp("user@example.com");
        expect(compareGeneralName(a, b, options)).toBe(false);
        expect(generalNameToKey(a, options)).toBe(generalNameToKey(b, options));
    });

    it("documents cross-form key collisions between distinct rfc822Name values", () => {
        const a = rfc822("user@example.com");
        const b = rfc822("user@example.com.");
        expect(compareGeneralName(a, b, options)).toBe(false);
        expect(generalNameToKey(a, options)).toBe(generalNameToKey(b, options));
    });
});
