import { ASN1Construction, ASN1TagClass, BERElement, ObjectIdentifier, type OBJECT_IDENTIFIER } from "@wildboar/asn1";
import { BER, _encodeInteger, _encodeObjectIdentifier } from "@wildboar/asn1/functional";
import { syntaxDecoders, syntaxEncoders } from "../index.mjs";

const desc = {};
const encode = (value: BERElement) => Buffer.from(syntaxEncoders.subtreeSpec(desc, value)).toString("utf-8");
const wrap = (tag: number, inner: BERElement) =>
    new BERElement(ASN1TagClass.context, ASN1Construction.constructed, tag, inner);
const fromBytes = (bytes: Uint8Array) => {
    const element = new BERElement();
    element.fromBytes(bytes);
    return element;
};

describe("subtree specification encoder", () => {
    it("encodes empty and simple ASN.1 fixtures", () => {
        expect(encode(fromBytes(Buffer.from("3000", "hex")))).toBe("{}");
        expect(encode(fromBytes(Buffer.from("3005a203020103", "hex")))).toBe("{ minimum 3 }");
        expect(encode(fromBytes(Buffer.from("3009a407a0050603550600", "hex"))))
            .toBe("{ specificationFilter item:2.5.6.0 }");
    });

    it("preserves all components and converts multi-RDN names to LDAP order", () => {
        const input = '{ base "cn=Alice,ou=People", specificExclusions {chopBefore:"cn=Secret", chopAfter:""}, minimum 1, maximum 4, specificationFilter and:{item:2.5.6.6, not:or:{item:2.5.6.0}} }';
        const original = fromBytes(syntaxDecoders.subtreeSpec(desc, input).toBytes());
        const text = encode(original);
        expect(text).toBe('{ base "cn=Alice,ou=People", specificExclusions {chopBefore:"cn=Secret", chopAfter:""}, minimum 1, maximum 4, specificationFilter and:{item:2.5.6.6, not:or:{item:2.5.6.0}} }');
        expect(Buffer.from(syntaxDecoders.subtreeSpec(desc, text).toBytes())).toEqual(Buffer.from(original.toBytes()));
    });

    it("doubles quotes in LDAP names and preserves empty sets", () => {
        const input = String.raw`{ base "cn=A\""B", specificExclusions {}, specificationFilter or:{} }`;
        const original = fromBytes(syntaxDecoders.subtreeSpec(desc, input).toBytes());
        const text = encode(original);
        expect(text).toBe(input);
        expect(Buffer.from(syntaxDecoders.subtreeSpec(desc, text).toBytes())).toEqual(Buffer.from(original.toBytes()));
    });

    it("round-trips exclusion names ending in whitespace", () => {
        const text = `{ specificExclusions {chopBefore:"cn=Alice\\ ", chopAfter:"cn=Bob\u00a0"} }`;
        const original = fromBytes(syntaxDecoders.subtreeSpec(desc, text).toBytes());
        expect(encode(original)).toBe(text);
        expect(Buffer.from(syntaxDecoders.subtreeSpec(desc, encode(original)).toBytes()))
            .toEqual(Buffer.from(original.toBytes()));
    });

    it.each([
        "{ specificationFilter and:{item:2.5.6.0, item:2.5.6.6} }",
        "{ specificationFilter or:{item:2.5.6.0, item:2.5.6.6, not:item:2.5.6.2, not:item:2.5.6.4} }",
        "{ specificationFilter and:{or:{item:2.5.6.0, item:2.5.6.6}, or:{item:2.5.6.2, item:2.5.6.4}} }",
        '{ specificExclusions {chopBefore:"cn=Alice", chopBefore:"cn=Bob"} }',
        '{ specificExclusions {chopAfter:"cn=Alice", chopAfter:"cn=Bob", chopBefore:"cn=Eve"} }',
    ])("encodes sets that repeat an alternative: %s", (text) => {
        const decoded = syntaxDecoders.subtreeSpec(desc, text) as BERElement;
        expect(encode(decoded)).toBe(text);
        expect(encode(fromBytes(decoded.toBytes()))).toBe(text);
    });

    it("can use object class descriptors supplied by the caller", () => {
        const value = syntaxDecoders.subtreeSpec(desc, "{ specificationFilter item:2.5.6.6 }");
        const nameOID = vi.fn((_oid: OBJECT_IDENTIFIER) => "person");
        expect(Buffer.from(syntaxEncoders.subtreeSpec(desc, value, { nameOID })).toString())
            .toBe("{ specificationFilter item:person }");
        expect(nameOID.mock.calls[0][0].toString()).toBe("2.5.6.6");
    });

    it.each([9007199254740992n, 9007199254740993n, 2n ** 2048n])(
        "round-trips a large distance: %s",
        (distance) => {
            const integer = _encodeInteger(distance, BER) as BERElement;
            const original = BERElement.fromSequence([wrap(3, integer)]);
            const text = encode(original);
            expect(text).toBe(`{ maximum ${distance} }`);
            expect(Buffer.from(syntaxDecoders.subtreeSpec(desc, text).toBytes()))
                .toEqual(Buffer.from(original.toBytes()));
        },
    );

    it("rejects unsupported or malformed ASN.1 components rather than dropping them", () => {
        const integer = _encodeInteger(1, BER) as BERElement;
        const oid = _encodeObjectIdentifier(ObjectIdentifier.fromString("2.5.6.0"), BER) as BERElement;
        const invalid = [
            BERElement.fromSequence([wrap(5, integer)]),
            BERElement.fromSequence([wrap(2, integer), wrap(2, integer)]),
            BERElement.fromSequence([wrap(3, integer), wrap(2, integer)]),
            BERElement.fromSequence([wrap(2, oid)]),
            BERElement.fromSequence([wrap(2, _encodeInteger(-1, BER) as BERElement)]),
            BERElement.fromSequence([wrap(4, wrap(9, oid))]),
            BERElement.fromSequence([wrap(1, BERElement.fromSet([wrap(3, oid)]))]),
        ];
        for (const value of invalid) expect(() => encode(value)).toThrow();
    });
});
