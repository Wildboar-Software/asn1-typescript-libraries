import { ASN1Construction, ASN1TagClass, ASN1UniversalType, BERElement, type ASN1Element } from "@wildboar/asn1";
import { integer as decodeWithContext } from "../lib/syntaxDecoders.mjs";
import { integer as encodeWithContext } from "../lib/syntaxEncoders.mjs";

const decodeInteger = (value: Uint8Array | string) => decodeWithContext({}, value);
const encodeInteger = (value: ASN1Element) => encodeWithContext({}, value);

describe("RFC 4517 Integer syntax", () => {
    it.each([
        "0", "1", "-1", "127", "128", "255", "256", "-128", "-129", "-256",
        "2147483647", "-2147483648", "9007199254740991", "9007199254740992",
        "9007199254740993", "-9007199254740991", "-9007199254740992",
        "-9007199254740993", "9223372036854775808", "-9223372036854775809",
        "340282366920938463463374607431768211456",
        "-340282366920938463463374607431768211456",
    ])("decodes and round-trips %s", (text) => {
        const decoded = decodeInteger(Buffer.from(text, "ascii"));
        expect(decoded.tagClass).toBe(ASN1TagClass.universal);
        expect(decoded.construction).toBe(ASN1Construction.primitive);
        expect(decoded.tagNumber).toBe(ASN1UniversalType.integer);
        expect(BigInt(decoded.integer)).toBe(BigInt(text));
        expect(Buffer.from(encodeInteger(decoded)).toString("ascii")).toBe(text);

        const wire = new BERElement();
        wire.fromBytes(decoded.toBytes());
        expect(BigInt(wire.integer)).toBe(BigInt(text));
        expect(Buffer.from(encodeInteger(wire)).toString("ascii")).toBe(text);
    });

    it("preserves small integers as numbers and large integers exactly", () => {
        expect(decodeInteger(Buffer.from("42")).integer).toBe(42);
        expect(decodeInteger(Buffer.from("9007199254740993")).integer).toBe(9007199254740993n);
        expect(decodeInteger(Buffer.from("-9007199254740993")).integer).toBe(-9007199254740993n);
    });

    it.each([
        { text: "0", ber: "020100" },
        { text: "127", ber: "02017f" },
        { text: "128", ber: "02020080" },
        { text: "255", ber: "020200ff" },
        { text: "256", ber: "02020100" },
        { text: "-1", ber: "0201ff" },
        { text: "-128", ber: "020180" },
        { text: "-129", ber: "0202ff7f" },
    ])("encodes $text as a minimal BER INTEGER", ({ text, ber }) => {
        expect(Buffer.from(decodeInteger(Buffer.from(text)).toBytes()).toString("hex")).toBe(ber);
    });

    it("round-trips an integer with 1024 decimal digits", () => {
        const text = "9".repeat(1024);
        expect(Buffer.from(encodeInteger(decodeInteger(Buffer.from(text)))).toString("ascii")).toBe(text);
        const negative = `-${text}`;
        expect(Buffer.from(encodeInteger(decodeInteger(Buffer.from(negative)))).toString("ascii")).toBe(negative);
    });

    it("decodes only the bytes in a Uint8Array view", () => {
        const text = "-9007199254740993";
        const backing = Buffer.concat([Buffer.from([0xff]), Buffer.from(text), Buffer.from([0xff])]);
        const value = backing.subarray(1, backing.length - 1);
        expect(decodeInteger(value).integer).toBe(-9007199254740993n);
    });

    it.each([
        "", "-", "+5", "+0", "-0", "-00", "00", "05", "-01",
        "5junk", " 5", "5 ", "5\n", "5\r\n", "5\t",
        "--1", "+-1", "-+1", "1-1", "1.0", "1e3", "0x10", "1_0",
        "0\0", "٥", "５", "12\u200b", "Infinity",
    ])("rejects invalid integer syntax %j", (text) => {
        expect(() => decodeInteger(Buffer.from(text, "utf-8"))).toThrow();
    });

    it.each(["b5", "b1b2", "ad31", "31ff", "ff"])(
        "rejects non-ASCII integer octets %s",
        (hex) => {
            expect(() => decodeInteger(Buffer.from(hex, "hex"))).toThrow();
        },
    );
});
