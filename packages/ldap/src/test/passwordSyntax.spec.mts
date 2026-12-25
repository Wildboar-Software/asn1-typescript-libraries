import {
    ASN1Construction,
    ASN1TagClass,
    ASN1UniversalType,
    BERElement,
    type ASN1Element,
} from "@wildboar/asn1";
import {
    pwdVocabularyDescription as decodeVocabulary,
    pwdAlphabetDescription as decodeAlphabet,
    userPwdDescription as decodeUserPwd,
    pwdEncAlgDescription as decodeEncAlg,
    algorithmIdentifier as decodeAlgorithm,
} from "../lib/syntaxDecoders.mjs";
import {
    pwdVocabularyDescription as encodeVocabulary,
    pwdAlphabetDescription as encodeAlphabet,
    userPwdDescription as encodeUserPwd,
    pwdEncAlgDescription as encodeEncAlg,
} from "../lib/syntaxEncoders.mjs";
import { oid as decodeOid } from "../lib/syntaxDecoders.mjs";

const decodeVocab = (value: Uint8Array | string) => decodeVocabulary({}, value);
const encodeVocab = (value: ASN1Element) => encodeVocabulary({}, value);
const decodeAlpha = (value: Uint8Array | string) => decodeAlphabet({}, value);
const encodeAlpha = (value: ASN1Element) => encodeAlphabet({}, value);
const decodePwd = (value: Uint8Array | string) => decodeUserPwd({}, value);
const encodePwd = (value: ASN1Element) => encodeUserPwd({}, value);

describe("X.520 pwdVocabularyDescription syntax", () => {
    it("round-trips named bits", () => {
        const text = "{ noDictionaryWords, noGeographicalNames }";
        const decoded = decodeVocab(text);
        expect(Array.from(decoded.bitString)).toEqual([ 1, 0, 1 ]);
        expect(Buffer.from(encodeVocab(decoded)).toString("utf-8")).toBe(text);
    });

    it("decodes a bstring and encodes named bits", () => {
        const decoded = decodeVocab("'010'B");
        expect(Array.from(decoded.bitString)).toEqual([ 0, 1, 0 ]);
        expect(Buffer.from(encodeVocab(decoded)).toString("utf-8")).toBe("{ noPersonNames }");
    });

    it("round-trips an empty bit list", () => {
        expect(Buffer.from(encodeVocab(decodeVocab("{}"))).toString("utf-8")).toBe("{}");
    });

    it.each([
        "{ noDictionaryWords, noDictionaryWords }",
        "{ unknownBit }",
        "{ noDictionaryWords } trailing",
    ])("rejects invalid PwdVocabulary syntax %j", (text) => {
        expect(() => decodeVocab(text)).toThrow();
    });
});

describe("X.520 pwdAlphabetDescription syntax", () => {
    it("round-trips UTF8String classes, including an empty SEQUENCE", () => {
        const text = '{ "abcdefghijklmnopqrstuvwxyz", "0123456789" }';
        const decoded = decodeAlpha(text);
        expect(decoded.sequence.map((el) => el.utf8String)).toEqual([
            "abcdefghijklmnopqrstuvwxyz",
            "0123456789",
        ]);
        expect(Buffer.from(encodeAlpha(decoded)).toString("utf-8")).toBe(text);
        expect(Buffer.from(encodeAlpha(decodeAlpha("{}"))).toString("utf-8")).toBe("{}");
    });

    it("GSER-quotes double quotes in an alphabet string", () => {
        const decoded = decodeAlpha('{ "A""B" }');
        expect(decoded.sequence[0].utf8String).toBe("A\"B");
        expect(Buffer.from(encodeAlpha(decoded)).toString("utf-8")).toBe('{ "A""B" }');
    });

    it("encodes a constructed UTF8String alphabet class", () => {
        const first = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.octetString);
        const second = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.octetString);
        first.octetString = Buffer.from("ab");
        second.octetString = Buffer.from("cd");
        const constructed = new BERElement();
        constructed.sequence = [ first, second ];
        constructed.tagNumber = ASN1UniversalType.utf8String;
        expect(Buffer.from(encodeAlpha(BERElement.fromSequence([ constructed ]))).toString("utf-8")).toBe('{ "abcd" }');
    });

    it("rejects trailing bytes", () => {
        expect(() => decodeAlpha('{ "a" } trailing')).toThrow();
    });
});

describe("X.520 userPwdDescription syntax", () => {
    const rsa = "{ algorithm 1.2.840.113549.1.1.1, parameters NULL }";
    const encrypted = `encrypted:{ algorithmIdentifier ${rsa}, encryptedString '00'H }`;

    it("round-trips a clear password", () => {
        const text = 'clear:"s3cret"';
        const decoded = decodePwd(text);
        expect(decoded.tagNumber).toBe(ASN1UniversalType.utf8String);
        expect(decoded.utf8String).toBe("s3cret");
        expect(Buffer.from(encodePwd(decoded)).toString("utf-8")).toBe(text);
    });

    it("encodes a constructed UTF8String clear password", () => {
        const first = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.octetString);
        const second = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.octetString);
        first.octetString = Buffer.from("s3");
        second.octetString = Buffer.from("cret");
        const constructed = new BERElement();
        constructed.sequence = [ first, second ];
        constructed.tagNumber = ASN1UniversalType.utf8String;
        expect(Buffer.from(encodePwd(constructed)).toString("utf-8")).toBe('clear:"s3cret"');
    });

    it("round-trips an encrypted password", () => {
        const decoded = decodePwd(encrypted);
        expect(decoded.tagNumber).toBe(ASN1UniversalType.sequence);
        expect(decoded.sequence[0].sequence[0].objectIdentifier.toString()).toBe("1.2.840.113549.1.1.1");
        expect(decoded.sequence[1].octetString).toEqual(Buffer.from("00", "hex"));
        expect(Buffer.from(encodePwd(decoded)).toString("utf-8")).toBe(encrypted);
    });

    it("omits encrypted SEQUENCE extensions on encode", () => {
        const extra = new BERElement(ASN1TagClass.context, ASN1Construction.primitive, 0, null);
        const encoded = encodePwd(BERElement.fromSequence([
            decodeAlgorithm({}, rsa),
            new BERElement(
                ASN1TagClass.universal,
                ASN1Construction.primitive,
                ASN1UniversalType.octetString,
                Buffer.from("00", "hex"),
            ),
            extra,
        ]));
        expect(Buffer.from(encoded).toString("utf-8")).toBe(encrypted);
    });

    it.each([
        "hashed:\"x\"",
        'clear:s3cret',
        "encrypted:{}",
        `encrypted:{ encryptedString '00'H, algorithmIdentifier ${rsa} }`,
        'clear:"s3cret" trailing',
    ])("rejects invalid UserPwd syntax %j", (text) => {
        expect(() => decodePwd(text)).toThrow();
    });
});

describe("X.520 pwdEncAlgDescription syntax", () => {
    it("is an alias of AlgorithmIdentifier", () => {
        const text = "{ algorithm 1.2.840.113549.1.1.1, parameters NULL }";
        expect(decodeEncAlg).toBe(decodeAlgorithm);
        expect(Buffer.from(encodeEncAlg({}, decodeEncAlg({}, text))).toString("utf-8")).toBe(text);
        expect(decodeEncAlg({}, text).sequence[0].objectIdentifier.toString()).toBe("1.2.840.113549.1.1.1");
        expect(decodeOid).not.toBe(decodeEncAlg);
    });
});
