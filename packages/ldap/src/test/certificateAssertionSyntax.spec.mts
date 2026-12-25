import {
    ASN1Construction,
    ASN1TagClass,
    ASN1UniversalType,
    BERElement,
    type ASN1Element,
} from "@wildboar/asn1";
import { certificateAssertion as decodeWithContext } from "../lib/syntaxDecoders.mjs";
import { certificateAssertion as encodeWithContext } from "../lib/syntaxEncoders.mjs";
import { dn as encodeDN } from "../lib/syntaxEncoders.mjs";
import { dn as decodeDN, integer as decodeInteger, oid as decodeOid } from "../lib/syntaxDecoders.mjs";

const decodeAssertion = (value: Uint8Array | string) => decodeWithContext({}, value);
const encodeAssertion = (value: ASN1Element) => encodeWithContext({}, value);

function implicit(tag: number, inner: BERElement): BERElement {
    const el = new BERElement(ASN1TagClass.context, inner.construction, tag);
    el.value = inner.value;
    return el;
}

function explicit(tag: number, inner: ASN1Element): BERElement {
    return new BERElement(ASN1TagClass.context, ASN1Construction.constructed, tag, inner);
}

function constructedString(tag: number, text: string): BERElement {
    const mid = Math.ceil(text.length / 2);
    const first = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.octetString);
    const second = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.octetString);
    first.octetString = Buffer.from(text.slice(0, mid));
    second.octetString = Buffer.from(text.slice(mid));
    const el = new BERElement();
    el.sequence = [ first, second ];
    el.tagNumber = tag;
    return el;
}

function bitString(bits: number[]): BERElement {
    return new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.bitString,
        new Uint8ClampedArray(bits),
    );
}

