import {
    ASN1Construction,
    ASN1TagClass,
    ASN1UniversalType,
    BERElement,
    type ASN1Element,
} from "@wildboar/asn1";
import { facsimileTelephoneNumber as decodeWithContext } from "../lib/syntaxDecoders.mjs";
import { facsimileTelephoneNumber as encodeWithContext } from "../lib/syntaxEncoders.mjs";
import { telephoneNumber as decodeTelephoneNumber } from "../lib/syntaxDecoders.mjs";

const decodeFax = (value: Uint8Array | string) => decodeWithContext({}, value);
const encodeFax = (value: ASN1Element) => encodeWithContext({}, value);

function bitStringElement(bits: number[]): BERElement {
    return new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.bitString,
        new Uint8ClampedArray(bits),
    );
}

function fax(number: string, bits?: number[]): BERElement {
    const tel = decodeTelephoneNumber({}, number);
    return bits
        ? BERElement.fromSequence([ tel, bitStringElement(bits) ])
        : BERElement.fromSequence([ tel ]);
}

describe("RFC 4517 Facsimile Telephone Number syntax", () => {
    it("decodes a telephone number with no parameters", () => {
        const decoded = decodeFax("+1 512 315 0280");
        const [ tel, ...rest ] = decoded.sequence;
        expect(rest).toHaveLength(0);
        expect(tel.printableString).toBe("+1 512 315 0280");
        expect(Buffer.from(encodeFax(decoded)).toString("ascii")).toBe("+1 512 315 0280");
    });

    it.each([
        {
            text: "+1-512-315-0280$twoDimensional",
            bits: { 8: 1 },
        },
        {
            text: "+61 3 9896 7830$fineResolution$uncompressed",
            bits: { 9: 1, 30: 1 },
        },
        {
            text: "5123150280$unlimitedLength$b4Length$a3Width$b4Width",
            bits: { 20: 1, 21: 1, 22: 1, 23: 1 },
        },
    ])("decodes $text", ({ text, bits }) => {
        const decoded = decodeFax(Buffer.from(text, "ascii"));
        const [ tel, parameters ] = decoded.sequence;
        expect(tel.printableString).toBe(text.slice(0, text.indexOf("$")));
        const encodedBits = Array.from(parameters.bitString);
        for (const [ index, bit ] of Object.entries(bits)) {
            expect(encodedBits[Number(index)]).toBe(bit);
        }
        expect(Buffer.from(encodeFax(decoded)).toString("ascii")).toBe(text);
    });

    it("accepts case-insensitive parameter names and emits RFC 4517 names in bit order", () => {
        const decoded = decodeFax("+1 234$UNCOMPRESSED$twodimensional$FineResolution");
        expect(Array.from(decoded.sequence[1].bitString)).toEqual([
            0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
            0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1,
        ]);
        expect(Buffer.from(encodeFax(decoded)).toString("ascii"))
            .toBe("+1 234$twoDimensional$fineResolution$uncompressed");
    });

    it("decodes only the bytes in a Uint8Array view", () => {
        const value = Buffer.from("+1 234$twoDimensional");
        const backing = Buffer.concat([ Buffer.from([ 0xff ]), value, Buffer.from([ 0xff ]) ]);
        const decoded = decodeFax(backing.subarray(1, backing.length - 1));
        expect(decoded.sequence[0].printableString).toBe("+1 234");
        expect(decoded.sequence[1].bitString[8]).toBe(1);
    });

    it("encodes without changing the input element", () => {
        const value = fax("+1 234", Array.from({ length: 9 }, (_, i) => (i === 8 ? 1 : 0)));
        const before = Array.from(value.toBytes());
        expect(Buffer.from(encodeFax(value)).toString("ascii")).toBe("+1 234$twoDimensional");
        expect(Array.from(value.toBytes())).toEqual(before);
    });

    it("omits an all-zero parameters BIT STRING", () => {
        expect(Buffer.from(encodeFax(fax("+1 234", [ 0, 0, 0 ]))).toString("ascii")).toBe("+1 234");
    });

    it.each([
        "",
        "+1 234$",
        "+1 234$$twoDimensional",
        "+1 234$ twoDimensional",
        "+1 234$two-dimensional",
        "+1 234$t6Coding",
        "abc$twoDimensional",
        "+1 234 $twoDimensional",
    ])("rejects invalid Facsimile Telephone Number syntax %j", (text) => {
        expect(() => decodeFax(text)).toThrow();
        expect(() => decodeFax(Buffer.from(text, "utf-8"))).toThrow();
    });

    it("ignores G3 bits that have no RFC 4517 name", () => {
        const t6 = Array.from({ length: 26 }, (_, i) => (i === 8 || i === 25 ? 1 : 0));
        expect(Buffer.from(encodeFax(fax("+1 234", t6))).toString("ascii"))
            .toBe("+1 234$twoDimensional");
        expect(Buffer.from(encodeFax(fax("+1 234", Array.from({ length: 26 }, (_, i) => (i === 25 ? 1 : 0)))))
            .toString("ascii")).toBe("+1 234");
    });

    it("omits unrecognized SEQUENCE extensions", () => {
        const extra = new BERElement(
            ASN1TagClass.context,
            ASN1Construction.primitive,
            0,
            null,
        );
        expect(Buffer.from(encodeFax(BERElement.fromSequence([
            decodeTelephoneNumber({}, "+1 234"),
            bitStringElement(Array.from({ length: 9 }, (_, i) => (i === 8 ? 1 : 0))),
            extra,
        ]))).toString("ascii")).toBe("+1 234$twoDimensional");
        expect(Buffer.from(encodeFax(BERElement.fromSequence([
            decodeTelephoneNumber({}, "+1 234"),
            extra,
        ]))).toString("ascii")).toBe("+1 234");
        expect(() => encodeFax(BERElement.fromSequence([]))).toThrow();
    });
});
