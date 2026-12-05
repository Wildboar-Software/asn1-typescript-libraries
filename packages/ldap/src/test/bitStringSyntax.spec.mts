import { ASN1Construction, ASN1TagClass, ASN1UniversalType, BERElement, type ASN1Element } from "@wildboar/asn1";
import { bitString as decodeWithContext } from "../lib/syntaxDecoders.mjs";
import { bitString as encodeWithContext } from "../lib/syntaxEncoders.mjs";

const decodeBitString = (value: Uint8Array | string) => decodeWithContext({}, value);
const encodeBitString = (value: ASN1Element) => encodeWithContext({}, value);

function bitStringElement(bits: number[]): BERElement {
    return new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.bitString,
        new Uint8ClampedArray(bits),
    );
}

describe("RFC 4517 Bit String syntax", () => {
    it.each([
        { text: "''B", bits: [] },
        { text: "'0'B", bits: [0] },
        { text: "'1'B", bits: [1] },
        { text: "'101'B", bits: [1, 0, 1] },
        { text: "'0101111101'B", bits: [0, 1, 0, 1, 1, 1, 1, 1, 0, 1] },
        { text: "'00000000'B", bits: [0, 0, 0, 0, 0, 0, 0, 0] },
        { text: "'111111111'B", bits: [1, 1, 1, 1, 1, 1, 1, 1, 1] },
    ])("decodes and encodes $text", ({ text, bits }) => {
        const decoded = decodeBitString(Buffer.from(text, "ascii"));
        expect(decoded.tagClass).toBe(ASN1TagClass.universal);
        expect(decoded.construction).toBe(ASN1Construction.primitive);
        expect(decoded.tagNumber).toBe(ASN1UniversalType.bitString);
        expect(Array.from(decoded.bitString)).toEqual(bits);
        expect(Buffer.from(encodeBitString(bitStringElement(bits))).toString("ascii")).toBe(text);
        expect(Buffer.from(encodeBitString(decoded)).toString("ascii")).toBe(text);
    });

    it.each(["''b", "'101'b"])("accepts the case-insensitive ABNF suffix in %s", (text) => {
        expect(Buffer.from(encodeBitString(decodeBitString(Buffer.from(text)))).toString("ascii"))
            .toBe(text.slice(0, -1) + "B");
    });

    it("produces the expected BER encoding, including an empty bit string", () => {
        expect(Array.from(decodeBitString(Buffer.from("''B")).toBytes())).toEqual([0x03, 0x01, 0x00]);
        expect(Array.from(decodeBitString(Buffer.from("'101'B")).toBytes())).toEqual([0x03, 0x02, 0x05, 0xa0]);
        expect(Array.from(decodeBitString(Buffer.from("'0101111101'B")).toBytes()))
            .toEqual([0x03, 0x03, 0x06, 0x5f, 0x40]);
    });

    it("round-trips bit lengths across several octet boundaries", () => {
        for (let length = 0; length <= 40; length++) {
            const bits = Array.from({ length }, (_, i) => (i % 3 === 0 ? 1 : 0));
            const encoded = encodeBitString(bitStringElement(bits));
            expect(Array.from(decodeBitString(encoded).bitString)).toEqual(bits);
            expect(Buffer.from(encoded).toString("ascii")).toBe(`'${bits.join("")}'B`);
        }
    });

    it("decodes only the bytes in a Uint8Array view", () => {
        const backing = Uint8Array.from(Buffer.from("prefix'101'Bsuffix"));
        const view = backing.subarray(6, 12);
        expect(Array.from(decodeBitString(view).bitString)).toEqual([1, 0, 1]);
    });

    it("encodes without changing the input element", () => {
        const element = bitStringElement([1, 0, 1, 0, 1, 1, 0, 1, 1]);
        const before = Array.from(element.toBytes());
        expect(Buffer.from(encodeBitString(element)).toString("ascii")).toBe("'101011011'B");
        expect(Array.from(element.toBytes())).toEqual(before);
        expect(Array.from(element.bitString)).toEqual([1, 0, 1, 0, 1, 1, 0, 1, 1]);
        expect(Buffer.from(encodeBitString(element)).toString("ascii")).toBe("'101011011'B");
    });

    it("encodes constructed BER bit strings", () => {
        const element = new BERElement();
        element.sequence = [
            bitStringElement([1, 0, 1, 0, 0, 1, 0, 1]),
            bitStringElement([1, 0, 1]),
        ];
        element.tagNumber = ASN1UniversalType.bitString;
        expect(Buffer.from(encodeBitString(element)).toString("ascii")).toBe("'10100101101'B");
    });

    it.each([
        "", "'", "''", "B", "101", "'101'", "101'B", "'101B", "\"101\"B",
        "'102'B", "'10 1'B", "'1\n0'B", "'1'0'B", "'0''B",
        "'10'Bextra", "'10'BB", "'10' B", "'10'C", " '01'B", "'01'B ",
        "'０'B",
    ])("rejects invalid Bit String syntax %j", (text) => {
        expect(() => decodeBitString(Buffer.from(text, "utf-8"))).toThrow();
    });

    it("rejects non-ASCII and NUL bytes inside the wrapper", () => {
        for (const byte of [0x00, 0x80, 0xb0, 0xff]) {
            expect(() => decodeBitString(Uint8Array.from([0x27, 0x30, byte, 0x27, 0x42]))).toThrow();
        }
    });
});
