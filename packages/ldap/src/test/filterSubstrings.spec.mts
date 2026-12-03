import { ASN1TagClass, BERElement } from "@wildboar/asn1";
import { _encode_Filter } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/Filter.ta.mjs";
import parseFilter from "../lib/filterFromString.mjs";
import stringifyFilter from "../lib/filterToString.mjs";

type Piece = { initial: Buffer } | { any_: Buffer } | { final: Buffer };

function parse(input: string) {
    const result = parseFilter({ input, index: 0, filter: { and: [] } });
    expect(result.index).toBe(input.length);
    if (!("substrings" in result.filter)) throw new Error("Expected substring filter");
    return result.filter;
}

function encodedPiece(piece: Piece) {
    if ("initial" in piece) return { tag: 0, hex: piece.initial.toString("hex") };
    if ("any_" in piece) return { tag: 1, hex: piece.any_.toString("hex") };
    return { tag: 2, hex: piece.final.toString("hex") };
}

const cases: { input: string; pieces: Piece[] }[] = [
    { input: "(cn=foo*mid*end)", pieces: [{ initial: Buffer.from("foo") }, { any_: Buffer.from("mid") }, { final: Buffer.from("end") }] },
    { input: "(cn=foo*one*two*end)", pieces: [{ initial: Buffer.from("foo") }, { any_: Buffer.from("one") }, { any_: Buffer.from("two") }, { final: Buffer.from("end") }] },
    { input: "(cn=*a*)", pieces: [{ any_: Buffer.from("a") }] },
    { input: "(cn=foo*)", pieces: [{ initial: Buffer.from("foo") }] },
    { input: "(cn=*foo)", pieces: [{ final: Buffer.from("foo") }] },
    { input: "(cn=foo*bar)", pieces: [{ initial: Buffer.from("foo") }, { final: Buffer.from("bar") }] },
    { input: "(cn=*foo*bar)", pieces: [{ any_: Buffer.from("foo") }, { final: Buffer.from("bar") }] },
    { input: "(cn=foo*bar*)", pieces: [{ initial: Buffer.from("foo") }, { any_: Buffer.from("bar") }] },
    { input: "(cn=foo**bar)", pieces: [{ initial: Buffer.from("foo") }, { any_: Buffer.alloc(0) }, { final: Buffer.from("bar") }] },
    { input: "(cn=**)", pieces: [{ any_: Buffer.alloc(0) }] },
    { input: "(cn=***)", pieces: [{ any_: Buffer.alloc(0) }, { any_: Buffer.alloc(0) }] },
    { input: "(cn=**foo)", pieces: [{ any_: Buffer.alloc(0) }, { final: Buffer.from("foo") }] },
    { input: "(cn=foo**)", pieces: [{ initial: Buffer.from("foo") }, { any_: Buffer.alloc(0) }] },
    { input: String.raw`(cn=\2a*é\28x\29*tail\5c)`, pieces: [{ initial: Buffer.from("*") }, { any_: Buffer.from("é(x)") }, { final: Buffer.from("tail\\") }] },
];

describe("substring filter parsing", () => {
    it.each(cases)("preserves order and components for $input", ({ input, pieces }) => {
        const filter = parse(input);
        expect(filter.substrings.substrings).toEqual(pieces);
        expect(stringifyFilter(filter)).toBe(input);
        expect(parse(stringifyFilter(filter)).substrings.substrings).toEqual(pieces);

        const encoded = _encode_Filter(filter, () => new BERElement());
        const wire = new BERElement();
        wire.fromBytes(encoded.toBytes());
        expect(wire.tagClass).toBe(ASN1TagClass.context);
        expect(wire.tagNumber).toBe(4);
        const components = wire.sequence[1].sequence;
        expect(components.map((component) => ({
            tag: component.tagNumber,
            hex: Buffer.from(component.value).toString("hex"),
        }))).toEqual(pieces.map(encodedPiece));
        expect(components.every((component) => component.tagClass === ASN1TagClass.context)).toBe(true);
    });

    it("decodes escaped stars and arbitrary octets without splitting them", () => {
        const filter = parse(String.raw`(cn=\2a*é\ff*\00\5c*end\2a)`);
        expect(filter.substrings.substrings).toEqual([
            { initial: Buffer.from("*") },
            { any_: Buffer.from([0xc3, 0xa9, 0xff]) },
            { any_: Buffer.from([0x00, 0x5c]) },
            { final: Buffer.from("end*") },
        ]);
        const wire = new BERElement();
        wire.fromBytes(_encode_Filter(filter, () => new BERElement()).toBytes());
        expect(wire.sequence[1].sequence.map((component) => ({
            tag: component.tagNumber,
            hex: Buffer.from(component.value).toString("hex"),
        }))).toEqual([
            { tag: 0, hex: "2a" },
            { tag: 1, hex: "c3a9ff" },
            { tag: 1, hex: "005c" },
            { tag: 2, hex: "656e642a" },
        ]);
    });

    it("keeps a single literal star as a presence filter", () => {
        const result = parseFilter({ input: "(cn=*)", index: 0, filter: { and: [] } });
        expect(result.filter).toEqual({ present: Buffer.from("cn") });
    });

    it("preserves each empty interior component in a long substring filter", () => {
        const count = 4096;
        const filter = parse(`(cn=${"*".repeat(count)})`);
        expect(filter.substrings.substrings).toHaveLength(count - 1);
        expect(filter.substrings.substrings.every((piece) => "any_" in piece && piece.any_.length === 0)).toBe(true);
    });
});
