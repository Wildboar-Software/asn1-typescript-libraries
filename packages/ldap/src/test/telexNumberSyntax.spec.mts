import {
    ASN1Construction,
    ASN1TagClass,
    ASN1UniversalType,
    BERElement,
    type ASN1Element,
} from "@wildboar/asn1";
import { telexNumber as decodeWithContext } from "../lib/syntaxDecoders.mjs";
import { telexNumber as encodeWithContext } from "../lib/syntaxEncoders.mjs";
import { printableString } from "../lib/syntaxDecoders.mjs";

const decodeTelex = (value: Uint8Array | string) => decodeWithContext({}, value);
const encodeTelex = (value: ASN1Element) => encodeWithContext({}, value);

function field(text: string): BERElement {
    return printableString({}, text) as BERElement;
}

function constructedPrintable(text: string): BERElement {
    const mid = Math.ceil(text.length / 2);
    const first = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.octetString);
    const second = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.octetString);
    first.octetString = Buffer.from(text.slice(0, mid));
    second.octetString = Buffer.from(text.slice(mid));
    const el = new BERElement();
    el.sequence = [ first, second ];
    el.tagNumber = ASN1UniversalType.printableString;
    return el;
}

function telex(
    actualNumber: string,
    countryCode: string,
    answerback: string,
    extra?: ASN1Element,
): BERElement {
    return BERElement.fromSequence([
        field(actualNumber),
        field(countryCode),
        field(answerback),
        extra,
    ]);
}

describe("RFC 4517 Telex Number syntax", () => {
    it("decodes the RFC example value", () => {
        const decoded = decodeTelex("12345$023$ANSWERB");
        const [ actualNumber, countryCode, answerback, ...rest ] = decoded.sequence;
        expect(rest).toHaveLength(0);
        expect(actualNumber.printableString).toBe("12345");
        expect(countryCode.printableString).toBe("023");
        expect(answerback.printableString).toBe("ANSWERB");
        expect(Buffer.from(encodeTelex(decoded)).toString("ascii")).toBe("12345$023$ANSWERB");
    });

    it("accepts minimum and maximum field lengths", () => {
        const min = "A$B$C";
        expect(Buffer.from(encodeTelex(decodeTelex(min))).toString("ascii")).toBe(min);
        const max = `${"N".repeat(14)}$${"C".repeat(4)}$${"A".repeat(8)}`;
        expect(Buffer.from(encodeTelex(decodeTelex(max))).toString("ascii")).toBe(max);
    });

    it("preserves PrintableString spaces in fields", () => {
        const text = "12 34$0 3$AB CD";
        const decoded = decodeTelex(text);
        expect(decoded.sequence.map((el) => el.printableString))
            .toEqual([ "12 34", "0 3", "AB CD" ]);
        expect(Buffer.from(encodeTelex(decoded)).toString("ascii")).toBe(text);
    });

    it("decodes only the bytes in a Uint8Array view", () => {
        const value = Buffer.from("12345$023$ANSWERB");
        const backing = Buffer.concat([ Buffer.from([ 0xff ]), value, Buffer.from([ 0xff ]) ]);
        const decoded = decodeTelex(backing.subarray(1, backing.length - 1));
        expect(decoded.sequence.map((el) => el.printableString))
            .toEqual([ "12345", "023", "ANSWERB" ]);
    });

    it("encodes without changing the input element", () => {
        const value = telex("12345", "023", "ANSWERB");
        const before = Array.from(value.toBytes());
        expect(Buffer.from(encodeTelex(value)).toString("ascii")).toBe("12345$023$ANSWERB");
        expect(Array.from(value.toBytes())).toEqual(before);
    });

    it("encodes constructed BER PrintableString fields", () => {
        expect(Buffer.from(encodeTelex(BERElement.fromSequence([
            constructedPrintable("12345"),
            constructedPrintable("023"),
            constructedPrintable("ANSWERB"),
        ]))).toString("ascii")).toBe("12345$023$ANSWERB");
    });

    it("omits unrecognized SEQUENCE extensions", () => {
        const extra = new BERElement(
            ASN1TagClass.context,
            ASN1Construction.primitive,
            0,
            null,
        );
        expect(Buffer.from(encodeTelex(telex("12345", "023", "ANSWERB", extra))).toString("ascii"))
            .toBe("12345$023$ANSWERB");
        expect(() => encodeTelex(BERElement.fromSequence([]))).toThrow();
        expect(() => encodeTelex(BERElement.fromSequence([
            field("12345"),
            field("023"),
        ]))).toThrow();
    });

    it.each([
        "",
        "12345",
        "12345$023",
        "12345$023$",
        "$023$ANSWERB",
        "12345$$ANSWERB",
        "12345$023$ANSWERB$",
        "12345$023$ANSWERB$X",
        `${"N".repeat(15)}$023$ANSWERB`,
        `12345$023$${"A".repeat(9)}`,
        "12345$02*$ANSWERB",
    ])("rejects invalid Telex Number syntax %j", (text) => {
        expect(() => decodeTelex(text)).toThrow();
        expect(() => decodeTelex(Buffer.from(text, "utf-8"))).toThrow();
    });

    it("rejects a country code longer than four characters", () => {
        expect(() => decodeTelex("12345$02345$ANSWERB")).toThrow();
        expect(() => encodeTelex(telex("12345", "02345", "ANSWERB"))).toThrow();
    });
});
