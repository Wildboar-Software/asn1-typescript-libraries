import {
    ASN1Construction,
    ASN1TagClass,
    BERElement,
    CERElement,
    DERElement,
    ObjectIdentifier,
    type ASN1Element,
} from "@wildboar/asn1";
import { BER, CER, DER, _encodePrintableString, _encodeUTF8String } from "@wildboar/asn1/functional";
import { describe, expect, it } from "vitest";
import {
    AttributeTypeAndValue,
    _decode_AttributeTypeAndValue,
    _encode_AttributeTypeAndValue,
} from "./AttributeTypeAndValue.ta.mjs";
import { _decode_RelativeDistinguishedName, _encode_RelativeDistinguishedName } from "./RelativeDistinguishedName.ta.mjs";
import { _decode_RDNSequence, _encode_RDNSequence } from "./RDNSequence.ta.mjs";
import { _encode_DistinguishedName } from "./DistinguishedName.ta.mjs";
import { _encode_Name } from "./Name.ta.mjs";

const cn = ObjectIdentifier.fromString("2.5.4.3");
const c = ObjectIdentifier.fromString("2.5.4.6");
const country = new AttributeTypeAndValue(c, _encodePrintableString("US", DER));
const common = new AttributeTypeAndValue(cn, _encodePrintableString("Z", DER));
const hex = (element: ASN1Element): string => Buffer.from(element.toBytes()).toString("hex");

