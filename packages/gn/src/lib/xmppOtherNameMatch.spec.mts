import {
    ASN1Construction,
    ASN1TagClass,
    ASN1UniversalType,
    BERElement,
    DERElement,
    External,
    ObjectIdentifier,
} from "@wildboar/asn1";
import { BER, _encodeIA5String, _encodeOctetString, _encodeUTF8String } from "@wildboar/asn1/functional";
import { describe, expect, it } from "vitest";
import { compareGeneralName } from "./compareGeneralName.mjs";
import type { GeneralName } from "./GeneralName.ta.mjs";
import { generalNameToKey } from "./generalNameToKey.mjs";

const xmpp = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.5");
const unknown = ObjectIdentifier.fromString("1.2.3");

function name(text: string): GeneralName {
    return { otherName: new External(xmpp, undefined, undefined, _encodeUTF8String(text, BER)) };
}

function expectMatch(a: GeneralName, b: GeneralName, matches: boolean): void {
    expect(compareGeneralName(a, b)).toBe(matches);
    expect(compareGeneralName(b, a)).toBe(matches);
    expect(generalNameToKey(a) === generalNameToKey(b)).toBe(matches);
}

describe("XmppAddr otherName matching", () => {
    it.each([
        ["User@EXAMPLE.COM/Desk", "user@example.com/Desk"],
        ["Straße@Example.com/cafe\u0301", "STRASSE@example.COM/café"],
        ["EXAMPLE.COM", "example.com"],
        ["User@XN--BCHER-KVA.example/Desk", "user@xn--bcher-kva.EXAMPLE/Desk"],
        ["User@BÜCHER.Example/Desk", "user@xn--bcher-kva.example/Desk"],
        ["user@faß.de", "USER@xn--fa-hia.de"],
        ["user@ＥＸＡＭＰＬＥ。ＣＯＭ．", "USER@example.com"],
        ["example.com.", "EXAMPLE.COM"],
        ["user@example.com/part@host/next", "USER@EXAMPLE.COM/part@host/next"],
    ])("matches prepared XMPP addresses %s and %s", (a, b) => {
        expectMatch(name(a), name(b), true);
    });

    it.each([
        ["user@example.com/Desk", "USER@EXAMPLE.COM/desk"],
        ["user@example.com", "user@example.com/Desk"],
        ["user@example.com", "example.com"],
        ["user@example.com", "user@example.net"],
        ["user@faß.de", "user@fass.de"],
        ["user@127.1", "user@127.0.0.1"],
        ["user@0x7f.1", "user@127.0.0.1"],
        ["user@example.com/part@host/next", "user@example.com/part@host/NEXT"],
    ])("keeps distinct XMPP addresses %s and %s apart", (a, b) => {
        expectMatch(name(a), name(b), false);
    });

    it.each([
        "", "@example.com", "user@", "example.com/", "a@b@example.com",
        "\ufeffexample.com", "\uE000@example.com", "user@example.com/\uE000",
        "\u00ad@example.com", "user@example.com/\u00ad",
    ])("does not match an unpreparable or structurally incomplete address %j", (text) => {
        const value = name(text);
        expect(compareGeneralName(value, value)).toBe(false);
        expect(() => generalNameToKey(value)).toThrow(SyntaxError);
    });

    it.each([
        "user@exa%6dple.com", "user@example.com:443", "user@example.com?query",
        "user@example.com#fragment", "user@example.com\\path", "user@exa\tmple.com",
        "user@example％2ecom", "user@example．com：443", "user@example.com／path",
        "user@xn--.example",
    ])("rejects unsafe domain syntax %j", (text) => {
        const value = name(text);
        expect(compareGeneralName(value, value)).toBe(false);
        expect(() => generalNameToKey(value)).toThrow(SyntaxError);
    });

    it("rejects unpreparable values and propagates malformed BER errors", () => {
        const badUTF8 = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.utf8String);
        badUTF8.value = Uint8Array.of(0xff);
        const badTag = _encodeIA5String("user@example.com", BER);
        const badFragment = new BERElement(ASN1TagClass.universal, ASN1Construction.constructed, ASN1UniversalType.utf8String);
        badFragment.sequence = [_encodeUTF8String("user@example.com", BER)];
        const badDER = new DERElement(ASN1TagClass.universal, ASN1Construction.constructed, ASN1UniversalType.utf8String);
        badDER.sequence = [_encodeOctetString(new TextEncoder().encode("user@example.com"), BER)];
        for (const el of [badUTF8, badTag, badDER]) {
            const value: GeneralName = { otherName: new External(xmpp, undefined, undefined, el) };
            expect(compareGeneralName(value, value)).toBe(false);
            expect(() => generalNameToKey(value)).toThrow(SyntaxError);
        }
        const malformed: GeneralName = { otherName: new External(xmpp, undefined, undefined, badFragment) };
        expect(() => compareGeneralName(malformed, malformed)).toThrow();
        expect(() => generalNameToKey(malformed)).toThrow();
    });

    it("compares constructed BER UTF8String values by prepared content", () => {
        const bytes = new TextEncoder().encode("Straße@EXAMPLE.COM/Desk");
        const constructed = new BERElement(ASN1TagClass.universal, ASN1Construction.constructed, ASN1UniversalType.utf8String);
        constructed.sequence = [_encodeOctetString(bytes.subarray(0, 5), BER), _encodeOctetString(bytes.subarray(5), BER)];
        const value: GeneralName = { otherName: new External(xmpp, undefined, undefined, constructed) };
        expectMatch(value, name("STRASSE@example.com/Desk"), true);
    });

    it("keeps other OIDs on the existing opaque element comparison", () => {
        const a: GeneralName = { otherName: new External(unknown, undefined, undefined, _encodeUTF8String("USER@EXAMPLE.COM", BER)) };
        const b: GeneralName = { otherName: new External(unknown, undefined, undefined, _encodeUTF8String("user@example.com", BER)) };
        expectMatch(a, b, false);
        expectMatch(a, a, true);
        const otherType: GeneralName = { otherName: new External(unknown, undefined, undefined, _encodeUTF8String("user@example.com", BER)) };
        expectMatch(name("user@example.com"), otherType, false);
    });
});