describe("RFC 4523 CertificateAssertion syntax", () => {
    it("decodes an empty assertion", () => {
        const decoded = decodeAssertion("{}");
        expect(decoded.sequence).toHaveLength(0);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe("{}");
    });

    it("round-trips serialNumber, issuer, subject, and pathToName", () => {
        const text = '{ serialNumber 5, issuer rdnSequence:"cn=CA,c=US", pathToName rdnSequence:"ou=Eng,c=US", subject rdnSequence:"cn=User,c=US" }';
        const decoded = decodeAssertion(text);
        const [ serial, issuer, pathToName, subject ] = decoded.sequence;
        expect(serial.tagNumber).toBe(0);
        expect(serial.integer).toBe(5);
        expect(Buffer.from(encodeDN({}, issuer.inner)).toString("utf-8")).toBe("cn=CA,c=US");
        expect(Buffer.from(encodeDN({}, pathToName.inner)).toString("utf-8")).toBe("ou=Eng,c=US");
        expect(Buffer.from(encodeDN({}, subject.inner)).toString("utf-8")).toBe("cn=User,c=US");
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe(text);
    });

    it("round-trips keyUsage named bits and subjectKeyIdentifier", () => {
        const text = "{ serialNumber 1, subjectKeyIdentifier 'AB10'H, keyUsage { digitalSignature, keyCertSign } }";
        const decoded = decodeAssertion(text);
        expect(decoded.sequence[1].octetString).toEqual(Buffer.from("AB10", "hex"));
        expect(Array.from(decoded.sequence[2].bitString)).toEqual([ 1, 0, 0, 0, 0, 1 ]);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe(text);
    });

    it("decodes keyUsage from a bstring", () => {
        const decoded = decodeAssertion("{ keyUsage '100001'B }");
        expect(Array.from(decoded.sequence[0].bitString)).toEqual([ 1, 0, 0, 0, 0, 1 ]);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8"))
            .toBe("{ keyUsage { digitalSignature, keyCertSign } }");
    });

    it("round-trips Time, GeneralizedTime, OID, AltNameType, and policy", () => {
        const text = '{ certificateValid utcTime:"260102030405Z", privateKeyValid "20260102030405Z", subjectPublicKeyAlgID 1.2.840.113549.1.1.1, subjectAltName builtinNameForm:dNSName, policy { 2.5.29.32.0, 1.2.3 } }';
        const decoded = decodeAssertion(text);
        const [ valid, privateKey, alg, alt, policy ] = decoded.sequence;
        expect(valid.inner.tagNumber).toBe(ASN1UniversalType.utcTime);
        expect(Buffer.from(valid.inner.value).toString("ascii")).toBe("260102030405Z");
        expect(privateKey.tagNumber).toBe(5);
        expect(Buffer.from(privateKey.value).toString("ascii")).toBe("20260102030405Z");
        expect(alg.objectIdentifier.toString()).toBe("1.2.840.113549.1.1.1");
        expect(alt.inner.enumerated).toBe(2);
        expect(policy.sequence.map((id) => id.objectIdentifier.toString())).toEqual([ "2.5.29.32.0", "1.2.3" ]);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe(text);
    });

    it("round-trips authorityKeyIdentifier and nameConstraints", () => {
        const text = '{ authorityKeyIdentifier { keyIdentifier \'01\'H, authorityCertIssuer { directoryName:rdnSequence:"cn=CA,c=US" }, authorityCertSerialNumber 9 }, nameConstraints { permittedSubtrees { { base dNSName:"example.com" } }, excludedSubtrees { { base rfc822Name:"user@example.com", maximum 2 } } } }';
        const decoded = decodeAssertion(text);
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe(text);
        const aki = decoded.sequence[0].sequence;
        expect(aki[0].tagNumber).toBe(0);
        expect(aki[2].integer).toBe(9);
        const ncs = decoded.sequence[1].sequence;
        expect(ncs[0].tagNumber).toBe(0);
        expect(ncs[1].sequence[0].sequence[1].integer).toBe(2);
    });

    it("round-trips otherNameForm and OtherName UTF8String values", () => {
        const text = '{ authorityKeyIdentifier { authorityCertIssuer { otherName:{ type-id 1.2.3, value "hello" } }, authorityCertSerialNumber 1 }, subjectAltName otherNameForm:1.2.3.4 }';
        const decoded = decodeAssertion(text);
        expect(decoded.sequence[1].inner.objectIdentifier.toString()).toBe("1.2.3.4");
        expect(Buffer.from(encodeAssertion(decoded)).toString("utf-8")).toBe(text);
    });

    it("encodes constructed BER IA5String GeneralNames and GeneralizedTime", () => {
        const encoded = encodeAssertion(BERElement.fromSequence([
            implicit(5, constructedString(ASN1UniversalType.generalizedTime, "20260102030405Z")),
            implicit(12, BERElement.fromSequence([
                implicit(0, BERElement.fromSequence([
                    BERElement.fromSequence([
                        implicit(2, constructedString(ASN1UniversalType.ia5String, "example.com")),
                    ]),
                ])),
            ])),
        ]));
        expect(Buffer.from(encoded).toString("utf-8")).toBe(
            '{ privateKeyValid "20260102030405Z", nameConstraints { permittedSubtrees { { base dNSName:"example.com" } } } }',
        );
    });

    it("omits SEQUENCE extensions on encode", () => {
        const extra = new BERElement(ASN1TagClass.context, ASN1Construction.primitive, 13, null);
        const encoded = encodeAssertion(BERElement.fromSequence([
            implicit(0, decodeInteger({}, "7") as BERElement),
            extra,
        ]));
        expect(Buffer.from(encoded).toString("utf-8")).toBe("{ serialNumber 7 }");
    });

    it("decodes only the bytes in a Uint8Array view", () => {
        const value = Buffer.from('{ serialNumber 5, issuer rdnSequence:"cn=CA,c=US" }', "utf-8");
        const backing = Buffer.concat([ Buffer.from([ 0xff ]), value, Buffer.from([ 0xff ]) ]);
        const decoded = decodeAssertion(backing.subarray(1, backing.length - 1));
        expect(decoded.sequence[0].integer).toBe(5);
    });

    it("encodes BER built from tagged components", () => {
        const encoded = encodeAssertion(BERElement.fromSequence([
            implicit(0, decodeInteger({}, "5") as BERElement),
            explicit(1, decodeDN({}, "cn=CA,c=US")),
            implicit(7, bitString([ 1, 0, 0, 0, 0, 1 ])),
            explicit(8, new BERElement(
                ASN1TagClass.universal,
                ASN1Construction.primitive,
                ASN1UniversalType.enumerated,
                1,
            )),
            implicit(9, BERElement.fromSequence([ decodeOid({}, "2.5.29.32.0") ])),
        ]));
        expect(Buffer.from(encoded).toString("utf-8")).toBe(
            '{ serialNumber 5, issuer rdnSequence:"cn=CA,c=US", keyUsage { digitalSignature, keyCertSign }, subjectAltName builtinNameForm:rfc822Name, policy { 2.5.29.32.0 } }',
        );
    });

    it.each([
        "{ extra 1 }",
        "{ issuer rdnSequence:\"cn=CA,c=US\", serialNumber 5 }",
        "{ serialNumber 5, serialNumber 6 }",
        "{ authorityKeyIdentifier { authorityCertIssuer { dNSName:\"example.com\" } } }",
        "{ nameConstraints {} }",
        "{ keyUsage { digitalSignature, digitalSignature } }",
        "{ subjectAltName builtinNameForm:otherName }",
        '{ certificateValid utcTime:260102030405Z }',
        "{ x400Address:\"C=US\" }",
        "{ serialNumber 5 } trailing",
    ])("rejects invalid CertificateAssertion syntax %j", (text) => {
        expect(() => decodeAssertion(text)).toThrow();
        expect(() => decodeAssertion(Buffer.from(text, "utf-8"))).toThrow();
    });
});
