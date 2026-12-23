import {
    ASN1Construction,
    ASN1TagClass,
    ASN1UniversalType,
    BERElement,
    type ASN1Element,
} from "@wildboar/asn1";
import { _decode_RDNSequence } from "@wildboar/dn";
import { nameAndOptionalUID as decodeWithContext } from "../lib/syntaxDecoders.mjs";
import { nameAndOptionalUID as encodeWithContext } from "../lib/syntaxEncoders.mjs";
import { dn as encodeDN, bitString as encodeBitString } from "../lib/syntaxEncoders.mjs";
import { dn as decodeDN, bitString as decodeBitString } from "../lib/syntaxDecoders.mjs";

const decodeNameAndOptionalUID = (value: Uint8Array | string) => decodeWithContext({}, value);
const encodeNameAndOptionalUID = (value: ASN1Element) => encodeWithContext({}, value);

function bitStringElement(bits: number[]): BERElement {
    return new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.bitString,
        new Uint8ClampedArray(bits),
    );
}

describe("RFC 4517 Name and Optional UID syntax", () => {
    it("decodes a distinguished name without a UID", () => {
        const decoded = decodeNameAndOptionalUID("cn=Alice,c=GB");
        expect(decoded.tagNumber).toBe(ASN1UniversalType.sequence);
        const components = decoded.sequence;
        expect(components).toHaveLength(1);
        expect(Buffer.from(encodeDN({}, components[0])).toString("utf-8")).toBe("cn=Alice,c=GB");
        expect(_decode_RDNSequence(components[0])).toHaveLength(2);
        expect(Buffer.from(encodeNameAndOptionalUID(decoded)).toString("utf-8")).toBe("cn=Alice,c=GB");
    });

    it("decodes the RFC 4517 example, including a hexstring in the DN", () => {
        const text = "1.3.6.1.4.1.1466.0=#04024869,O=Test,C=GB#'0101'B";
        const decoded = decodeNameAndOptionalUID(text);
        const [name, uid] = decoded.sequence;
        expect(Array.from(uid.bitString)).toEqual([0, 1, 0, 1]);
        expect(Buffer.from(encodeDN({}, name)).toString("utf-8"))
            .toBe("1.3.6.1.4.1.1466.0=#04024869,o=Test,c=GB");
        expect(Buffer.from(encodeNameAndOptionalUID(decoded)).toString("utf-8"))
            .toBe("1.3.6.1.4.1.1466.0=#04024869,o=Test,c=GB#'0101'B");
    });

    it.each([
        { text: "cn=Alice#'101'B", bits: [1, 0, 1] },
        { text: "#'0101'B", bits: [0, 1, 0, 1] },
        { text: "cn=Alice#''B", bits: [] },
        { text: "cn=Alice#'0'b", bits: [0] },
    ])("decodes $text", ({ text, bits }) => {
        const decoded = decodeNameAndOptionalUID(Buffer.from(text, "utf-8"));
        const components = decoded.sequence;
        expect(components).toHaveLength(2);
        expect(Array.from(components[1].bitString)).toEqual(bits);
        expect(Buffer.from(encodeNameAndOptionalUID(decoded)).toString("utf-8"))
            .toBe(text.replace(/b$/, "B"));
    });

    it("does not treat a hexstring that is not a BitString as a UID", () => {
        const text = "1.3.6.1.4.1.1466.0=#04024869,O=Test,C=GB";
        const decoded = decodeNameAndOptionalUID(text);
        expect(decoded.sequence).toHaveLength(1);
        expect(Buffer.from(encodeNameAndOptionalUID(decoded)).toString("utf-8"))
            .toBe("1.3.6.1.4.1.1466.0=#04024869,o=Test,c=GB");
    });

    it("does not treat an invalid trailing bit string as a UID", () => {
        const text = "cn=foo#'0102'B";
        const decoded = decodeNameAndOptionalUID(text);
        expect(decoded.sequence).toHaveLength(1);
        expect(Buffer.from(encodeNameAndOptionalUID(decoded)).toString("utf-8")).toBe(text);
    });

    it("decodes only the bytes in a Uint8Array view", () => {
        const backing = Uint8Array.from(Buffer.from("xxcn=Alice#'101'Byy"));
        const view = backing.subarray(2, backing.length - 2);
        const decoded = decodeNameAndOptionalUID(view);
        expect(Array.from(decoded.sequence[1].bitString)).toEqual([1, 0, 1]);
        expect(Buffer.from(encodeNameAndOptionalUID(decoded)).toString("utf-8")).toBe("cn=Alice#'101'B");
    });

    it("encodes a SEQUENCE with only a distinguished name", () => {
        const name = decodeDN({}, "cn=Alice,o=Test,c=GB");
        const encoded = encodeNameAndOptionalUID(BERElement.fromSequence([name]));
        expect(Buffer.from(encoded).toString("utf-8")).toBe("cn=Alice,o=Test,c=GB");
    });

    it("encodes a SEQUENCE with a UID without mutating the input", () => {
        const name = decodeDN({}, "cn=Alice");
        const uid = bitStringElement([1, 0, 1]);
        const value = BERElement.fromSequence([name, uid]);
        const before = Array.from(value.toBytes());
        expect(Buffer.from(encodeNameAndOptionalUID(value)).toString("utf-8")).toBe("cn=Alice#'101'B");
        expect(Array.from(value.toBytes())).toEqual(before);
    });

    it("round-trips an empty name and an empty UID", () => {
        const decoded = decodeNameAndOptionalUID("#''B");
        expect(decoded.sequence).toHaveLength(2);
        expect(_decode_RDNSequence(decoded.sequence[0])).toHaveLength(0);
        expect(Array.from(decoded.sequence[1].bitString)).toEqual([]);
        expect(Buffer.from(encodeNameAndOptionalUID(decoded)).toString("utf-8")).toBe("#''B");
    });

    it("round-trips through the Bit String encoder", () => {
        const name = decodeDN({}, "uid=jwilbur,dc=example,dc=com");
        const uid = decodeBitString({}, "'0101111101'B");
        const value = BERElement.fromSequence([name, uid]);
        const text = Buffer.from(encodeNameAndOptionalUID(value)).toString("utf-8");
        expect(text.endsWith("#'0101111101'B")).toBe(true);
        expect(Buffer.from(encodeBitString({}, decodeNameAndOptionalUID(text).sequence[1])).toString("ascii"))
            .toBe("'0101111101'B");
        expect(Buffer.from(encodeNameAndOptionalUID(decodeNameAndOptionalUID(text))).toString("utf-8")).toBe(text);
    });

    it.each([
        ",",
        "cn=Alice,,c=GB",
        "=Alice#'101'B",
    ])("rejects invalid Name and Optional UID syntax %j", (text) => {
        expect(() => decodeNameAndOptionalUID(text)).toThrow();
    });

    it("accepts the empty distinguished name", () => {
        const decoded = decodeNameAndOptionalUID("");
        expect(decoded.sequence).toHaveLength(1);
        expect(Buffer.from(encodeNameAndOptionalUID(decoded)).toString("utf-8")).toBe("");
    });

    it("rejects encoding a SEQUENCE with no dn component", () => {
        expect(() => encodeNameAndOptionalUID(BERElement.fromSequence([]))).toThrow();
    });

    it("rejects encoding unrecognized extension components", () => {
        const name = decodeDN({}, "cn=Alice");
        const uid = bitStringElement([1]);
        const extra = new BERElement(
            ASN1TagClass.context,
            ASN1Construction.primitive,
            0,
            null,
        );
        expect(() => encodeNameAndOptionalUID(BERElement.fromSequence([name, uid, extra]))).toThrow();
    });

    it("rejects encoding a second component that is not a BIT STRING", () => {
        const name = decodeDN({}, "cn=Alice");
        const notUid = decodeDN({}, "cn=Bob");
        expect(() => encodeNameAndOptionalUID(BERElement.fromSequence([name, notUid]))).toThrow();
    });
});
