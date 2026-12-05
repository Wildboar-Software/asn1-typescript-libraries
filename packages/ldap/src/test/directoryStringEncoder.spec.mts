import { ASN1Construction, ASN1TagClass, ASN1UniversalType, BERElement } from "@wildboar/asn1";
import { directoryString as decodeDirectoryString, postalAddress as decodePostalAddress } from "../lib/syntaxDecoders.mjs";
import { directoryString as encodeDirectoryString, directoryStringToString, postalAddress as encodePostalAddress } from "../lib/syntaxEncoders.mjs";

const desc = { descriptor: "cn" };

function teletex(bytes: Uint8Array): BERElement {
    const value = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.teletexString);
    value.teletexString = bytes;
    return value;
}

describe("Directory String encoding", () => {
    it.each([
        { hex: "e9", text: "é", utf8: "c3a9" },
        { hex: "80a0ff", text: "\u0080\u00a0ÿ", utf8: "c280c2a0c3bf" },
        { hex: "48656c6c6f", text: "Hello", utf8: "48656c6c6f" },
        { hex: "efbbbf", text: "ï»¿", utf8: "c3afc2bbc2bf" },
    ])("transcodes Teletex octets $hex using the existing mapping", ({ hex, text, utf8 }) => {
        const value = teletex(Buffer.from(hex, "hex"));
        const before = Buffer.from(value.toBytes());
        const encoded = encodeDirectoryString(desc, value);
        expect(directoryStringToString(value)).toBe(text);
        expect(Buffer.from(encoded).toString("hex")).toBe(utf8);
        expect(new TextDecoder("utf-8", { fatal: true }).decode(encoded)).toBe(text);
        expect(decodeDirectoryString(desc, encoded).utf8String).toBe(text);
        expect(Buffer.from(value.toBytes())).toEqual(before);
    });

    it("transcodes all Teletex octets consistently with the string helper", () => {
        const octetCount = 256;
        const bytes = Uint8Array.from({ length: octetCount }, (_, i) => i);
        const value = teletex(bytes);
        const expected = Buffer.from(bytes).toString("latin1");
        const encoded = encodeDirectoryString(desc, value);
        expect(directoryStringToString(value)).toBe(expected);
        expect(Buffer.from(encoded)).toEqual(Buffer.from(expected, "utf-8"));
        expect(decodeDirectoryString(desc, encoded).utf8String).toBe(expected);
    });

    it("returns owned bytes without modifying or aliasing the source", () => {
        const value = teletex(Buffer.from("e941", "hex"));
        const before = Buffer.from(value.value);
        const encoded = encodeDirectoryString(desc, value);
        encoded.fill(0);
        expect(Buffer.from(value.value)).toEqual(before);
        expect(Buffer.from(encodeDirectoryString(desc, value)).toString("utf-8")).toBe("éA");
    });

    it("honors a TeletexString view and ignores adjacent bytes", () => {
        const backing = Buffer.from("ffe941ff", "hex");
        const value = teletex(new Uint8Array());
        value.value = backing.subarray(1, -1);
        expect(Buffer.from(encodeDirectoryString(desc, value)).toString("utf-8")).toBe("éA");
        expect(backing.toString("hex")).toBe("ffe941ff");
    });

    it("continues encoding other DirectoryString alternatives as UTF-8", () => {
        const printable = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.printableString);
        printable.printableString = "Hello 123";
        const utf8 = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.utf8String);
        utf8.utf8String = "é😀";
        const bmp = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.bmpString);
        bmp.bmpString = "é東京";
        const universal = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.universalString);
        universal.universalString = "é😀";
        for (const value of [printable, utf8, bmp, universal]) {
            const before = Buffer.from(value.toBytes());
            const encoded = encodeDirectoryString(desc, value);
            expect(Buffer.from(encoded)).toEqual(Buffer.from(directoryStringToString(value), "utf-8"));
            encoded.fill(0);
            expect(Buffer.from(value.toBytes())).toEqual(before);
        }
    });

    it("uses the same mapping when encoding Postal Address lines", () => {
        const line = teletex(Buffer.from("e9245c", "hex"));
        const value = BERElement.fromSequence([line]);
        const encoded = encodePostalAddress(desc, value);
        expect(Buffer.from(encoded).toString("utf-8")).toBe(String.raw`é\24\5C`);
        expect(decodePostalAddress(desc, encoded).sequence[0].utf8String).toBe("é$\\");
    });

    it("rejects unsupported DirectoryString tags", () => {
        const wrongType = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.octetString);
        const wrongClass = new BERElement(ASN1TagClass.context, ASN1Construction.primitive, ASN1UniversalType.utf8String);
        expect(() => encodeDirectoryString(desc, wrongType)).toThrow();
        expect(() => encodeDirectoryString(desc, wrongClass)).toThrow();
    });
});
