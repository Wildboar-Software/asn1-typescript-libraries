import { ASN1Construction, ASN1TagClass, ASN1UniversalType, BERElement, CERElement, DERElement, type ASN1Element } from "@wildboar/asn1";
import * as bufferModule from "node:buffer";
import { describe, expect, it } from "vitest";
import { ia5String } from "../lib/syntaxEncoders.mjs";

const encode = (value: ASN1Element) => ia5String({}, value);

describe("IA5String encoding", () => {
    it.skipIf(typeof bufferModule.isAscii !== "function")(
        "copies primitive BER, CER and DER ASCII octets without decoding or aliasing",
        () => {
            for (const Element of [BERElement, CERElement, DERElement]) {
                for (const input of [new Uint8Array(), Uint8Array.from({ length: 128 }, (_, i) => i)]) {
                    const backing = Buffer.concat([Buffer.from([0xff]), input, Buffer.from([0xff])]);
                    const element = new Element(ASN1TagClass.context, ASN1Construction.primitive, 2);
                    element.value = backing.subarray(1, -1);
                    Object.defineProperty(element, "ia5String", {
                        get: () => { throw new Error("unexpected IA5String decoding"); },
                    });
                    const first = encode(element);
                    const second = encode(element);
                    expect(Buffer.from(first)).toEqual(Buffer.from(input));
                    first.fill(0);
                    expect(Buffer.from(second)).toEqual(Buffer.from(input));
                    expect(Buffer.from(element.value)).toEqual(Buffer.from(input));
                }
            }
        },
    );

    it.skip("preserves existing behavior for non-ASCII and malformed UTF-8", () => {
        for (const Element of [BERElement, CERElement, DERElement]) {
            for (const hex of ["c3a9", "ff", "c0af", "e282", "efbbbfff"]) {
                const element = new Element(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.ia5String);
                element.value = Buffer.from(hex, "hex");
                expect(Buffer.from(encode(element))).toEqual(Buffer.from(element.ia5String));
            }
        }
    });

    it("retains constructed BER handling and DER rejection", () => {
        const first = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.octetString);
        const second = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.octetString);
        first.octetString = Buffer.from("Hello ");
        second.octetString = Buffer.from("world");
        const constructed = new BERElement();
        constructed.sequence = [first, second];
        constructed.tagNumber = ASN1UniversalType.ia5String;
        expect(Buffer.from(encode(constructed)).toString()).toBe("Hello world");
        const der = new DERElement(ASN1TagClass.universal, ASN1Construction.constructed, ASN1UniversalType.ia5String);
        expect(() => encode(der)).toThrow();
    });

    it("uses the IA5String getter for unfamiliar element implementations", () => {
        const element = {
            construction: ASN1Construction.primitive,
            get ia5String() { return "custom"; },
        } as ASN1Element;
        expect(Buffer.from(encode(element)).toString()).toBe("custom");
    });
});
