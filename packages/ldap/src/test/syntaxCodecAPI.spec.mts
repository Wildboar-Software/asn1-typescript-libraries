import { ASN1Construction, ASN1TagClass, ASN1UniversalType, BERElement, ObjectIdentifier } from "@wildboar/asn1";
import {
    syntaxDecoders,
    syntaxEncoders,
    type DescInfo,
    type InfoObjectClassName,
    type LDAPSyntaxDecoder,
    type LDAPSyntaxDecoderOptions,
    type LDAPSyntaxEncoder,
    type LDAPSyntaxEncoderOptions,
} from "../index.mjs";

const desc: DescInfo = {
    oid: ObjectIdentifier.fromString("2.5.4.3"),
    descriptor: "cn",
    options: ["lang-en", "binary"],
};
const namespace: InfoObjectClassName = "ATTRIBUTE";
const decoderOptions: LDAPSyntaxDecoderOptions = {
    resolveOID: (_name, _namespace) => undefined,
    resolveNamedNumber: (_typeName, _numberName) => undefined,
    getAttributeDecoder: (_description) => syntaxDecoders.integer,
};
const encoderOptions: LDAPSyntaxEncoderOptions = {
    nameOID: (_oid) => undefined,
    nameNumber: (_typeName, _number) => undefined,
    getAttributeEncoder: (_description) => syntaxEncoders.integer,
};