describe("DN encoding rules", () => {
    it("honors DER for an attribute and retains caller-supplied open values", () => {
        const value = new DERElement(ASN1TagClass.context, ASN1Construction.primitive, 2);
        value.value = Uint8Array.of(0x42);
        const extension = _encodeUTF8String("extension", DER);
        const atav = new AttributeTypeAndValue(cn, value, [extension]);
        const encoded = _encode_AttributeTypeAndValue(atav, DER);
        expect(DERElement.isElement(encoded)).toBe(true);
        expect(DERElement.isElement(encoded.sequence[0])).toBe(true);
        expect(hex(encoded.sequence[1])).toBe(hex(value));
        expect(hex(encoded.sequence[2])).toBe(hex(extension));
        expect(hex(encoded)).toBe("301306035504038201420c09657874656e73696f6e");
    });

    it("sorts SET OF by complete DER encodings without mutating the RDN", () => {
        const rdn = [country, common];
        const first = _encode_RelativeDistinguishedName(rdn, DER);
        const second = _encode_RelativeDistinguishedName([common, country], DER);
        expect(DERElement.isElement(first)).toBe(true);
        expect(hex(first)).toBe("31153008060355040313015a3009060355040613025553");
        expect(hex(second)).toBe(hex(first));
        expect(rdn).toEqual([country, common]);
        expect(_decode_RelativeDistinguishedName(first).map((atav) => atav.type_.toString()))
            .toEqual(["2.5.4.3", "2.5.4.6"]);
    });

    it("encodes parsed values whose existing octets are already DER-canonical", () => {
        const parsedCountry = AttributeTypeAndValue.fromStringX520("c=US");
        const parsedCommon = AttributeTypeAndValue.fromStringX520("cn=Z");
        expect(BERElement.isElement(parsedCountry.value)).toBe(true);
        expect(hex(_encode_RelativeDistinguishedName([parsedCountry, parsedCommon], DER)))
            .toBe("31153008060355040313015a3009060355040613025553");
    });

    it("sorts equal-length DER components by their complete octets", () => {
        const countryZ = new AttributeTypeAndValue(c, _encodePrintableString("Z", DER));
        const commonA = new AttributeTypeAndValue(cn, _encodePrintableString("A", DER));
        expect(hex(_encode_RelativeDistinguishedName([countryZ, commonA], DER)))
            .toBe("3114300806035504031301413008060355040613015a");
    });

    it("does not rewrite open values even when their BER contents are not DER", () => {
        const value = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, 1);
        value.value = Uint8Array.of(0x01); // BER TRUE, but DER TRUE must be 0xff.
        const encoded = _encode_AttributeTypeAndValue(new AttributeTypeAndValue(cn, value), DER);
        expect(hex(encoded.sequence[1])).toBe("010101");
        expect(hex(value)).toBe("010101");
    });

    it("preserves the caller's open-value encoding at the 127-octet boundary", () => {
        const value = _encodeUTF8String("a".repeat(127), DER);
        const original = value.toBytes();
        const encoded = _encode_AttributeTypeAndValue(new AttributeTypeAndValue(cn, value), DER);
        expect(Buffer.from(encoded.value.subarray(5))).toEqual(original);
    });

    it("snapshots open DER values before computing lengths and sorting", () => {
        const value = _encodePrintableString("Z", DER);
        const atav = new AttributeTypeAndValue(cn, value);
        const attribute = _encode_AttributeTypeAndValue(atav, DER);
        const rdn = _encode_RelativeDistinguishedName([country, atav], DER);
        value.printableString = "A much longer value";
        expect(hex(attribute)).toBe("3008060355040313015a");
        expect(hex(rdn)).toBe("31153008060355040313015a3009060355040613025553");
    });

    it("honors BER and preserves SET OF input order", () => {
        const encoded = _encode_RelativeDistinguishedName([country, common], BER);
        expect(BERElement.isElement(encoded)).toBe(true);
        expect(hex(encoded)).toBe("311530090603550406130255533008060355040313015a");
        expect(BERElement.isElement(_encode_AttributeTypeAndValue(common))).toBe(true);
    });

    it("uses DER throughout sequences, distinguished names and Name without reversing RDNs", () => {
        const rdns = [[country], [common]];
        const sequence = _encode_RDNSequence(rdns, DER);
        const distinguishedName = _encode_DistinguishedName(rdns, DER);
        const name = _encode_Name({ rdnSequence: rdns }, DER);
        expect(DERElement.isElement(sequence)).toBe(true);
        expect(DERElement.isElement(distinguishedName)).toBe(true);
        expect(DERElement.isElement(name)).toBe(true);
        expect(sequence.sequence.every((element) => DERElement.isElement(element))).toBe(true);
        expect(hex(name)).toBe(hex(sequence));
        expect(hex(distinguishedName)).toBe(hex(sequence));
        expect(hex(_encode_Name({ rdnSequence: [[country, common]] }, DER)))
            .toBe("301731153008060355040313015a3009060355040613025553");
        expect(_decode_RDNSequence(sequence).map((rdn) => rdn[0].type_.toString()))
            .toEqual(["2.5.4.6", "2.5.4.3"]);
        expect(rdns).toEqual([[country], [common]]);
    });

    it("encodes an empty name with the requested rules", () => {
        expect(hex(_encode_RDNSequence([], DER))).toBe("3000");
        expect(hex(_encode_Name({ rdnSequence: [] }, DER))).toBe("3000");
        expect(BERElement.isElement(_encode_RDNSequence([]))).toBe(true);
    });

    it("honors a custom DER element getter through all generated layers", () => {
        const created: ASN1Element[] = [];
        const factory = (): ASN1Element => {
            const element = new DERElement();
            created.push(element);
            return element;
        };
        const encoded = _encode_RDNSequence([[country, common]], factory);
        expect(created).toContain(encoded);
        expect(created.length).toBeGreaterThanOrEqual(6);
        expect(DERElement.isElement(encoded)).toBe(true);
        expect(hex(encoded)).toBe("301731153008060355040313015a3009060355040613025553");
    });

    it("honors CER and sorts its SET OF components", () => {
        const encoded = _encode_RelativeDistinguishedName([country, common], CER);
        expect(CERElement.isElement(encoded)).toBe(true);
        expect(encoded.sequence.every((element) => CERElement.isElement(element))).toBe(true);
        expect(_decode_RelativeDistinguishedName(encoded).map((atav) => atav.type_.toString()))
            .toEqual(["2.5.4.3", "2.5.4.6"]);
    });

    it.each([
        ["attribute", 120, (atav: AttributeTypeAndValue) => _encode_AttributeTypeAndValue(atav, DER)],
        ["RDN", 118, (atav: AttributeTypeAndValue) => _encode_RelativeDistinguishedName([atav], DER)],
        ["RDN sequence", 116, (atav: AttributeTypeAndValue) => _encode_RDNSequence([[atav]], DER)],
    ] as const)("uses the short DER length form for 127 content octets in an %s", (_name, size, encode) => {
        const atav = new AttributeTypeAndValue(cn, _encodeUTF8String("a".repeat(size), DER));
        const encoded = encode(atav);
        const bytes = encoded.toBytes();
        expect(bytes[1]).toBe(0x7f);
        expect(bytes.length).toBe(129);
        expect(encoded.tlvLength()).toBe(bytes.length);
        expect(Buffer.concat(encoded.toBuffers()).equals(bytes)).toBe(true);
        const destination = new Uint8Array(bytes.length + 3);
        expect(encoded.encodeInto(destination, 3)).toBe(destination.length);
        expect(Buffer.from(destination.subarray(3)).equals(bytes)).toBe(true);
        const decoded = new DERElement();
        expect(decoded.fromBytes(bytes)).toBe(bytes.length);
        if (_name === "attribute") {
            expect(_decode_AttributeTypeAndValue(decoded).type_.toString()).toBe(cn.toString());
        } else if (_name === "RDN") {
            expect(_decode_RelativeDistinguishedName(decoded)[0].type_.toString()).toBe(cn.toString());
        } else {
            expect(_decode_RDNSequence(decoded)[0][0].type_.toString()).toBe(cn.toString());
        }
    });

    it.each([
        ["attribute", 119, (atav: AttributeTypeAndValue) => _encode_AttributeTypeAndValue(atav, DER)],
        ["RDN", 117, (atav: AttributeTypeAndValue) => _encode_RelativeDistinguishedName([atav], DER)],
        ["RDN sequence", 115, (atav: AttributeTypeAndValue) => _encode_RDNSequence([[atav]], DER)],
    ] as const)("uses canonical DER lengths immediately around 127 in an %s", (_name, size, encode) => {
        for (const [extra, expected] of [[0, "7e"], [1, "7f"], [2, "8180"]] as const) {
            const atav = new AttributeTypeAndValue(cn, _encodeUTF8String("a".repeat(size + extra), DER));
            const encoded = encode(atav);
            const bytes = encoded.toBytes();
            expect(Buffer.from(bytes.subarray(1, 1 + expected.length / 2)).toString("hex"))
                .toBe(expected);
            expect(new DERElement().fromBytes(bytes)).toBe(bytes.length);
        }
    });

    it("preserves the custom getter's element at the 127-octet boundary", () => {
        class CustomDERElement extends DERElement {}
        const created: ASN1Element[] = [];
        const factory = (): ASN1Element => {
            const element = new CustomDERElement();
            created.push(element);
            return element;
        };
        const atav = new AttributeTypeAndValue(cn, _encodeUTF8String("a".repeat(120), DER));
        const encoded = _encode_AttributeTypeAndValue(atav, factory);
        expect(created).toContain(encoded);
        expect(encoded).toBeInstanceOf(CustomDERElement);
        for (const method of ["lengthLength", "tagAndLengthBytes", "encodeInto", "appendBuffers"]) {
            expect(Object.hasOwn(encoded, method)).toBe(false);
        }
        expect(encoded.tagAndLengthBytes()).toEqual(Uint8Array.of(0x30, 0x7f));
        expect(Buffer.concat(encoded.toBuffers())).toEqual(encoded.toBytes());

        // The supplied element remains usable if its contents change.
        encoded.value = Uint8Array.of(0x01);
        expect(hex(encoded)).toBe("300101");
        encoded.value = new Uint8Array(128);
        expect(hex(encoded).slice(0, 6)).toBe("308180");
        encoded.value = new Uint8Array(127);
        expect(encoded.toBytes()[1]).toBe(0x7f);
        expect(encoded.lengthLength()).toBe(1);
        expect(encoded.lengthLength(128)).toBe(2);
        encoded.tagClass = ASN1TagClass.context;
        encoded.tagNumber = 201;
        expect(Array.from(encoded.tagAndLengthBytes())).toEqual([0xbf, 0x81, 0x49, 0x7f]);
        expect(encoded.toBytes().length).toBe(encoded.tlvLength());
    });

    it("uses the short DER length form for a 127-octet attribute OID", () => {
        const oid = ObjectIdentifier.fromParts([1, 2, ...Array<number>(126).fill(1)]);
        const atav = new AttributeTypeAndValue(oid, _encodeUTF8String("a", DER));
        const encoded = _encode_AttributeTypeAndValue(atav, DER);
        const bytes = encoded.toBytes();
        const typeOffset = encoded.tagAndLengthBytes().length;
        expect(Array.from(bytes.subarray(typeOffset, typeOffset + 2))).toEqual([0x06, 0x7f]);
        const decoded = new DERElement();
        expect(decoded.fromBytes(bytes)).toBe(bytes.length);
        expect(_decode_AttributeTypeAndValue(decoded).type_.toString()).toBe(oid.toString());
    });

    it("uses the short CER length form for a 127-octet attribute OID", () => {
        const oid = ObjectIdentifier.fromParts([1, 2, ...Array<number>(126).fill(1)]);
        const atav = new AttributeTypeAndValue(oid, _encodeUTF8String("a", CER));
        const encoded = _encode_AttributeTypeAndValue(atav, CER);
        const bytes = encoded.toBytes();
        const typeOffset = encoded.tagAndLengthBytes().length;
        expect(Array.from(bytes.subarray(typeOffset, typeOffset + 2))).toEqual([0x06, 0x7f]);
        const decoded = new CERElement();
        expect(decoded.fromBytes(bytes)).toBe(bytes.length);
        expect(_decode_AttributeTypeAndValue(decoded).type_.toString()).toBe(oid.toString());
    });
});
