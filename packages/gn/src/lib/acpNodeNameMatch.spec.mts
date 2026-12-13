import {
    ASN1Construction, ASN1TagClass, ASN1UniversalType, BERElement,
    External, ObjectIdentifier,
} from "@wildboar/asn1";
import { BER, _encodeIA5String, _encodeOctetString, _encodeUTF8String } from "@wildboar/asn1/functional";
import { describe, expect, it } from "vitest";
import { compareGeneralName } from "./compareGeneralName.mjs";
import type { GeneralName } from "./GeneralName.ta.mjs";
import { generalNameToKey } from "./generalNameToKey.mjs";

const type = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.10");
const address = "fd89b714f3db00000200000064000000";

function name(text: string): GeneralName {
    return { otherName: new External(type, undefined, undefined, _encodeIA5String(text, BER)) };
}

describe("AcpNodeName comparison", () => {
    it.each([
        [`${address}+Area51.Research@ACP.Example.COM`, `${address.toUpperCase()}+area51.research@acp.example.com`, true],
        [`${address}@Example.COM`, `${address}+@example.com`, true],
        ["@EXAMPLE.COM", "@example.com", true],
        ["0@EXAMPLE.COM", "0@example.com", true],
        [`${address}++Ext@EXAMPLE.COM`, `${address}++Ext@example.com`, true],
        [`${address}+Area+Ext@EXAMPLE.COM`, `${address}+area+ext@example.com`, false],
        [`${address}+area@example.com`, `${address}+other@example.com`, false],
        [`${address}@example.com`, `${address}@other.example`, false],
        [`${address}@example.com`, `0@example.com`, false],
        ["0@example.com", "@example.com", false],
        ["0@example.com", "0@example.com.", false],
        ["not-an-address@example.com", "NOT-AN-ADDRESS@example.com", false],
        ["Not-a-name", "not-a-name", false],
        ["0@a@EXAMPLE.COM", "0@a@example.com", false],
    ])("compares %s and %s", (left, right, expected) => {
        const a = name(left);
        const b = name(right);
        expect(compareGeneralName(a, b)).toBe(expected);
        expect(compareGeneralName(b, a)).toBe(expected);
        expect(generalNameToKey(a) === generalNameToKey(b)).toBe(expected);
    });

    it("compares constructed IA5String content with primitive content", () => {
        const constructed = new BERElement(ASN1TagClass.universal, ASN1Construction.constructed, ASN1UniversalType.ia5String);
        const encoder = new TextEncoder();
        constructed.sequence = [
            _encodeOctetString(encoder.encode(address.toUpperCase()), BER),
            _encodeOctetString(encoder.encode("@EXAMPLE.COM"), BER),
        ];
        const a: GeneralName = { otherName: new External(type, undefined, undefined, constructed) };
        const b = name(`${address}@example.com`);
        expect(compareGeneralName(a, b)).toBe(true);
        expect(generalNameToKey(a)).toBe(generalNameToKey(b));
    });

    it("rejects another ASN.1 string type", () => {
        const value: GeneralName = { otherName: new External(type, undefined, undefined, _encodeUTF8String("0@example.com", BER)) };
        expect(compareGeneralName(value, value)).toBe(false);
        expect(() => generalNameToKey(value)).toThrow(SyntaxError);
    });
});
