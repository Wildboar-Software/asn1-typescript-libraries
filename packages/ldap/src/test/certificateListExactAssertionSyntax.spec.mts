import {
    ASN1Construction,
    ASN1TagClass,
    ASN1UniversalType,
    BERElement,
    type ASN1Element,
} from "@wildboar/asn1";
import { certificateListExactAssertion as decodeWithContext } from "../lib/syntaxDecoders.mjs";
import { certificateListExactAssertion as encodeWithContext } from "../lib/syntaxEncoders.mjs";
import { dn as decodeDN, rdn as decodeRDN } from "../lib/syntaxDecoders.mjs";
import { dn as encodeDN, utcTime as encodeUtcTime } from "../lib/syntaxEncoders.mjs";

const decodeAssertion = (value: Uint8Array | string) => decodeWithContext({}, value);
const encodeAssertion = (value: ASN1Element) => encodeWithContext({}, value);

function implicit(tag: number, inner: BERElement): BERElement {
    const el = new BERElement(ASN1TagClass.context, inner.construction, tag);
    el.value = Buffer.from(inner.value);
    return el;
}

const issuerAndTime = '{ issuer rdnSequence:"cn=CA,c=US", thisUpdate utcTime:"260102030405Z" }';

describe("RFC 4523 CertificateListExactAssertion syntax", () => {
    it("round-trips issuer and utcTime thisUpdate", () => {
        const decoded = decodeAssertion(issuerAndTime);
        const [ issuer, thisUpdate, ...rest ] = decoded.sequence;
        expect(rest).toHaveLength(0);
        expect(Buffer.from(encodeDN({}, issuer)).toString("utf-8")).toBe("cn=CA,c=US");
        expect(thisUpdate.tagNumber).toBe(ASN1UniversalType.utcTime);
        expect(Buffer.from(encodeUtcTime({}, thisUpdate)).toString("ascii")).toBe("260102030405Z");
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe(issuerAndTime);
    });

    it("round-trips generalizedTime thisUpdate", () => {
        const text = '{ issuer rdnSequence:"cn=CA,c=US", thisUpdate generalizedTime:"20260102030405Z" }';
        const decoded = decodeAssertion(text);
        expect(decoded.sequence[1].tagNumber).toBe(ASN1UniversalType.generalizedTime);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe(text);
    });

    it("round-trips a fullName distribution point", () => {
        const text = '{ issuer rdnSequence:"cn=CA,c=US", thisUpdate utcTime:"260102030405Z", distributionPoint fullName:{ dNSName:"crl.example.com" } }';
        const decoded = decodeAssertion(text);
        expect(decoded.sequence[2].tagNumber).toBe(0);
        expect(decoded.sequence[2].sequence[0].tagNumber).toBe(2);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe(text);
    });

    it("round-trips a nameRelativeToCRLIssuer distribution point", () => {
        const text = '{ issuer rdnSequence:"cn=CA,c=US", thisUpdate utcTime:"260102030405Z", distributionPoint nameRelativeToCRLIssuer:"ou=CRL" }';
        const decoded = decodeAssertion(text);
        expect(decoded.sequence[2].tagNumber).toBe(1);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe(text);
    });

    it("accepts optional spaces and an empty issuer name", () => {
        const decoded = decodeAssertion('{issuer rdnSequence:"",thisUpdate utcTime:"260102030405Z"}');
        expect(decoded.sequence[0].sequence).toHaveLength(0);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8"))
            .toBe('{ issuer rdnSequence:"", thisUpdate utcTime:"260102030405Z" }');
    });

    it("GSER-quotes double quotes that appear in the issuer LDAPDN", () => {
        const decoded = decodeAssertion('{ issuer rdnSequence:"cn=A""B,c=US", thisUpdate utcTime:"260102030405Z" }');
        const ldapdn = Buffer.from(encodeDN({}, decoded.sequence[0])).toString("utf-8");
        expect(ldapdn).toBe("cn=A\\\"B,c=US");
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8"))
            .toBe(`{ issuer rdnSequence:"${ldapdn.replaceAll("\"", "\"\"")}", thisUpdate utcTime:"260102030405Z" }`);
    });

    it("decodes only the bytes in a Uint8Array view", () => {
        const value = Buffer.from(issuerAndTime, "utf-8");
        const backing = Buffer.concat([ Buffer.from([ 0xff ]), value, Buffer.from([ 0xff ]) ]);
        const decoded = decodeAssertion(backing.subarray(1, backing.length - 1));
        expect(Buffer.from(encodeDN({}, decoded.sequence[0])).toString("utf-8")).toBe("cn=CA,c=US");
    });

    it("encodes constructed BER UTCTime thisUpdate", () => {
        const mid = Math.ceil("260102030405Z".length / 2);
        const first = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.octetString);
        const second = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.octetString);
        first.octetString = Buffer.from("260102030405Z".slice(0, mid));
        second.octetString = Buffer.from("260102030405Z".slice(mid));
        const thisUpdate = new BERElement();
        thisUpdate.sequence = [ first, second ];
        thisUpdate.tagNumber = ASN1UniversalType.utcTime;
        expect(Buffer.from(encodeAssertion(BERElement.fromSequence([
            decodeDN({}, "cn=CA,c=US"),
            thisUpdate,
        ]))).toString("utf-8")).toBe(issuerAndTime);
    });

    it("rejects extra SEQUENCE components on encode", () => {
        const extra = new BERElement(ASN1TagClass.context, ASN1Construction.primitive, 2, null);
        const decoded = decodeAssertion(issuerAndTime);
        expect(() => encodeAssertion(BERElement.fromSequence([
            ...decoded.sequence,
            extra,
        ]))).toThrow();
        expect(() => encodeAssertion(BERElement.fromSequence([]))).toThrow();
        expect(() => encodeAssertion(BERElement.fromSequence([ decodeDN({}, "cn=CA,c=US") ]))).toThrow();
        expect(() => encodeAssertion(BERElement.fromSequence([
            decodeDN({}, "cn=CA,c=US"),
            decoded.sequence[1],
            implicit(2, decodeRDN({}, "ou=CRL") as BERElement),
        ]))).toThrow();
    });

    it.each([
        "",
        "{}",
        '{ thisUpdate utcTime:"260102030405Z", issuer rdnSequence:"cn=CA,c=US" }',
        '{ issuer rdnSequence:"cn=CA,c=US" }',
        '{ issuer rdnSequence:"cn=CA,c=US", thisUpdate utcTime:"260102030405Z", extra 1 }',
        '{ issuer rdnSequence:"cn=CA,c=US", thisUpdate utcTime:"260102030405Z" } trailing',
        '{ issuer rdnSequence:"cn=CA,c=US", thisUpdate utcTime:"260102030405Z" }\n',
        '{\tissuer rdnSequence:"cn=CA,c=US", thisUpdate utcTime:"260102030405Z" }',
        '{ Issuer rdnSequence:"cn=CA,c=US", thisUpdate utcTime:"260102030405Z" }',
        '{ issuer directoryName:"cn=CA,c=US", thisUpdate utcTime:"260102030405Z" }',
        '{ issuer rdnSequence:cn=CA,c=US, thisUpdate utcTime:"260102030405Z" }',
        '{ issuer rdnSequence:"cn=CA,c=US", thisUpdate utcTime:260102030405Z }',
        '{ issuer rdnSequence:"cn=CA,c=US", thisUpdate utcTime:"260102030405Z", distributionPoint fullName:{} }',
        '{ issuer rdnSequence:"cn=CA,c=US", thisUpdate utcTime:"260102030405Z", distributionPoint nameRelativeToCRLIssuer:"" }',
        '{ issuer rdnSequence:"cn=CA,c=US", thisUpdate utcTime:"260102030405Z", distributionPoint fullName:{ x400Address:{} } }',
    ])("rejects invalid CertificateListExactAssertion syntax %j", (text) => {
        expect(() => decodeAssertion(text)).toThrow();
        expect(() => decodeAssertion(Buffer.from(text, "utf-8"))).toThrow();
    });
});
