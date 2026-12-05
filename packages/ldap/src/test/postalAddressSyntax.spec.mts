import { ASN1Construction, ASN1TagClass, ASN1UniversalType, BERElement, type ASN1Element } from "@wildboar/asn1";
import { postalAddress as decodeWithContext } from "../lib/syntaxDecoders.mjs";
import { postalAddress as encodeWithContext } from "../lib/syntaxEncoders.mjs";

const decodePostalAddress = (value: Uint8Array | string) => decodeWithContext({}, value);
const encodePostalAddress = (value: ASN1Element) => encodeWithContext({}, value);

function utf8Line(value: string): BERElement {
    return new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.utf8String,
        value,
    );
}

function postalAddress(lines: string[]): BERElement {
    return BERElement.fromSequence(lines.map(utf8Line));
}

function decodedLines(value: Uint8Array): string[] {
    return decodePostalAddress(value).sequence.map((line) => {
        expect(line.tagClass).toBe(ASN1TagClass.universal);
        expect(line.tagNumber).toBe(ASN1UniversalType.utf8String);
        return line.utf8String;
    });
}

describe("RFC 4517 Postal Address syntax", () => {
    it.each([
        { input: "1234 Main St.$Anytown, CA 12345$USA", lines: ["1234 Main St.", "Anytown, CA 12345", "USA"] },
        { input: String.raw`\241,000,000 Sweepstakes$PO Box 1000000$Anytown, CA 12345$USA`, lines: ["$1,000,000 Sweepstakes", "PO Box 1000000", "Anytown, CA 12345", "USA"] },
        { input: String.raw`a\24b$path\5Cname`, lines: ["a$b", "path\\name"] },
        { input: String.raw`\24$\5C`, lines: ["$", "\\"] },
        { input: String.raw`\5C24\24\5C5C`, lines: ["\\24$\\5C"] },
        { input: "\uFEFFMain St.$Town", lines: ["\uFEFFMain St.", "Town"] },
        { input: " café 😀 $\uFEFF東京 ", lines: [" café 😀 ", "\uFEFF東京 "] },
        { input: "line\0one$line\ntwo", lines: ["line\0one", "line\ntwo"] },
    ])("decodes and encodes postal address $input", ({ input, lines }) => {
        expect(decodedLines(Buffer.from(input, "utf-8"))).toEqual(lines);
        expect(Buffer.from(encodePostalAddress(postalAddress(lines))).toString("utf-8")).toBe(input);
        expect(decodedLines(encodePostalAddress(postalAddress(lines)))).toEqual(lines);
    });

    it("accepts lowercase hex letters but emits uppercase escapes", () => {
        const input = String.raw`path\5cname\24end`;
        expect(decodedLines(Buffer.from(input))).toEqual(["path\\name$end"]);
        expect(Buffer.from(encodePostalAddress(decodePostalAddress(Buffer.from(input)))).toString("utf-8"))
            .toBe(String.raw`path\5Cname\24end`);
    });

    it("preserves escaped lines across a BER round trip", () => {
        const input = String.raw`a\24b$path\5Cname`;
        const original = decodePostalAddress(Buffer.from(input));
        const wire = new BERElement();
        wire.fromBytes(original.toBytes());
        expect(Buffer.from(encodePostalAddress(wire)).toString("utf-8")).toBe(input);
    });

    it("decodes only the bytes in a Uint8Array view", () => {
        const value = Buffer.from(String.raw`a\24b$path\5Cname`);
        const backing = Buffer.concat([Buffer.from([0xff]), value, Buffer.from([0xff])]);
        expect(decodedLines(backing.subarray(1, backing.length - 1))).toEqual(["a$b", "path\\name"]);
    });

    it("supports more than six lines without imposing an implementation-specific limit", () => {
        const lines = Array.from({ length: 8 }, (_, i) => `line ${i + 1}`);
        expect(decodedLines(encodePostalAddress(postalAddress(lines)))).toEqual(lines);
    });

    it("handles many escapes without splitting into an intermediate array", () => {
        const encoded = String.raw`\5C`.repeat(8192);
        const lines = ["\\".repeat(8192)];
        expect(decodedLines(Buffer.from(encoded))).toEqual(lines);
        expect(Buffer.from(encodePostalAddress(postalAddress(lines))).toString("utf-8")).toBe(encoded);
        expect(() => decodePostalAddress(Buffer.from("\\".repeat(65536)))).toThrow();
    });

    it("round-trips every ASCII character in a single line", () => {
        const asciiCharacterCount = 128;
        const asciiCharacters = Array.from({ length: asciiCharacterCount }, (_, i) => String.fromCharCode(i)).join("");
        expect(decodedLines(encodePostalAddress(postalAddress([asciiCharacters])))).toEqual([asciiCharacters]);
    });

    it("encodes multiple ASN.1 DirectoryString alternatives", () => {
        const printable = new BERElement(
            ASN1TagClass.universal,
            ASN1Construction.primitive,
            ASN1UniversalType.printableString,
            "A B",
        );
        const bmp = new BERElement(
            ASN1TagClass.universal,
            ASN1Construction.primitive,
            ASN1UniversalType.bmpString,
        );
        bmp.bmpString = "é$\\Z";
        const encoded = encodePostalAddress(BERElement.fromSequence([printable, bmp]));
        expect(Buffer.from(encoded).toString("utf-8")).toBe(String.raw`A B$é\24\5CZ`);
        expect(decodedLines(encoded)).toEqual(["A B", "é$\\Z"]);
    });

    it.each([
        "", "$", "$line", "line$", "line$$next",
        "\\", "a\\", String.raw`a\2`, String.raw`a\5`,
        String.raw`a\00`, String.raw`a\2a`, String.raw`a\5d`, String.raw`a\$`,
        String.raw`a\\`, String.raw`a\24$`, String.raw`a$\5`,
    ])("rejects malformed escapes or empty lines in %j", (input) => {
        expect(() => decodePostalAddress(Buffer.from(input, "utf-8"))).toThrow();
    });

    it.each(["ff", "c0af", "e282", "eda080"])("rejects invalid UTF-8 bytes %s", (hex) => {
        expect(() => decodePostalAddress(Buffer.from(hex, "hex"))).toThrow();
    });

    it.each([
        { lines: [] },
        { lines: [""] },
        { lines: ["", "line"] },
        { lines: ["line", ""] },
        { lines: ["line", "", "next"] },
    ])("refuses to encode an empty address or line", ({ lines }) => {
        expect(() => encodePostalAddress(postalAddress(lines))).toThrow();
    });
});
