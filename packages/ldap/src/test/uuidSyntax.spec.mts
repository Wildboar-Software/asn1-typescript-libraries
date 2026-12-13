import { ASN1Construction, ASN1TagClass, ASN1UniversalType, BERElement, CERElement, DERElement, type ASN1Element } from "@wildboar/asn1";
import { vi } from "vitest";
import { uuid as decodeWithContext } from "../lib/syntaxDecoders.mjs";
import { uuid as encodeWithContext } from "../lib/syntaxEncoders.mjs";

const decodeUUID = (value: Uint8Array | string) => decodeWithContext({}, value);
const encodeUUID = (value: ASN1Element) => encodeWithContext({}, value);

function octetString(bytes: Uint8Array): BERElement {
    return new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.octetString,
        bytes,
    );
}

describe("RFC 4530 UUID syntax", () => {
    it.each([
        { text: "597ae2f6-16a6-1027-98f4-d28b5365dc14", hex: "597ae2f616a6102798f4d28b5365dc14" },
        { text: "550E8400-E29B-41D4-A716-446655440000", hex: "550e8400e29b41d4a716446655440000" },
        { text: "aAbBcCdD-1122-3344-5566-778899AaBbCc", hex: "aabbccdd112233445566778899aabbcc" },
        { text: "00000000-0000-0000-0000-000000000000", hex: "00000000000000000000000000000000" },
        { text: "ffffffff-ffff-ffff-ffff-ffffffffffff", hex: "ffffffffffffffffffffffffffffffff" },
    ])("decodes and round-trips $text", ({ text, hex }) => {
        const decoded = decodeUUID(Buffer.from(text, "ascii"));
        expect(Buffer.isBuffer(encodeUUID(decoded))).toBe(true);
        expect(decoded.tagClass).toBe(ASN1TagClass.universal);
        expect(decoded.construction).toBe(ASN1Construction.primitive);
        expect(decoded.tagNumber).toBe(ASN1UniversalType.octetString);
        expect(Buffer.from(decoded.octetString).toString("hex")).toBe(hex);
        expect(Buffer.from(encodeUUID(decoded)).toString("ascii")).toBe(text.toLowerCase());

        const wire = new BERElement();
        wire.fromBytes(decoded.toBytes());
        expect(Buffer.from(encodeUUID(wire)).toString("ascii")).toBe(text.toLowerCase());
    });

    it("decodes only the bytes in a Uint8Array view", () => {
        const input = Buffer.from("597ae2f6-16a6-1027-98f4-d28b5365dc14");
        const backing = Buffer.concat([Buffer.from([0xff]), input, Buffer.from([0xff])]);
        const view = backing.subarray(1, backing.length - 1);
        expect(Buffer.from(decodeUUID(view).octetString).toString("hex"))
            .toBe("597ae2f616a6102798f4d28b5365dc14");
    });

    it.each([BERElement, DERElement, CERElement])("encodes primitive %s content without the getter", (Element) => {
        const element = new Element();
        element.tagClass = ASN1TagClass.context;
        element.tagNumber = 2;
        element.value = Uint8Array.from({ length: 16 }, (_, i) => i);
        Object.defineProperty(element, "octetString", {
            get: () => { throw new Error("unexpected decode"); },
        });
        expect(Buffer.from(encodeUUID(element)).toString("ascii")).toBe("00010203-0405-0607-0809-0a0b0c0d0e0f");
    });

    it("falls back to the OCTET STRING getter for unfamiliar elements", () => {
        const element = {
            construction: ASN1Construction.primitive,
            get octetString() { return new Uint8Array(16); },
        } as ASN1Element;
        expect(Buffer.from(encodeUUID(element)).toString("ascii")).toBe("00000000-0000-0000-0000-000000000000");
    });

    it("round-trips every possible octet", () => {
        for (let byte = 0; byte < 256; byte++) {
            const bytes = new Uint8Array(16).fill(byte);
            const text = Buffer.from(encodeUUID(octetString(bytes))).toString("ascii");
            expect(decodeUUID(text).value).toEqual(bytes);
        }
    });

    it.each([
        "", "abc", "597ae2f6-16a6-1027-98f4-d28b5365dc1",
        "597ae2f616a6102798f4d28b5365dc14",
        "597ae2f6_16a6_1027_98f4_d28b5365dc14",
        "597ae2f6--16a6-1027-98f4-d28b5365dc14",
        "597ae2f-616a6-1027-98f4-d28b5365dc14",
        "597ae2f6-16a6-1027-98f4-d28b5365dc14junk",
        "597ae2f6-16a6-1027-98f4-d28b5365dc14\n",
        " 597ae2f6-16a6-1027-98f4-d28b5365dc14",
        "{597ae2f6-16a6-1027-98f4-d28b5365dc14}",
        "urn:uuid:597ae2f6-16a6-1027-98f4-d28b5365dc14",
        "597ae2f6-16a6-1027-98f4-d28b5365dc1g",
        "597ae2f6-16a6-1027-98f4-d28b5365dc1\0",
    ])("rejects malformed UUID text %j", (text) => {
        expect(() => decodeUUID(Buffer.from(text, "utf-8"))).toThrow();
    });

    it("rejects high-bit variants at every text position", () => {
        const highBit = 0x80;
        const valid = Buffer.from("597ae2f6-16a6-1027-98f4-d28b5365dc14");
        for (let i = 0; i < valid.length; i++) {
            const invalid = Buffer.from(valid);
            invalid[i] |= highBit;
            expect(() => decodeUUID(invalid)).toThrow();
        }
    });

    it("rejects invalid ASCII and non-ASCII characters at every text position", () => {
        const valid = "597ae2f6-16a6-1027-98f4-d28b5365dc14";
        for (let i = 0; i < valid.length; i++) {
            for (const char of ["g", "\u0130", "\ud800"]) {
                expect(() => decodeUUID(valid.slice(0, i) + char + valid.slice(i + 1))).toThrow();
            }
        }
    });

    it.each([0, 1, 15, 17, 32, 65536])("rejects an ASN.1 UUID with %i octets", (length) => {
        expect(() => encodeUUID(octetString(new Uint8Array(length)))).toThrow();
    });

    it("encodes exactly the octets in an ASN.1 value view", () => {
        const hex = "597ae2f616a6102798f4d28b5365dc14";
        const backing = Buffer.concat([Buffer.from([0xff]), Buffer.from(hex, "hex"), Buffer.from([0xff])]);
        const value = octetString(new Uint8Array());
        value.value = backing.subarray(1, backing.length - 1);
        expect(Buffer.from(encodeUUID(value)).toString("ascii"))
            .toBe("597ae2f6-16a6-1027-98f4-d28b5365dc14");
    });

    it("validates the combined length of constructed OCTET STRINGs", () => {
        const value = new BERElement();
        value.sequence = [octetString(new Uint8Array(8)), octetString(new Uint8Array(8))];
        value.tagNumber = ASN1UniversalType.octetString;
        expect(Buffer.from(encodeUUID(value)).toString("ascii"))
            .toBe("00000000-0000-0000-0000-000000000000");

        value.sequence = [octetString(new Uint8Array(8)), octetString(new Uint8Array(9))];
        expect(() => encodeUUID(value)).toThrow();
    });
});
