import {
    ASN1Construction,
    ASN1TagClass,
    BERElement,
    type ASN1Element,
} from "@wildboar/asn1";
import { certificatePairAssertion as decodeWithContext } from "../lib/syntaxDecoders.mjs";
import { certificatePairAssertion as encodeWithContext } from "../lib/syntaxEncoders.mjs";
import { certificateAssertion as decodeAssertionInner } from "../lib/syntaxDecoders.mjs";

const decodeAssertion = (value: Uint8Array | string) => decodeWithContext({}, value);
const encodeAssertion = (value: ASN1Element) => encodeWithContext({}, value);

function implicit(tag: number, inner: BERElement): BERElement {
    const el = new BERElement(ASN1TagClass.context, inner.construction, tag);
    el.value = Buffer.from(inner.value);
    return el;
}

const issuedTo = "{ serialNumber 5, keyUsage { digitalSignature } }";
const issuedBy = '{ issuer rdnSequence:"cn=Root,c=US" }';

describe("RFC 4523 CertificatePairAssertion syntax", () => {
    it("round-trips issuedToThisCAAssertion alone", () => {
        const text = `{ issuedToThisCAAssertion ${issuedTo} }`;
        const decoded = decodeAssertion(text);
        expect(decoded.sequence).toHaveLength(1);
        expect(decoded.sequence[0].tagNumber).toBe(0);
        expect(decoded.sequence[0].sequence[0].integer).toBe(5);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe(text);
    });

    it("round-trips issuedByThisCAAssertion alone", () => {
        const text = `{ issuedByThisCAAssertion ${issuedBy} }`;
        const decoded = decodeAssertion(text);
        expect(decoded.sequence[0].tagNumber).toBe(1);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe(text);
    });

    it("round-trips both halves, including an empty CertificateAssertion", () => {
        const text = `{ issuedToThisCAAssertion {}, issuedByThisCAAssertion ${issuedBy} }`;
        const decoded = decodeAssertion(text);
        expect(decoded.sequence.map((el) => el.tagNumber)).toEqual([ 0, 1 ]);
        expect(decoded.sequence[0].sequence).toHaveLength(0);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe(text);
    });

    it("omits SEQUENCE extensions on encode", () => {
        const extra = new BERElement(ASN1TagClass.context, ASN1Construction.primitive, 2, null);
        const encoded = encodeAssertion(BERElement.fromSequence([
            implicit(0, decodeAssertionInner({}, issuedTo) as BERElement),
            extra,
        ]));
        expect(Buffer.from(encoded).toString("utf-8")).toBe(`{ issuedToThisCAAssertion ${issuedTo} }`);
    });

    it("decodes only the bytes in a Uint8Array view", () => {
        const value = Buffer.from(`{ issuedToThisCAAssertion ${issuedTo} }`, "utf-8");
        const backing = Buffer.concat([ Buffer.from([ 0xff ]), value, Buffer.from([ 0xff ]) ]);
        const decoded = decodeAssertion(backing.subarray(1, backing.length - 1));
        expect(decoded.sequence[0].sequence[0].integer).toBe(5);
    });

    it.each([
        "{}",
        `{ issuedByThisCAAssertion ${issuedBy}, issuedToThisCAAssertion ${issuedTo} }`,
        `{ issuedToThisCAAssertion ${issuedTo}, extra 1 }`,
        `{ issuedToThisCAAssertion ${issuedTo} } trailing`,
        `{ IssuedToThisCAAssertion ${issuedTo} }`,
        `{ issuedToThisCAAssertion ${issuedTo}, issuedToThisCAAssertion ${issuedTo} }`,
    ])("rejects invalid CertificatePairAssertion syntax %j", (text) => {
        expect(() => decodeAssertion(text)).toThrow();
        expect(() => decodeAssertion(Buffer.from(text, "utf-8"))).toThrow();
    });

    it("rejects an empty SEQUENCE on encode", () => {
        expect(() => encodeAssertion(BERElement.fromSequence([]))).toThrow();
        expect(() => encodeAssertion(BERElement.fromSequence([
            new BERElement(ASN1TagClass.context, ASN1Construction.primitive, 2, null),
        ]))).toThrow();
    });
});
