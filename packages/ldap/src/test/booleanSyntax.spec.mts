import { ASN1Construction, ASN1TagClass, ASN1UniversalType, BERElement, type ASN1Element } from "@wildboar/asn1";
import { boolean_ as decodeWithContext } from "../lib/syntaxDecoders.mjs";
import { boolean_ as encodeWithContext } from "../lib/syntaxEncoders.mjs";

const decodeBoolean = (value: Uint8Array | string) => decodeWithContext({}, value);
const encodeBoolean = (value: ASN1Element) => encodeWithContext({}, value);

function caseVariants(word: string): string[] {
    let variants = [""];
    for (const char of word) {
        variants = variants.flatMap((prefix) => [
            prefix + char.toLowerCase(),
            prefix + char.toUpperCase(),
        ]);
    }
    return variants;
}

describe("RFC 4517 Boolean syntax", () => {
    it.each(["TRUE", "FALSE"])("returns independent buffers when encoding %s", (token) => {
        const value = decodeBoolean(token);
        const first = encodeBoolean(value);
        const second = encodeBoolean(value);

        expect(first).not.toBe(second);
        first.fill(0);
        expect(Buffer.from(second).toString("ascii")).toBe(token);
        expect(Buffer.from(encodeBoolean(value)).toString("ascii")).toBe(token);
    });

    it.each([
        ...caseVariants("TRUE").map((input) => ({ input, expected: true })),
        ...caseVariants("FALSE").map((input) => ({ input, expected: false })),
    ])("decodes the complete case-insensitive token $input", ({ input, expected }) => {
        const decoded = decodeBoolean(Buffer.from(input, "ascii"));
        expect(decoded.tagClass).toBe(ASN1TagClass.universal);
        expect(decoded.construction).toBe(ASN1Construction.primitive);
        expect(decoded.tagNumber).toBe(ASN1UniversalType.boolean);
        expect(decoded.boolean).toBe(expected);
        expect(Buffer.from(encodeBoolean(decoded)).toString("ascii")).toBe(expected ? "TRUE" : "FALSE");

        const wire = new BERElement();
        wire.fromBytes(decoded.toBytes());
        expect(wire.boolean).toBe(expected);
    });

    it("decodes only the bytes in a Uint8Array view", () => {
        const backing = Buffer.from("xTrUeyfAlSEx");
        expect(decodeBoolean(backing.subarray(1, 5)).boolean).toBe(true);
        expect(decodeBoolean(backing.subarray(6, 11)).boolean).toBe(false);
    });

    it.each([
        "", "T", "F", "TRU", "FALS", "Tgarbage", "garbage",
        "TRUEextra", "FALSEextra", "TRUE\n", "FALSE\n", " TRUE", "FALSE ",
        "true\0", "false\0", "truefalse", "1", "0", "yes", "no", "trüe",
    ])("rejects an incomplete or malformed token: %j", (input) => {
        expect(() => decodeBoolean(Buffer.from(input, "utf-8"))).toThrow();
    });

    it("rejects high-bit variants of each token byte", () => {
        const highBit = 0x80;
        for (const token of ["TRUE", "FALSE"]) {
            for (let i = 0; i < token.length; i++) {
                const value = Buffer.from(token, "ascii");
                value[i] |= highBit;
                expect(() => decodeBoolean(value)).toThrow();
            }
        }
    });

    it("rejects a long token with a valid prefix", () => {
        expect(() => decodeBoolean(Buffer.from("TRUE" + "x".repeat(65536)))).toThrow();
    });
});
