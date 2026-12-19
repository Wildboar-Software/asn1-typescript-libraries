import { BERElement, ObjectIdentifier } from "@wildboar/asn1";
import { _decode_RDNSequence } from "@wildboar/dn";
import { syntaxDecoders } from "../index.mjs";

const desc = {};

function fromWire(value: Uint8Array | string): BERElement {
    const element = new BERElement();
    element.fromBytes(syntaxDecoders.subtreeSpec(desc, value).toBytes());
    return element;
}

describe("subtree specification decoder", () => {
    it("encodes empty specifications and distances with explicit ASN.1 tags", () => {
        expect(Buffer.from(fromWire("{}").toBytes()).toString("hex")).toBe("3000");
        expect(Buffer.from(fromWire("{ minimum 3 }").toBytes()).toString("hex")).toBe("3005a203020103");
        expect(Buffer.from(fromWire("{ maximum 0 }").toBytes()).toString("hex")).toBe("3005a303020100");
    });

    it("converts LDAP-ordered names and both kinds of exclusion", () => {
        const text = '{ base "cn=Alice,ou=People", specificExclusions { chopBefore:"cn=Secret", chopAfter:"" }, minimum 1, maximum 4 }';
        const components = fromWire(Buffer.from(text)).sequence;
        expect(components.map((component) => component.tagNumber)).toEqual([0, 1, 2, 3]);
        const base = _decode_RDNSequence(components[0].inner);
        expect(base.map((rdn) => rdn[0].type_.toString())).toEqual(["2.5.4.11", "2.5.4.3"]);
        const exclusions = components[1].inner.set;
        expect(exclusions.map((exclusion) => exclusion.tagNumber)).toEqual([0, 1]);
        expect(_decode_RDNSequence(exclusions[0].inner)).toHaveLength(1);
        expect(_decode_RDNSequence(exclusions[1].inner)).toHaveLength(0);
    });

    it("preserves trailing whitespace in exclusion names", () => {
        const text = `{ specificExclusions {chopBefore:"cn=Alice\\ ", chopAfter:"cn=Bob\u00a0"} }`;
        for (const input of [text, Buffer.from(text)]) {
            const exclusions = fromWire(input).sequence[0].inner.set;
            const before = _decode_RDNSequence(exclusions[0].inner)[0][0].value;
            const after = _decode_RDNSequence(exclusions[1].inner)[0][0].value;
            expect(before.printableString).toBe("Alice ");
            expect(after.utf8String).toBe("Bob\u00a0");
        }
    });

    it("encodes nested refinements as explicit choices", () => {
        const text = "{ specificationFilter and:{ item:2.5.6.6, not:or:{ item:2.5.6.0 } } }";
        const filter = fromWire(text).sequence[0].inner;
        expect(filter.tagNumber).toBe(1);
        const [item, not] = filter.inner.set;
        expect(item.inner.objectIdentifier.toString()).toBe("2.5.6.6");
        expect(not.tagNumber).toBe(3);
        expect(not.inner.tagNumber).toBe(2);
        expect(not.inner.inner.set[0].inner.objectIdentifier.toString()).toBe("2.5.6.0");
    });

    it("resolves object class descriptors in the OBJECT-CLASS namespace", () => {
        const resolveOID = vi.fn(() => ObjectIdentifier.fromString("2.5.6.6"));
        const element = syntaxDecoders.subtreeSpec(desc, "{ specificationFilter item:person }", { resolveOID });
        expect(resolveOID).toHaveBeenCalledWith("person", "OBJECT-CLASS");
        expect(element.sequence[0].inner.inner.objectIdentifier.toString()).toBe("2.5.6.6");
        expect(() => syntaxDecoders.subtreeSpec(desc, "{ specificationFilter item:person }")).toThrow();
    });

    it.each([
        "0",
        "9007199254740991",
        "9007199254740992",
        "9007199254740993",
        (2n ** 2048n).toString(),
    ])("preserves large minimum and maximum distances through BER: %s", (distance) => {
        const text = `{ minimum ${distance}, maximum ${distance} }`;
        for (const input of [text, Buffer.from(text)]) {
            const elements = fromWire(input).sequence;
            expect(elements[0].inner.integer.toString()).toBe(distance);
            expect(elements[1].inner.integer.toString()).toBe(distance);
        }
    });

    it.each(["{ minimum }", "{ maximum }"])("rejects a missing distance in %s", (input) => {
        expect(() => syntaxDecoders.subtreeSpec(desc, input)).toThrow();
    });

    it.each(["{ nonsense }", "{ maximum 2, minimum 1 }"])(
        "rejects unconsumed fields rather than encoding a partial specification: %s",
        (input) => {
            expect(() => syntaxDecoders.subtreeSpec(desc, input)).toThrow(/trailing data/);
        },
    );

    it.each([
        "xminimum 1y",
        '{ base "cn=Alice }',
        '{ specificExclusions { chopBefore:"cn=Alice" }',
        "{ specificationFilter and:{item:2.5.6.0 }",
    ])("rejects unmatched delimiters in %s", (input) => {
        expect(() => syntaxDecoders.subtreeSpec(desc, input)).toThrow();
        expect(() => syntaxDecoders.subtreeSpec(desc, Buffer.from(input))).toThrow();
    });

    it.each([
        "{ minimum 1 maximum 2 }",
        '{ specificExclusions { chopBefore:"cn=Alice" chopAfter:"cn=Bob" } }',
        "{ specificationFilter and:{item:2.5.6.0 item:2.5.6.6} }",
        "{ specificationFilter or:{item:2.5.6.0,} }",
        "{ specificationFilter item: }",
    ])("rejects malformed lists in %s", (input) => {
        expect(() => syntaxDecoders.subtreeSpec(desc, input)).toThrow();
        expect(() => syntaxDecoders.subtreeSpec(desc, Buffer.from(input))).toThrow();
    });
});
