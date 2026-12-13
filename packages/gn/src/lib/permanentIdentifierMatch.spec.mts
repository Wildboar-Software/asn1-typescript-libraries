import {
    ASN1Construction,
    ASN1TagClass,
    ASN1UniversalType,
    BERElement,
    External,
    ObjectIdentifier,
    type ASN1Element,
} from "@wildboar/asn1";
import {
    BER, _encodeObjectIdentifier, _encodeOctetString, _encodePrintableString,
    _encodeSequence, _encodeUTF8String,
} from "@wildboar/asn1/functional";
import { AttributeTypeAndValue, type Name } from "@wildboar/dn";
import { describe, expect, it } from "vitest";
import { compareGeneralName } from "./compareGeneralName.mjs";
import type { GeneralName } from "./GeneralName.ta.mjs";
import { generalNameToKey } from "./generalNameToKey.mjs";

const type = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.3");
const serial = ObjectIdentifier.fromString("2.5.4.5");
const commonName = ObjectIdentifier.fromString("2.5.4.3");
const assigner = ObjectIdentifier.fromString("1.2.3");
const otherAssigner = ObjectIdentifier.fromString("1.2.4");

function permanent(identifier?: string, authority?: ObjectIdentifier): GeneralName {
    const fields: ASN1Element[] = [];
    if (identifier !== undefined) fields.push(_encodeUTF8String(identifier, BER));
    if (authority !== undefined) fields.push(_encodeObjectIdentifier(authority, BER));
    return { otherName: new External(type, undefined, undefined, _encodeSequence(fields, BER)) };
}

function atav(id: ObjectIdentifier, value: string): AttributeTypeAndValue {
    return new AttributeTypeAndValue(id, _encodePrintableString(value, BER));
}

function issuer(value: string): Name {
    return { rdnSequence: [[atav(commonName, value)]] };
}

function subject(...rdns: AttributeTypeAndValue[][]): Name {
    return { rdnSequence: rdns };
}

