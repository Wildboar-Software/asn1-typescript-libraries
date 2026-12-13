import {
    ASN1Construction, ASN1TagClass, ASN1UniversalType, BERElement,
    External, ObjectIdentifier,
} from "@wildboar/asn1";
import { BER, _encodeIA5String, _encodeOctetString, _encodeUTF8String } from "@wildboar/asn1/functional";
import { describe, expect, it } from "vitest";
import { compareGeneralName } from "./compareGeneralName.mjs";
import type { GeneralName } from "./GeneralName.ta.mjs";
import { generalNameToKey } from "./generalNameToKey.mjs";

const type = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.11");

function name(value: string): GeneralName {
    return { otherName: new External(type, undefined, undefined, _encodeIA5String(value, BER)) };
}

describe("BundleEID comparison", () => {
    it.each([
        ["DTN://EXAMPLE/a", "dtn://example/a", true],
        ["dtn://example/%7Euser", "dtn://EXAMPLE/~user", true],
        ["dtn://example/%2f", "dtn://example/%2F", true],
        ["dtn://example/a/../b", "dtn://example/b", true],
        ["dtn://example/a%2Fb", "dtn://example/a/b", false],
        ["dtn://example/Service", "dtn://example/service", false],
        ["dtn://127.1/", "dtn://127.0.0.1/", false],
        ["IPN:42.7", "ipn:0.42.7", true],
        ["ipn:12.42.7", "ipn:12.42.7", true],
        ["ipn:12.42.7", "ipn:13.42.7", false],
        ["ipn:42.7", "ipn:42.8", false],
        ["ipn:!.1", "ipn:0.4294967295.1", true],
        ["ipn:!.1", "ipn:1.4294967295.1", false],
        ["ipn:0.0", "ipn:0.0.0", true],
        ["dtn:none", "ipn:0.0", false],
        ["DTN:NONE", "dtn:none", true],
        ["dtn:none", "dtn://example/", false],
        ["ipn:042.7", "ipn:42.7", false],
        ["ipn:4294967296.7", "ipn:0.4294967296.7", false],
        ["dtn://example/ path", "dtn://example/path", false],
    ])("compares %s and %s", (left, right, expected) => {
        const a = name(left);
        const b = name(right);
        expect(compareGeneralName(a, b)).toBe(expected);
        expect(compareGeneralName(b, a)).toBe(expected);
        expect(generalNameToKey(a) === generalNameToKey(b)).toBe(expected);
    });

    it("compares constructed and primitive IA5Strings", () => {
        const value = new BERElement(ASN1TagClass.universal, ASN1Construction.constructed, ASN1UniversalType.ia5String);
        const encoder = new TextEncoder();
        value.sequence = [
            _encodeOctetString(encoder.encode("DTN://"), BER),
            _encodeOctetString(encoder.encode("EXAMPLE/"), BER),
        ];
        const a: GeneralName = { otherName: new External(type, undefined, undefined, value) };
        const b = name("dtn://example/");
        expect(compareGeneralName(a, b)).toBe(true);
        expect(generalNameToKey(a)).toBe(generalNameToKey(b));
    });

    it("rejects a different ASN.1 string type", () => {
        const value: GeneralName = { otherName: new External(type, undefined, undefined, _encodeUTF8String("ipn:42.7", BER)) };
        expect(compareGeneralName(value, value)).toBe(false);
        expect(() => generalNameToKey(value)).toThrow(SyntaxError);
    });
});
