import {
    ASN1Construction,
    ASN1TagClass,
    ASN1UniversalType,
    BERElement,
    type ASN1Element,
} from "@wildboar/asn1";
import { BER, _encodePrintableString, _encodeUTF8String } from "@wildboar/asn1/functional";
import { substringAssertion as decodeWithContext } from "../lib/syntaxDecoders.mjs";
import { substringAssertion as encodeWithContext } from "../lib/syntaxEncoders.mjs";

const decodeSubstringAssertion = (value: Uint8Array | string) => decodeWithContext({}, value);
const encodeSubstringAssertion = (value: ASN1Element) => encodeWithContext({}, value);

function explicit(tag: number, text: string, printable = false): BERElement {
    return new BERElement(
        ASN1TagClass.context,
        ASN1Construction.constructed,
        tag,
        printable
            ? _encodePrintableString(text, BER)
            : _encodeUTF8String(text, BER),
    );
}

function pieces(value: ASN1Element): { tag: number; text: string }[] {
    return value.sequence.map((component) => {
        expect(component.tagClass).toBe(ASN1TagClass.context);
        expect(component.construction).toBe(ASN1Construction.constructed);
        return { tag: component.tagNumber, text: component.inner.utf8String };
    });
}

describe("RFC 4517 Substring Assertion syntax", () => {
    it.each([
        { text: "*", tags: [] as { tag: number; text: string }[] },
        { text: "foo*", tags: [{ tag: 0, text: "foo" }] },
        { text: "*foo", tags: [{ tag: 2, text: "foo" }] },
        { text: "foo*bar", tags: [{ tag: 0, text: "foo" }, { tag: 2, text: "bar" }] },
        { text: "*foo*", tags: [{ tag: 1, text: "foo" }] },
        { text: "foo*bar*", tags: [{ tag: 0, text: "foo" }, { tag: 1, text: "bar" }] },
        { text: "*foo*bar", tags: [{ tag: 1, text: "foo" }, { tag: 2, text: "bar" }] },
        {
            text: "Sam*J*Part",
            tags: [{ tag: 0, text: "Sam" }, { tag: 1, text: "J" }, { tag: 2, text: "Part" }],
        },
        {
            text: "*a*b*",
            tags: [{ tag: 1, text: "a" }, { tag: 1, text: "b" }],
        },
        { text: "\0*", tags: [{ tag: 0, text: "\0" }] },
        { text: "* café 😀 *\uFEFF東京", tags: [{ tag: 1, text: " café 😀 " }, { tag: 2, text: "\uFEFF東京" }] },
    ])("decodes and encodes $text", ({ text, tags }) => {
        const decoded = decodeSubstringAssertion(Buffer.from(text, "utf-8"));
        expect(pieces(decoded)).toEqual(tags);
        expect(Buffer.from(encodeSubstringAssertion(decoded)).toString("utf-8")).toBe(text);
        expect(Buffer.from(encodeSubstringAssertion(decodeSubstringAssertion(text))).toString("utf-8")).toBe(text);
    });

    it("unescapes stars and backslashes and emits uppercase hex", () => {
        const input = String.raw`\2a*é\5c*tail\2A`;
        const decoded = decodeSubstringAssertion(input);
        expect(pieces(decoded)).toEqual([
            { tag: 0, text: "*" },
            { tag: 1, text: "é\\" },
            { tag: 2, text: "tail*" },
        ]);
        expect(Buffer.from(encodeSubstringAssertion(decoded)).toString("utf-8"))
            .toBe(String.raw`\2A*é\5C*tail\2A`);
    });

    it("round-trips escaped asterisks and backslashes in every position", () => {
        const value = BERElement.fromSequence([
            explicit(0, "*\\"),
            explicit(1, "a*b"),
            explicit(2, "\\"),
        ]);
        const text = Buffer.from(encodeSubstringAssertion(value)).toString("utf-8");
        expect(text).toBe(String.raw`\2A\5C*a\2Ab*\5C`);
        expect(pieces(decodeSubstringAssertion(text))).toEqual([
            { tag: 0, text: "*\\" },
            { tag: 1, text: "a*b" },
            { tag: 2, text: "\\" },
        ]);
    });

    it("encodes PrintableString directory strings", () => {
        const value = BERElement.fromSequence([explicit(1, "Sam", true)]);
        expect(value.sequence[0].inner.tagNumber).toBe(ASN1UniversalType.printableString);
        expect(Buffer.from(encodeSubstringAssertion(value)).toString("utf-8")).toBe("*Sam*");
    });

    it("decodes only the bytes in a Uint8Array view", () => {
        const value = Buffer.from(String.raw`foo\2A*bar`);
        const backing = Buffer.concat([Buffer.from([0xff]), value, Buffer.from([0xff])]);
        expect(pieces(decodeSubstringAssertion(backing.subarray(1, backing.length - 1))))
            .toEqual([{ tag: 0, text: "foo*" }, { tag: 2, text: "bar" }]);
    });

    it("encodes without changing the input element", () => {
        const value = BERElement.fromSequence([explicit(0, "foo"), explicit(2, "bar")]);
        const before = Array.from(value.toBytes());
        expect(Buffer.from(encodeSubstringAssertion(value)).toString("utf-8")).toBe("foo*bar");
        expect(Array.from(value.toBytes())).toEqual(before);
    });

    it.each([
        "",
        "foo",
        "**",
        "foo**bar",
        "*foo**",
        "\\",
        "foo\\2G*",
        "foo\\24*",
        "foo\\*",
        "*foo\\",
    ])("rejects invalid Substring Assertion syntax %j", (text) => {
        expect(() => decodeSubstringAssertion(text)).toThrow();
        expect(() => decodeSubstringAssertion(Buffer.from(text, "utf-8"))).toThrow();
    });

    it("rejects encoding empty substrings, extensions, and out-of-order components", () => {
        expect(() => encodeSubstringAssertion(BERElement.fromSequence([
            explicit(0, ""),
        ]))).toThrow();
        expect(() => encodeSubstringAssertion(BERElement.fromSequence([
            explicit(2, "end"),
            explicit(0, "start"),
        ]))).toThrow();
        expect(() => encodeSubstringAssertion(BERElement.fromSequence([
            explicit(0, "a"),
            explicit(0, "b"),
        ]))).toThrow();
        const control = new BERElement(
            ASN1TagClass.universal,
            ASN1Construction.constructed,
            ASN1UniversalType.sequence,
        );
        expect(() => encodeSubstringAssertion(BERElement.fromSequence([control]))).toThrow();
        const extra = new BERElement(
            ASN1TagClass.context,
            ASN1Construction.constructed,
            3,
            _encodeUTF8String("x", BER),
        );
        expect(() => encodeSubstringAssertion(BERElement.fromSequence([extra]))).toThrow();
    });
});
