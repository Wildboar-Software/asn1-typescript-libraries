import {
    ASN1Construction, ASN1TagClass, ASN1UniversalType, BERElement,
    External, ObjectIdentifier,
} from "@wildboar/asn1";
import { BER, _encodeIA5String, _encodeOctetString, _encodeUTF8String } from "@wildboar/asn1/functional";
import { describe, expect, it } from "vitest";
import { compareGeneralName } from "./compareGeneralName.mjs";
import type { GeneralName } from "./GeneralName.ta.mjs";
import { generalNameToKey } from "./generalNameToKey.mjs";

describe("exact string otherName comparison", () => {
    it.each([
        ["UPN", "1.3.6.1.4.1.311.20.2.3", _encodeUTF8String, ASN1UniversalType.utf8String],
        ["NAIRealm", "1.3.6.1.5.5.7.8.8", _encodeUTF8String, ASN1UniversalType.utf8String],
        ["AcpNodeName", "1.3.6.1.5.5.7.8.10", _encodeIA5String, ASN1UniversalType.ia5String],
        ["BundleEID", "1.3.6.1.5.5.7.8.11", _encodeIA5String, ASN1UniversalType.ia5String],
    ])("%s compares decoded strings exactly", (_label, oid, encode, tag) => {
        const type = ObjectIdentifier.fromString(oid);
        const name = (value: string): GeneralName => ({
            otherName: new External(type, undefined, undefined, encode(value, BER)),
        });
        const a = name("Foo.example");
        const same = name("Foo.example");
        const different = name("foo.example");
        expect(compareGeneralName(a, same)).toBe(true);
        expect(compareGeneralName(a, different)).toBe(false);
        expect(generalNameToKey(a)).toBe(generalNameToKey(same));
        expect(generalNameToKey(a)).not.toBe(generalNameToKey(different));

        const constructed = new BERElement(ASN1TagClass.universal, ASN1Construction.constructed, tag);
        constructed.sequence = [
            _encodeOctetString(new TextEncoder().encode("Foo."), BER),
            _encodeOctetString(new TextEncoder().encode("example"), BER),
        ];
        const fragmented: GeneralName = { otherName: new External(type, undefined, undefined, constructed) };
        expect(compareGeneralName(a, fragmented)).toBe(true);
        expect(generalNameToKey(a)).toBe(generalNameToKey(fragmented));

        const wrongTag = tag === ASN1UniversalType.utf8String ? _encodeIA5String : _encodeUTF8String;
        const invalid: GeneralName = { otherName: new External(type, undefined, undefined, wrongTag("Foo.example", BER)) };
        expect(compareGeneralName(invalid, invalid)).toBe(false);
        expect(() => generalNameToKey(invalid)).toThrow(SyntaxError);
    });

    it("keeps different otherName types distinct", () => {
        const a: GeneralName = { otherName: new External(
            ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.10"), undefined, undefined, _encodeIA5String("same", BER),
        ) };
        const b: GeneralName = { otherName: new External(
            ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.11"), undefined, undefined, _encodeIA5String("same", BER),
        ) };
        expect(compareGeneralName(a, b)).toBe(false);
        expect(generalNameToKey(a)).not.toBe(generalNameToKey(b));
    });

    it("uses the UTF-8 decoder's replacement behavior for malformed input", () => {
        const type = ObjectIdentifier.fromString("1.3.6.1.4.1.311.20.2.3");
        const bad = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.utf8String);
        bad.value = Uint8Array.of(0xff);
        const a: GeneralName = { otherName: new External(type, undefined, undefined, bad) };
        const b: GeneralName = { otherName: new External(type, undefined, undefined, _encodeUTF8String("\uFFFD", BER)) };
        expect(compareGeneralName(a, b)).toBe(true);
        expect(generalNameToKey(a)).toBe(generalNameToKey(b));
    });
});