const codecs: { name: string; decode: LDAPSyntaxDecoder; encode: LDAPSyntaxEncoder; input: string }[] = [
    { name: "Bit String", decode: syntaxDecoders.bitString, encode: syntaxEncoders.bitString, input: "'101'B" },
    { name: "Boolean", decode: syntaxDecoders.boolean_, encode: syntaxEncoders.boolean_, input: "true" },
    { name: "Country String", decode: syntaxDecoders.countryString, encode: syntaxEncoders.countryString, input: "US" },
    { name: "Delivery Method", decode: syntaxDecoders.deliveryMethod, encode: syntaxEncoders.deliveryMethod, input: "mhs $ physical" },
    { name: "Directory String", decode: syntaxDecoders.directoryString, encode: syntaxEncoders.directoryString, input: "\uFEFFé😀" },
    { name: "Facsimile Telephone Number", decode: syntaxDecoders.facsimileTelephoneNumber, encode: syntaxEncoders.facsimileTelephoneNumber, input: "+1 234$twoDimensional$fineResolution" },
    { name: "Generalized Time", decode: syntaxDecoders.generalizedTime, encode: syntaxEncoders.generalizedTime, input: "20260102030405Z" },
    { name: "IA5 String", decode: syntaxDecoders.ia5String, encode: syntaxEncoders.ia5String, input: "A\0B" },
    { name: "Integer", decode: syntaxDecoders.integer, encode: syntaxEncoders.integer, input: "-9007199254740993" },
    { name: "JPEG", decode: syntaxDecoders.jpeg, encode: syntaxEncoders.jpeg, input: "jpeg" },
    { name: "Name and Optional UID", decode: syntaxDecoders.nameAndOptionalUID, encode: syntaxEncoders.nameAndOptionalUID, input: "cn=Alice,o=Test,c=GB#'0101'B" },
    { name: "Numeric String", decode: syntaxDecoders.numericString, encode: syntaxEncoders.numericString, input: "12 34" },
    { name: "Octet String", decode: syntaxDecoders.octetString, encode: syntaxEncoders.octetString, input: "a\0b" },
    { name: "OID", decode: syntaxDecoders.oid, encode: syntaxEncoders.oid, input: "2.5.4.3" },
    { name: "Other Mailbox", decode: syntaxDecoders.otherMailbox, encode: syntaxEncoders.otherMailbox, input: " X $ a$b " },
    { name: "Postal Address", decode: syntaxDecoders.postalAddress, encode: syntaxEncoders.postalAddress, input: String.raw`a\24b$path\5Cname` },
    { name: "Substring Assertion", decode: syntaxDecoders.substringAssertion, encode: syntaxEncoders.substringAssertion, input: String.raw`Sam*\2A*J\5C*Part` },
    { name: "Printable String", decode: syntaxDecoders.printableString, encode: syntaxEncoders.printableString, input: "ABC 123" },
    { name: "Telephone Number", decode: syntaxDecoders.telephoneNumber, encode: syntaxEncoders.telephoneNumber, input: "+1 234" },
    { name: "Telex Number", decode: syntaxDecoders.telexNumber, encode: syntaxEncoders.telexNumber, input: "12345$023$ANSWERB" },
    { name: "UTC Time", decode: syntaxDecoders.utcTime, encode: syntaxEncoders.utcTime, input: "260102030405Z" },
    { name: "UUID", decode: syntaxDecoders.uuid, encode: syntaxEncoders.uuid, input: "597ae2f6-16a6-1027-98f4-d28b5365dc14" },
    { name: "CertificateExactAssertion", decode: syntaxDecoders.certificateExactAssertion, encode: syntaxEncoders.certificateExactAssertion, input: '{ serialNumber 5, issuer rdnSequence:"cn=CA,c=US" }' },
    { name: "CertificateAssertion", decode: syntaxDecoders.certificateAssertion, encode: syntaxEncoders.certificateAssertion, input: '{ serialNumber 5, issuer rdnSequence:"cn=CA,c=US", keyUsage { digitalSignature } }' },
    { name: "CertificatePairExactAssertion", decode: syntaxDecoders.certificatePairExactAssertion, encode: syntaxEncoders.certificatePairExactAssertion, input: '{ issuedToThisCAAssertion { serialNumber 5, issuer rdnSequence:"cn=CA,c=US" } }' },
    { name: "CertificatePairAssertion", decode: syntaxDecoders.certificatePairAssertion, encode: syntaxEncoders.certificatePairAssertion, input: '{ issuedToThisCAAssertion { serialNumber 5, keyUsage { digitalSignature } } }' },
    { name: "CertificateListExactAssertion", decode: syntaxDecoders.certificateListExactAssertion, encode: syntaxEncoders.certificateListExactAssertion, input: '{ issuer rdnSequence:"cn=CA,c=US", thisUpdate utcTime:"260102030405Z" }' },
    { name: "CertificateListAssertion", decode: syntaxDecoders.certificateListAssertion, encode: syntaxEncoders.certificateListAssertion, input: '{ issuer rdnSequence:"cn=CA,c=US", minCRLNumber 1, reasonFlags { keyCompromise } }' },
    { name: "AlgorithmIdentifier", decode: syntaxDecoders.algorithmIdentifier, encode: syntaxEncoders.algorithmIdentifier, input: "{ algorithm 1.2.840.113549.1.1.1, parameters NULL }" },
    { name: "PwdVocabularyDescription", decode: syntaxDecoders.pwdVocabularyDescription, encode: syntaxEncoders.pwdVocabularyDescription, input: "{ noDictionaryWords, noPersonNames }" },
    { name: "PwdAlphabetDescription", decode: syntaxDecoders.pwdAlphabetDescription, encode: syntaxEncoders.pwdAlphabetDescription, input: '{ "abcdefghijklmnopqrstuvwxyz", "0123456789" }' },
    { name: "UserPwdDescription", decode: syntaxDecoders.userPwdDescription, encode: syntaxEncoders.userPwdDescription, input: 'clear:"s3cret"' },
    { name: "PwdEncAlgDescription", decode: syntaxDecoders.pwdEncAlgDescription, encode: syntaxEncoders.pwdEncAlgDescription, input: "{ algorithm 1.2.840.113549.1.1.1, parameters NULL }" },
    { name: "Certificate", decode: syntaxDecoders.certificate, encode: syntaxEncoders.certificate, input: "\x02\x01\x05" },
    { name: "Certificate List", decode: syntaxDecoders.certificateList, encode: syntaxEncoders.certificateList, input: "\x02\x01\x05" },
    { name: "Certificate Pair", decode: syntaxDecoders.certificatePair, encode: syntaxEncoders.certificatePair, input: "\x02\x01\x05" },
    { name: "Supported Algorithm", decode: syntaxDecoders.supportedAlgorithm, encode: syntaxEncoders.supportedAlgorithm, input: "\x02\x01\x05" },
    { name: "NULL", decode: syntaxDecoders.null_, encode: syntaxEncoders.null_, input: "NULL" },
    { name: "Country String 3c", decode: syntaxDecoders.countryString3c, encode: syntaxEncoders.countryString3c, input: "USA" },
    { name: "Country String 3n", decode: syntaxDecoders.countryString3n, encode: syntaxEncoders.countryString3n, input: "123" },
    { name: "DNS String", decode: syntaxDecoders.dnsString, encode: syntaxEncoders.dnsString, input: "tést.example" },
];

