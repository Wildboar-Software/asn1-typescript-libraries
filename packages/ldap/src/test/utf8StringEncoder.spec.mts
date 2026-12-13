import { ASN1Construction, ASN1TagClass, ASN1UniversalType, BERElement, CERElement, DERElement, type ASN1Element } from "@wildboar/asn1";
import { describe, expect, it } from "vitest";
import * as bufferModule from "node:buffer";
import { directoryString, dnsString, intEmailString, jidString } from "../lib/syntaxEncoders.mjs";

const encoders = [
    ["directoryString", directoryString],
    ["dnsString", dnsString],
    ["intEmailString", intEmailString],
    ["jidString", jidString],
] as const;

describe("UTF8String encoding", () => {
    it.skipIf(typeof bufferModule.isUtf8 !== "function").each(encoders)("%s copies valid primitive BER, CER and DER octets without decoding", (_name, encode) => {
        for (const Element of [BERElement, CERElement, DERElement]) {
            for (const text of ["", "ASCII", "\uFEFFé東京😀", "\0"]) {
                const input = Buffer.from(text);
                const backing = Buffer.concat([Buffer.from([0xff]), input, Buffer.from([0xff])]);
                const element = new Element(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.utf8String);
                element.value = backing.subarray(1, -1);
                Object.defineProperty(element, "utf8String", {
                    get: () => { throw new Error("unexpected UTF8String decoding"); },
                });
                const output = encode({}, element);
                expect(Buffer.from(output)).toEqual(input);
                output.fill(0);
                expect(Buffer.from(element.value)).toEqual(input);
            }
        }
    });

    it.each(encoders)("%s retains constructed BER handling", (_name, encode) => {
        const first = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.octetString);
        first.octetString = Buffer.from("Hello ");
        const second = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.octetString);
        second.octetString = Buffer.from("é");
        const element = new BERElement();
        element.sequence = [first, second];
        element.tagNumber = ASN1UniversalType.utf8String;
        expect(Buffer.from(encode({}, element)).toString("utf-8")).toBe("Hello é");
    });

    it("keeps existing tag handling", () => {
        const tagged = new BERElement(ASN1TagClass.context, ASN1Construction.primitive, 0);
        tagged.value = Buffer.from("hello");
        expect(() => directoryString({}, tagged)).toThrow();
        for (const encode of [dnsString, intEmailString, jidString]) {
            expect(Buffer.from(encode({}, tagged)).toString()).toBe("hello");
        }
    });

    it.each(encoders)("%s falls back for unfamiliar element implementations", (_name, encode) => {
        const element = {
            tagClass: ASN1TagClass.universal,
            tagNumber: ASN1UniversalType.utf8String,
            construction: ASN1Construction.primitive,
            get utf8String() { return "custom"; },
        } as ASN1Element;
        expect(Buffer.from(encode({}, element)).toString()).toBe("custom");
    });
});
