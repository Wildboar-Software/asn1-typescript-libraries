import {
    ASN1Construction,
    ASN1TagClass,
    ASN1UniversalType,
    BERElement,
    type ASN1Element,
} from "@wildboar/asn1";
import { algorithmIdentifier as decodeWithContext } from "../lib/syntaxDecoders.mjs";
import { algorithmIdentifier as encodeWithContext } from "../lib/syntaxEncoders.mjs";
import { integer as decodeInteger, oid as decodeOid } from "../lib/syntaxDecoders.mjs";

const decodeAssertion = (value: Uint8Array | string) => decodeWithContext({}, value);
const encodeAssertion = (value: ASN1Element) => encodeWithContext({}, value);

const DSA = "1.2.840.10040.4.1";
const RSA = "1.2.840.113549.1.1.1";
const SHA256 = "2.16.840.1.101.3.4.2.1";
const AES128 = "2.16.840.1.101.3.4.1.2";
const KEA = "2.16.840.1.101.2.1.1.22";
const EC = "1.2.840.10045.2.1";
const SECP256R1 = "1.2.840.10045.3.1.7";
const DH = "1.2.840.10046.2.1";
const SHAKE128_LEN = "2.16.840.1.101.3.4.2.17";
const PSS = "1.2.840.113549.1.1.10";
const AES_IV = "000102030405060708090A0B0C0D0E0F";
const KEA_ID = "00010203040506070809";

describe("RFC 4523 AlgorithmIdentifier syntax", () => {
    it("round-trips an algorithm without parameters", () => {
        const text = `{ algorithm ${SHA256} }`;
        const decoded = decodeAssertion(text);
        expect(decoded.sequence).toHaveLength(1);
        expect(decoded.sequence[0].objectIdentifier.toString()).toBe(SHA256);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe(text);
    });

    it("round-trips NULL parameters", () => {
        const text = `{ algorithm ${RSA}, parameters NULL }`;
        const decoded = decodeAssertion(text);
        expect(decoded.sequence[1].tagNumber).toBe(ASN1UniversalType.nill);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe(text);
    });

    it("round-trips DSS-Parms", () => {
        const text = `{ algorithm ${DSA}, parameters { p 1, q 2, g 3 } }`;
        const decoded = decodeAssertion(text);
        expect(decoded.sequence[1].sequence.map((el) => el.integer)).toEqual([ 1, 2, 3 ]);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe(text);
    });

    it("round-trips AES-CBC IV, KEA-Parms-Id, ShakeOutputLen, and X509Curves", () => {
        const cases = [
            `{ algorithm ${AES128}, parameters '${AES_IV}'H }`,
            `{ algorithm ${KEA}, parameters '${KEA_ID}'H }`,
            `{ algorithm ${SHAKE128_LEN}, parameters 256 }`,
            `{ algorithm ${EC}, parameters ${SECP256R1} }`,
        ];
        for (const text of cases) {
            const decoded = decodeAssertion(text);
            expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe(text);
        }
    });

    it("round-trips DomainParameters with optional validationParms", () => {
        const text = `{ algorithm ${DH}, parameters { p 1, g 2, q 3, j 4, validationParms { seed '1'B, pgenCounter 5 } } }`;
        const decoded = decodeAssertion(text);
        const dp = decoded.sequence[1].sequence;
        expect(dp.slice(0, 4).map((el) => el.integer)).toEqual([ 1, 2, 3, 4 ]);
        expect(Array.from(dp[4].sequence[0].bitString)).toEqual([ 1 ]);
        expect(dp[4].sequence[1].integer).toBe(5);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe(text);
    });

    it("omits SEQUENCE extensions on encode", () => {
        const extra = new BERElement(ASN1TagClass.context, ASN1Construction.primitive, 0, null);
        const encoded = encodeAssertion(BERElement.fromSequence([
            decodeOid({}, RSA),
            new BERElement(
                ASN1TagClass.universal,
                ASN1Construction.primitive,
                ASN1UniversalType.nill,
                null,
            ),
            extra,
        ]));
        expect(Buffer.from(encoded).toString("utf-8")).toBe(`{ algorithm ${RSA}, parameters NULL }`);
        const dss = encodeAssertion(BERElement.fromSequence([
            decodeOid({}, DSA),
            BERElement.fromSequence([
                decodeInteger({}, "1"),
                decodeInteger({}, "2"),
                decodeInteger({}, "3"),
                decodeInteger({}, "4"),
            ]),
        ]));
        expect(Buffer.from(dss).toString("utf-8")).toBe(`{ algorithm ${DSA}, parameters { p 1, q 2, g 3 } }`);
    });

    it("decodes only the bytes in a Uint8Array view", () => {
        const value = Buffer.from(`{ algorithm ${RSA}, parameters NULL }`, "utf-8");
        const backing = Buffer.concat([ Buffer.from([ 0xff ]), value, Buffer.from([ 0xff ]) ]);
        const decoded = decodeAssertion(backing.subarray(1, backing.length - 1));
        expect(decoded.sequence[0].objectIdentifier.toString()).toBe(RSA);
    });

    it("rejects nested rSASSA-PSS parameters", () => {
        const text = `{ algorithm ${PSS}, parameters { hashAlgorithm { algorithm ${SHA256} } } }`;
        expect(() => decodeAssertion(text)).toThrow(/rSASSA-PSS/);
        expect(() => encodeAssertion(BERElement.fromSequence([
            decodeOid({}, PSS),
            BERElement.fromSequence([ decodeOid({}, SHA256) ]),
        ]))).toThrow(/rSASSA-PSS/);
    });

    it("round-trips rSASSA-PSS with NULL parameters", () => {
        const text = `{ algorithm ${PSS}, parameters NULL }`;
        expect(Buffer.from(encodeAssertion(decodeAssertion(text))).toString("utf-8")).toBe(text);
    });

    it.each([
        "{}",
        `{ parameters NULL, algorithm ${RSA} }`,
        `{ algorithm ${RSA}, extra 1 }`,
        `{ algorithm ${RSA}, parameters NULL } trailing`,
        `{ algorithm ${DSA}, parameters { p 1, q 2 } }`,
        `{ algorithm ${AES128}, parameters '00'H }`,
        `{ algorithm ${KEA}, parameters '${AES_IV}'H }`,
        `{ algorithm ${RSA}, parameters { p 1, q 2, g 3 } }`,
    ])("rejects invalid AlgorithmIdentifier syntax %j", (text) => {
        expect(() => decodeAssertion(text)).toThrow();
        expect(() => decodeAssertion(Buffer.from(text, "utf-8"))).toThrow();
    });
});
