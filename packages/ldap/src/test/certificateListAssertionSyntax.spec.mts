import {
    ASN1Construction,
    ASN1TagClass,
    ASN1UniversalType,
    BERElement,
    type ASN1Element,
} from "@wildboar/asn1";
import { certificateListAssertion as decodeWithContext } from "../lib/syntaxDecoders.mjs";
import { certificateListAssertion as encodeWithContext } from "../lib/syntaxEncoders.mjs";
import { dn as encodeDN } from "../lib/syntaxEncoders.mjs";
import { integer as decodeInteger } from "../lib/syntaxDecoders.mjs";

const decodeAssertion = (value: Uint8Array | string) => decodeWithContext({}, value);
const encodeAssertion = (value: ASN1Element) => encodeWithContext({}, value);

function implicit(tag: number, inner: BERElement): BERElement {
    const el = new BERElement(ASN1TagClass.context, inner.construction, tag);
    el.value = Buffer.from(inner.value);
    return el;
}

describe("RFC 4523 CertificateListAssertion syntax", () => {
    it("decodes an empty assertion", () => {
        const decoded = decodeAssertion("{}");
        expect(decoded.sequence).toHaveLength(0);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe("{}");
    });

    it("round-trips issuer, CRL numbers, reasonFlags, and dateAndTime", () => {
        const text = '{ issuer rdnSequence:"cn=CA,c=US", minCRLNumber 1, maxCRLNumber 9, reasonFlags { keyCompromise, cACompromise }, dateAndTime utcTime:"260102030405Z" }';
        const decoded = decodeAssertion(text);
        const [ issuer, min, max, reasons, date ] = decoded.sequence;
        expect(Buffer.from(encodeDN({}, issuer)).toString("utf-8")).toBe("cn=CA,c=US");
        expect(min.tagNumber).toBe(0);
        expect(min.integer).toBe(1);
        expect(max.tagNumber).toBe(1);
        expect(max.integer).toBe(9);
        expect(Array.from(reasons.bitString)).toEqual([ 0, 1, 1 ]);
        expect(date.tagNumber).toBe(ASN1UniversalType.utcTime);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe(text);
    });

    it("decodes reasonFlags from a bstring", () => {
        const decoded = decodeAssertion("{ reasonFlags '011'B }");
        expect(Array.from(decoded.sequence[0].bitString)).toEqual([ 0, 1, 1 ]);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8"))
            .toBe("{ reasonFlags { keyCompromise, cACompromise } }");
    });

    it("round-trips generalizedTime dateAndTime", () => {
        const text = '{ dateAndTime generalizedTime:"20260102030405Z" }';
        const decoded = decodeAssertion(text);
        expect(decoded.sequence[0].tagNumber).toBe(ASN1UniversalType.generalizedTime);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe(text);
    });

    it("round-trips an EXPLICIT distributionPoint and authorityKeyIdentifier", () => {
        const text = '{ distributionPoint fullName:{ dNSName:"crl.example.com" }, authorityKeyIdentifier { keyIdentifier \'01\'H } }';
        const decoded = decodeAssertion(text);
        expect(decoded.sequence[0].tagNumber).toBe(2);
        expect(decoded.sequence[0].inner.tagNumber).toBe(0);
        expect(decoded.sequence[1].tagNumber).toBe(3);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe(text);
    });

    it("round-trips nameRelativeToCRLIssuer", () => {
        const text = '{ distributionPoint nameRelativeToCRLIssuer:"ou=CRL" }';
        const decoded = decodeAssertion(text);
        expect(decoded.sequence[0].inner.tagNumber).toBe(1);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe(text);
    });

    it("omits SEQUENCE extensions on encode", () => {
        const extra = new BERElement(ASN1TagClass.context, ASN1Construction.primitive, 4, null);
        const encoded = encodeAssertion(BERElement.fromSequence([
            implicit(0, decodeInteger({}, "7") as BERElement),
            extra,
        ]));
        expect(Buffer.from(encoded).toString("utf-8")).toBe("{ minCRLNumber 7 }");
    });

    it("decodes only the bytes in a Uint8Array view", () => {
        const value = Buffer.from('{ minCRLNumber 5, reasonFlags { unused } }', "utf-8");
        const backing = Buffer.concat([ Buffer.from([ 0xff ]), value, Buffer.from([ 0xff ]) ]);
        const decoded = decodeAssertion(backing.subarray(1, backing.length - 1));
        expect(decoded.sequence[0].integer).toBe(5);
        expect(Array.from(decoded.sequence[1].bitString)).toEqual([ 1 ]);
    });

    it.each([
        "{ extra 1 }",
        '{ minCRLNumber 1, issuer rdnSequence:"cn=CA,c=US" }',
        "{ minCRLNumber 1, minCRLNumber 2 }",
        "{ minCRLNumber -1 }",
        "{ reasonFlags { keyCompromise, keyCompromise } }",
        "{ reasonFlags { weakAlgorithmOrKey } }",
        '{ dateAndTime utcTime:260102030405Z }',
        '{ distributionPoint fullName:{} }',
        "{ authorityKeyIdentifier { authorityCertIssuer { dNSName:\"example.com\" } } }",
        "{ minCRLNumber 1 } trailing",
    ])("rejects invalid CertificateListAssertion syntax %j", (text) => {
        expect(() => decodeAssertion(text)).toThrow();
        expect(() => decodeAssertion(Buffer.from(text, "utf-8"))).toThrow();
    });
});