describe("ADR 0016 LDAP syntax codecs", () => {
    it.each(codecs)("$name accepts string and octet input with optional context", ({ decode, encode, input }) => {
        const fromString = decode(desc, input);
        const fromOctets = decode(desc, Buffer.from(input, "utf-8"), decoderOptions);
        expect(Buffer.from(fromString.toBytes())).toEqual(Buffer.from(fromOctets.toBytes()));
        const encoded = encode(desc, fromString, encoderOptions);
        expect(encoded).toBeInstanceOf(Uint8Array);
        expect(Buffer.from(encode(desc, fromOctets))).toEqual(Buffer.from(encoded));
    });

    it("Fax accepts octet input with optional context", () => {
        const input = Uint8Array.of(0xa3, 0x06, 0x30, 0x04, 0x31, 0x00, 0x30, 0x00);
        const decoded = syntaxDecoders.fax(desc, input, decoderOptions);
        const encoded = syntaxEncoders.fax(desc, decoded, encoderOptions);
        expect(encoded).toBeInstanceOf(Uint8Array);
        expect(Buffer.from(encoded)).toEqual(Buffer.from(input));
        expect(Buffer.from(syntaxEncoders.fax(desc, decoded))).toEqual(Buffer.from(encoded));
    });

    it("preserves binary octets and UTF-8-encodes string input", () => {
        const binary = Uint8Array.from([0x00, 0x80, 0xff]);
        expect(Array.from(syntaxDecoders.octetString(desc, binary).octetString)).toEqual(Array.from(binary));
        expect(Buffer.from(syntaxDecoders.octetString(desc, "é").octetString)).toEqual(Buffer.from("é"));
        expect(Array.from(syntaxDecoders.jpeg(desc, binary).octetString)).toEqual(Array.from(binary));
    });

    it("does not retain mutable input octet views", () => {
        const input = Uint8Array.from([0x00, 0x80, 0xff]);
        const octets = syntaxDecoders.octetString(desc, input);
        const jpeg = syntaxDecoders.jpeg(desc, input);
        input.fill(0);
        expect(Array.from(octets.octetString)).toEqual([0x00, 0x80, 0xff]);
        expect(Array.from(jpeg.octetString)).toEqual([0x00, 0x80, 0xff]);
    });

    it("preserves large OID arcs from string input", () => {
        const text = "2.25.9007199254740993";
        expect(syntaxDecoders.oid(desc, text).objectIdentifier.nodesBigAndSmall.join(".")).toBe(text);
    });

    it("accepts context for encoder-only syntaxes", () => {
        const value = syntaxDecoders.directoryString(desc, "user@example.test");
        expect(Buffer.from(syntaxEncoders.intEmailString(desc, value, encoderOptions)).toString())
            .toBe("user@example.test");
        expect(Buffer.from(syntaxEncoders.jidString(desc, value)).toString()).toBe("user@example.test");

        const zone = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.printableString, "33U");
        const east = syntaxDecoders.numericString(desc, "123");
        const north = syntaxDecoders.numericString(desc, "456");
        const coordinates = BERElement.fromSequence([zone, east, north]);
        expect(Buffer.from(syntaxEncoders.utmCoords(desc, coordinates, encoderOptions)).toString())
            .toBe('{ zone "33U", easting "123", northing "456" }');
    });

    it("exposes namespace and nested codec lookups in the option types", () => {
        expect(decoderOptions.resolveOID?.("cn", namespace)).toBeUndefined();
        expect(decoderOptions.resolveNamedNumber?.("INTEGER", "one")).toBeUndefined();
        const decoded = decoderOptions.getAttributeDecoder?.(desc)?.(desc, "5", decoderOptions);
        expect(decoded?.integer).toBe(5);
        expect(encoderOptions.nameOID?.(desc.oid!)).toBeUndefined();
        expect(encoderOptions.nameNumber?.("INTEGER", 5)).toBeUndefined();
        expect(Buffer.from(encoderOptions.getAttributeEncoder?.(desc)?.(desc, decoded!, encoderOptions) ?? []))
            .toEqual(Buffer.from("5"));
    });

    it.each(["\ud800", "\udc00"])("rejects ill-formed Unicode string input %j", (input) => {
        expect(() => syntaxDecoders.directoryString(desc, input)).toThrow();
        expect(() => syntaxDecoders.postalAddress(desc, input)).toThrow();
        expect(() => syntaxDecoders.ia5String(desc, input)).toThrow();
        expect(() => syntaxDecoders.octetString(desc, input)).toThrow();
        expect(() => syntaxDecoders.dnsString(desc, input)).toThrow();
        expect(() => syntaxDecoders.substringAssertion(desc, input)).toThrow();
    });

    it.each([
        "+1 512 315 0280",
        "+1-512-315-0280",
        "+61 3 9896 7830",
        "5123150280",
        "1",
        "+1",
        "1-2 3",
        "123456789012345",
        "+1-2-3-4-5-6-7-8-9-0-1-2-3-4-5",
    ])("accepts valid Telephone Number %j", (input) => {
        const decoded = syntaxDecoders.telephoneNumber(desc, input);
        expect(decoded.printableString).toBe(input);
        expect(Buffer.from(syntaxDecoders.telephoneNumber(desc, Buffer.from(input, "utf-8")).toBytes()))
            .toEqual(Buffer.from(decoded.toBytes()));
        expect(Buffer.from(syntaxEncoders.telephoneNumber(desc, decoded)).toString()).toBe(input);
    });

    it.each([
        "",
        "+",
        " ",
        "-",
        "+ ",
        "+-1",
        "+ 1",
        "+- 1",
        " 1",
        "-1",
        " +1",
        "1 ",
        "1-",
        "+1 ",
        "+1-",
        "1  2",
        "1--2",
        "1- 2",
        "1 -2",
        "1 - 2",
        "++1",
        "1+2",
        "+1+2",
        "abc",
        "+1 (512) 315-0280",
        "1.2",
        "１２",
        "1234567890123456",
        "+1-2-3-4-5-6-7-8-9-0-1-2-3-4-5-6",
        "12345678901234567890123456789012",
        "123456789012345678901234567890123",
        "+1-2-3-4-5-6-7-8-9-0-1-2-3-4-5-67",
    ])("rejects invalid Telephone Number %j", (input) => {
        expect(() => syntaxDecoders.telephoneNumber(desc, input)).toThrow();
        expect(() => syntaxDecoders.telephoneNumber(desc, Buffer.from(input, "utf-8"))).toThrow();
    });

    it.each([
        "+",
        "+ 1",
        " 1",
        "1 ",
        "1-",
        "1--2",
        "1- 2",
        "1 -2",
        "++1",
        "abc",
        "+1 (512) 315-0280",
        "1234567890123456",
        "123456789012345678901234567890123",
    ])("rejects encoding invalid Telephone Number %j", (input) => {
        const printable = syntaxDecoders.printableString(desc, input);
        expect(() => syntaxEncoders.telephoneNumber(desc, printable)).toThrow();
    });

    it.each([
        { decode: syntaxDecoders.bitString, input: "'é'B" },
        { decode: syntaxDecoders.boolean_, input: "trué" },
        { decode: syntaxDecoders.integer, input: "１２" },
        { decode: syntaxDecoders.ia5String, input: "é" },
        { decode: syntaxDecoders.postalAddress, input: String.raw`line\00` },
        { decode: syntaxDecoders.uuid, input: "597ae2f6-16a6-1027-98f4-d28b5365dc1g" },
    ])("rejects invalid string input $input", ({ decode, input }) => {
        expect(() => decode(desc, input)).toThrow();
    });
});
