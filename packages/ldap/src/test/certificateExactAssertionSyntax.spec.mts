import {
    ASN1Construction,
    ASN1TagClass,
    BERElement,
    type ASN1Element,
} from "@wildboar/asn1";
import { certificateExactAssertion as decodeWithContext } from "../lib/syntaxDecoders.mjs";
import { certificateExactAssertion as encodeWithContext } from "../lib/syntaxEncoders.mjs";
import { dn as decodeDN } from "../lib/syntaxDecoders.mjs";
import { dn as encodeDN, integer as encodeInteger } from "../lib/syntaxEncoders.mjs";
import { integer as decodeInteger } from "../lib/syntaxDecoders.mjs";

const decodeAssertion = (value: Uint8Array | string) => decodeWithContext({}, value);
const encodeAssertion = (value: ASN1Element) => encodeWithContext({}, value);

function assertion(serial: string, issuer: string, extra?: ASN1Element): BERElement {
    return BERElement.fromSequence([
        decodeInteger({}, serial),
        decodeDN({}, issuer),
        extra,
    ]);
}

describe("RFC 4523 CertificateExactAssertion syntax", () => {
    it("decodes a GSER value with serialNumber and issuer", () => {
        const decoded = decodeAssertion('{ serialNumber 5, issuer rdnSequence:"cn=CA,c=US" }');
        const [ serial, issuer, ...rest ] = decoded.sequence;
        expect(rest).toHaveLength(0);
        expect(serial.integer).toBe(5);
        expect(Buffer.from(encodeDN({}, issuer)).toString("utf-8")).toBe("cn=CA,c=US");
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8"))
            .toBe('{ serialNumber 5, issuer rdnSequence:"cn=CA,c=US" }');
    });

    it("accepts optional spaces, serial 0, and an empty issuer name", () => {
        const decoded = decodeAssertion('{serialNumber 0,issuer rdnSequence:""}');
        expect(decoded.sequence[0].integer).toBe(0);
        expect(decoded.sequence[1].sequence).toHaveLength(0);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8"))
            .toBe('{ serialNumber 0, issuer rdnSequence:"" }');
    });

    it("round-trips a negative and a large serial number", () => {
        for (const serial of [ "-1", "9007199254740993" ]) {
            const text = `{ serialNumber ${serial}, issuer rdnSequence:"o=Test,c=GB" }`;
            const decoded = decodeAssertion(text);
            expect(Buffer.from(encodeInteger({}, decoded.sequence[0])).toString("ascii")).toBe(serial);
            expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe(text);
        }
    });

    it("GSER-quotes double quotes that appear in the issuer LDAPDN", () => {
        const decoded = decodeAssertion('{ serialNumber 1, issuer rdnSequence:"cn=A""B,c=US" }');
        const ldapdn = Buffer.from(encodeDN({}, decoded.sequence[1])).toString("utf-8");
        expect(ldapdn).toBe("cn=A\\\"B,c=US");
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8"))
            .toBe(`{ serialNumber 1, issuer rdnSequence:"${ldapdn.replaceAll("\"", "\"\"")}" }`);
    });

    it("decodes only the bytes in a Uint8Array view", () => {
        const value = Buffer.from('{ serialNumber 5, issuer rdnSequence:"cn=CA,c=US" }', "utf-8");
        const backing = Buffer.concat([ Buffer.from([ 0xff ]), value, Buffer.from([ 0xff ]) ]);
        const decoded = decodeAssertion(backing.subarray(1, backing.length - 1));
        expect(decoded.sequence[0].integer).toBe(5);
        expect(Buffer.from(encodeDN({}, decoded.sequence[1])).toString("utf-8")).toBe("cn=CA,c=US");
    });

    it("omits unrecognized SEQUENCE extensions", () => {
        const extra = new BERElement(
            ASN1TagClass.context,
            ASN1Construction.primitive,
            0,
            null,
        );
        expect(Buffer.from(encodeAssertion(assertion("5", "cn=CA,c=US", extra))).toString("utf-8"))
            .toBe('{ serialNumber 5, issuer rdnSequence:"cn=CA,c=US" }');
        expect(() => encodeAssertion(BERElement.fromSequence([]))).toThrow();
        expect(() => encodeAssertion(BERElement.fromSequence([ decodeInteger({}, "5") ]))).toThrow();
    });

    it.each([
        "",
        "{}",
        '{ issuer rdnSequence:"cn=CA,c=US", serialNumber 5 }',
        '{ serialNumber 5 }',
        '{ serialNumber 5, issuer rdnSequence:"cn=CA,c=US", extra 1 }',
        '{ serialNumber 5, issuer rdnSequence:"cn=CA,c=US" } trailing',
        '{ serialNumber 5, issuer rdnSequence:"cn=CA,c=US" }\n',
        '{\tserialNumber 5, issuer rdnSequence:"cn=CA,c=US" }',
        '{ SerialNumber 5, issuer rdnSequence:"cn=CA,c=US" }',
        '{ serialNumber 05, issuer rdnSequence:"cn=CA,c=US" }',
        '{ serialNumber5, issuer rdnSequence:"cn=CA,c=US" }',
        '{ serialNumber 5,issuer rdnSequence :"cn=CA,c=US" }',
        '{ serialNumber 5, issuer directoryName:"cn=CA,c=US" }',
        '{ serialNumber 5, issuer rdnSequence:cn=CA,c=US }',
        '{ serialNumber 5, issuer rdnSequence:"cn=CA,c=US }',
    ])("rejects invalid CertificateExactAssertion syntax %j", (text) => {
        expect(() => decodeAssertion(text)).toThrow();
        expect(() => decodeAssertion(Buffer.from(text, "utf-8"))).toThrow();
    });
});
