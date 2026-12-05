import { ASN1Construction, ASN1TagClass, ASN1UniversalType, BERElement, type ASN1Element } from "@wildboar/asn1";
import { directoryString as decodeDirectoryWithContext, ia5String as decodeIA5WithContext } from "../lib/syntaxDecoders.mjs";
import { directoryString as encodeDirectoryWithContext, ia5String as encodeIA5WithContext } from "../lib/syntaxEncoders.mjs";

const decodeDirectoryString = (value: Uint8Array | string) => decodeDirectoryWithContext({}, value);
const decodeIA5String = (value: Uint8Array | string) => decodeIA5WithContext({}, value);
const encodeDirectoryString = (value: ASN1Element) => encodeDirectoryWithContext({}, value);
const encodeIA5String = (value: ASN1Element) => encodeIA5WithContext({}, value);

describe("RFC 4517 Directory String syntax", () => {
    it.each([
        "A",
        "hello",
        "é東京😀",
        "\0",
        "\uFEFF",
        "\uFEFFA",
        "\uFFFD",
        "\u0378", // Unassigned Unicode code point.
        "\uFFFF",
        String.fromCodePoint(0x10ffff), // Largest Unicode code point.
    ])("preserves a valid UTF-8 value %j", (text) => {
        const input = Buffer.from(text, "utf-8");
        const decoded = decodeDirectoryString(input);
        expect(decoded.tagClass).toBe(ASN1TagClass.universal);
        expect(decoded.construction).toBe(ASN1Construction.primitive);
        expect(decoded.tagNumber).toBe(ASN1UniversalType.utf8String);
        expect(decoded.utf8String).toBe(text);
        expect(Buffer.from(decoded.value)).toEqual(input);
        expect(Buffer.from(encodeDirectoryString(decoded))).toEqual(input);

        const wire = new BERElement();
        wire.fromBytes(decoded.toBytes());
        expect(Buffer.from(wire.value)).toEqual(input);
    });

    it("rejects an empty Directory String", () => {
        expect(() => decodeDirectoryString(new Uint8Array())).toThrow();
    });

    it.each([
        "ff", "80", "c0af", "e08080", "eda080", "f4908080",
        "c2", "e282", "c328", "41ff42",
    ])("rejects malformed UTF-8 bytes %s", (hex) => {
        expect(() => decodeDirectoryString(Buffer.from(hex, "hex"))).toThrow();
    });

    it("copies only the bytes in an input view", () => {
        const text = "\uFEFFé😀";
        const input = Buffer.from(text, "utf-8");
        const backing = Uint8Array.from(Buffer.concat([Buffer.from([0xff]), input, Buffer.from([0xff])]));
        const decoded = decodeDirectoryString(backing.subarray(1, backing.length - 1));
        backing.fill(0);
        expect(decoded.utf8String).toBe(text);
        expect(Buffer.from(decoded.value)).toEqual(input);
    });
});

describe("RFC 4517 IA5 String syntax", () => {
    it("accepts an empty IA5 String", () => {
        const decoded = decodeIA5String(new Uint8Array());
        expect(decoded.tagClass).toBe(ASN1TagClass.universal);
        expect(decoded.construction).toBe(ASN1Construction.primitive);
        expect(decoded.tagNumber).toBe(ASN1UniversalType.ia5String);
        expect(decoded.ia5String).toBe("");
        expect(Buffer.from(encodeIA5String(decoded))).toEqual(Buffer.alloc(0));
    });

    it("preserves every ASCII octet without transcoding", () => {
        const asciiCharacterCount = 128;
        const input = Uint8Array.from({ length: asciiCharacterCount }, (_, i) => i);
        const decoded = decodeIA5String(input);
        expect(Array.from(decoded.value)).toEqual(Array.from(input));
        expect(Array.from(encodeIA5String(decoded))).toEqual(Array.from(input));

        const wire = new BERElement();
        wire.fromBytes(decoded.toBytes());
        expect(Array.from(wire.value)).toEqual(Array.from(input));
    });

    it("rejects every non-ASCII octet", () => {
        const firstNonASCII = 0x80;
        const highestOctet = 0xff;
        for (let byte = firstNonASCII; byte <= highestOctet; byte++) {
            expect(() => decodeIA5String(Uint8Array.from([0x41, byte, 0x42]))).toThrow();
        }
    });

    it.each(["e9", "c3a9", "efbbbf", "ff"])("rejects non-IA5 bytes %s", (hex) => {
        expect(() => decodeIA5String(Buffer.from(hex, "hex"))).toThrow();
    });

    it("copies only the bytes in an input view", () => {
        const input = Buffer.from("abc\0xyz", "ascii");
        const backing = Uint8Array.from(Buffer.concat([Buffer.from([0xff]), input, Buffer.from([0xff])]));
        const decoded = decodeIA5String(backing.subarray(1, backing.length - 1));
        backing.fill(0);
        expect(Buffer.from(decoded.value)).toEqual(input);
    });
});