describe("PermanentIdentifier comparison", () => {
    it("compares explicit assigner and identifier by OID and exact Unicode", () => {
        const a = permanent("Alice-é", assigner);
        const b = permanent("Alice-é", assigner);
        expect(compareGeneralName(a, b)).toBe(true);
        expect(generalNameToKey(a)).toBe(generalNameToKey(b));
        expect(compareGeneralName(a, permanent("alice-é", assigner))).toBe(false);
        expect(compareGeneralName(a, permanent("Alice-e\u0301", assigner))).toBe(false);
        expect(compareGeneralName(a, permanent("Alice-é", otherAssigner))).toBe(false);
        expect(compareGeneralName(permanent("", assigner), permanent("", assigner))).toBe(true);
        expect(compareGeneralName(permanent("\ufeffA", assigner), permanent("A", assigner))).toBe(false);
    });

    it("compares issuer names when the assigner is absent", () => {
        const a = permanent("ABC");
        const b = permanent("ABC");
        expect(compareGeneralName(a, b)).toBe(false);
        expect(compareGeneralName(a, b, {
            permanentIdentifier: { left: { issuer: issuer("CA") }, right: { issuer: issuer("ca") } },
        })).toBe(true);
        expect(compareGeneralName(a, b, undefined, {
            permanentIdentifier: { left: { issuer: issuer("CA") }, right: { issuer: issuer("CA") } },
        })).toBe(true);
        expect(compareGeneralName(a, b, {
            permanentIdentifier: { left: { issuer: issuer("CA") }, right: { issuer: issuer("Other") } },
        })).toBe(false);
        expect(compareGeneralName(a, permanent("abc"), {
            permanentIdentifier: { left: { issuer: issuer("CA") }, right: { issuer: issuer("CA") } },
        })).toBe(false);
        expect(() => generalNameToKey(a)).toThrow(SyntaxError);
    });

    it("accepts the existing matcher callback alongside options", () => {
        const context = {
            permanentIdentifier: { left: { issuer: issuer("CA") }, right: { issuer: issuer("OTHER") } },
        };
        expect(compareGeneralName(permanent("id"), permanent("id"), () => () => true, context)).toBe(true);
        expect(compareGeneralName(permanent("id"), permanent("id"), () => () => undefined, context)).toBe(false);
    });

    it("uses the deepest subject serial and caseIgnoreMatch when both fields are absent", () => {
        const left = subject([atav(serial, "outer")], [atav(commonName, "leaf"), atav(serial, " AB  123 ")]);
        const right = subject([atav(serial, "different")], [atav(serial, "ab 123")]);
        const options = {
            permanentIdentifier: {
                left: { issuer: issuer("CA"), subject: left },
                right: { issuer: issuer("ca"), subject: right },
            },
        };
        expect(compareGeneralName(permanent(), permanent(), options)).toBe(true);
        expect(compareGeneralName(permanent(), permanent(), {
            permanentIdentifier: {
                left: { subject: left },
                right: { subject: right },
            },
        })).toBe(false);
        expect(compareGeneralName(permanent(), permanent(), {
            permanentIdentifier: { left: options.permanentIdentifier.right, right: options.permanentIdentifier.left },
        })).toBe(true);
        expect(compareGeneralName(permanent(), permanent(), {
            permanentIdentifier: { left: options.permanentIdentifier.left, right: { issuer: issuer("CA"), subject: subject([atav(serial, "other")]) } },
        })).toBe(false);
    });

    it("matches assigner-only identifiers using subject serials without issuer context", () => {
        const options = {
            permanentIdentifier: {
                left: { subject: subject([atav(serial, " ABC ")]) },
                right: { subject: subject([atav(serial, "abc")]) },
            },
        };
        expect(compareGeneralName(permanent(undefined, assigner), permanent(undefined, assigner), options)).toBe(true);
        expect(compareGeneralName(permanent(undefined, assigner), permanent(undefined, otherAssigner), options)).toBe(false);
        expect(() => generalNameToKey(permanent(undefined, assigner))).toThrow(SyntaxError);
    });

    it("rejects missing or ambiguous subject serials", () => {
        const a = permanent(undefined, assigner);
        const present = { subject: subject([atav(serial, "123")]) };
        const absent = { subject: subject([atav(commonName, "leaf")]) };
        const ambiguous = { subject: subject([atav(serial, "123"), atav(serial, "456")]) };
        const wrongSyntax = {
            subject: subject(
                [atav(serial, "123")],
                [new AttributeTypeAndValue(serial, _encodeUTF8String("123", BER))],
            ),
        };
        for (const left of [{}, absent, ambiguous, wrongSyntax]) {
            expect(compareGeneralName(a, a, { permanentIdentifier: { left, right: present } })).toBe(false);
        }
    });

    it("matches mixed explicit and subject-serial identifiers in both directions", () => {
        const context = {
            permanentIdentifier: {
                left: { issuer: issuer("CA") },
                right: { issuer: issuer("ca"), subject: subject([atav(serial, "outer")], [atav(serial, "ABC")]) },
            },
        };
        const reversed = { permanentIdentifier: { left: context.permanentIdentifier.right, right: context.permanentIdentifier.left } };
        for (const authority of [undefined, assigner]) {
            const explicit = permanent("ABC", authority);
            const implicit = permanent(undefined, authority);
            expect(compareGeneralName(explicit, implicit, context)).toBe(true);
            expect(compareGeneralName(implicit, explicit, reversed)).toBe(true);
            expect(compareGeneralName(permanent("abc", authority), implicit, context)).toBe(false);
            expect(compareGeneralName(explicit, implicit)).toBe(false);
            expect(() => generalNameToKey(implicit)).toThrow(SyntaxError);
        }
        expect(compareGeneralName(permanent("ABC", assigner), permanent(undefined, assigner), {
            permanentIdentifier: { right: { subject: subject([atav(serial, "ABC")]) } },
        })).toBe(true);
        const spaced = {
            permanentIdentifier: { right: { subject: subject([atav(serial, " ABC ")]) } },
        };
        expect(compareGeneralName(permanent(" ABC ", assigner), permanent(undefined, assigner), spaced)).toBe(true);
        expect(compareGeneralName(permanent("ABC", assigner), permanent(undefined, assigner), spaced)).toBe(false);
    });

    it("requires the missing identifier's own subject and a matching namespace", () => {
        const context = {
            permanentIdentifier: {
                left: { issuer: issuer("CA"), subject: subject([atav(serial, "ABC")]) },
                right: { issuer: issuer("CA") },
            },
        };
        expect(compareGeneralName(permanent("ABC"), permanent(), context)).toBe(false);
        expect(compareGeneralName(permanent("ABC", assigner), permanent(undefined, otherAssigner), context)).toBe(false);
        expect(compareGeneralName(permanent("ABC"), permanent("ABC", assigner), context)).toBe(false);
        expect(compareGeneralName(permanent("ABC"), permanent(), {
            permanentIdentifier: {
                left: { issuer: issuer("CA") },
                right: { issuer: issuer("OTHER"), subject: subject([atav(serial, "ABC")]) },
            },
        })).toBe(false);
    });

    it("compares a constructed BER identifier with its primitive form", () => {
        const value = new BERElement(ASN1TagClass.universal, ASN1Construction.constructed, ASN1UniversalType.utf8String);
        value.sequence = [_encodeOctetString(Uint8Array.of(0xc3), BER), _encodeOctetString(Uint8Array.of(0xa9), BER)];
        const constructed: GeneralName = {
            otherName: new External(type, undefined, undefined, _encodeSequence([value, _encodeObjectIdentifier(assigner, BER)], BER)),
        };
        const primitive = permanent("é", assigner);
        expect(compareGeneralName(constructed, primitive)).toBe(true);
        expect(generalNameToKey(constructed)).toBe(generalNameToKey(primitive));
    });

    it("checks structure, uses decoder UTF-8 behavior, and propagates decoding errors", () => {
        const badUTF8 = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.utf8String);
        badUTF8.value = Uint8Array.of(0xff);
        const badOID = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.objectIdentifier);
        badOID.value = Uint8Array.of(0x80);
        const invalid = [
            _encodeUTF8String("id", BER),
            _encodeSequence([_encodeObjectIdentifier(assigner, BER), _encodeUTF8String("id", BER)], BER),
            _encodeSequence([_encodeUTF8String("id", BER), _encodeUTF8String("other", BER)], BER),
        ];
        for (const value of invalid) {
            const name: GeneralName = { otherName: new External(type, undefined, undefined, value) };
            expect(compareGeneralName(name, name)).toBe(false);
            expect(() => generalNameToKey(name)).toThrow(SyntaxError);
        }
        const malformedUTF8: GeneralName = { otherName: new External(type, undefined, undefined,
            _encodeSequence([badUTF8, _encodeObjectIdentifier(assigner, BER)], BER)) };
        expect(compareGeneralName(malformedUTF8, permanent("\uFFFD", assigner))).toBe(true);
        expect(generalNameToKey(malformedUTF8)).toBe(generalNameToKey(permanent("\uFFFD", assigner)));
        const malformedOID: GeneralName = { otherName: new External(type, undefined, undefined,
            _encodeSequence([_encodeUTF8String("id", BER), badOID], BER)) };
        expect(() => compareGeneralName(malformedOID, malformedOID)).toThrow();
        expect(() => generalNameToKey(malformedOID)).toThrow();
    });
});
