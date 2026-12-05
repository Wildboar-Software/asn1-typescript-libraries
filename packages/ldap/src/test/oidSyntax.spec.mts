import { ASN1Construction, ASN1TagClass, ASN1UniversalType, BERElement, ObjectIdentifier, type ASN1Element } from "@wildboar/asn1";
import { decodeLDAPOID, syntaxDecoders, syntaxEncoders, type DescInfo } from "../index.mjs";

const desc: DescInfo = { descriptor: "objectClass" };
const person = ObjectIdentifier.fromString("2.5.6.6");
const commonName = ObjectIdentifier.fromString("2.5.4.3");
const caseIgnoreMatch = ObjectIdentifier.fromString("2.5.13.2");
const descriptors = new Map([
    ["person", person],
    ["cn", commonName],
    ["caseignorematch", caseIgnoreMatch],
]);

function expectOID(element: ASN1Element, expected: ObjectIdentifier): void {
    expect(element.tagClass).toBe(ASN1TagClass.universal);
    expect(element.construction).toBe(ASN1Construction.primitive);
    expect(element.tagNumber).toBe(ASN1UniversalType.objectIdentifier);
    expect(Buffer.from(element.objectIdentifier.toBytes())).toEqual(Buffer.from(expected.toBytes()));
}

describe("RFC 4517 OID syntax", () => {
    it.each([
        { name: "person", expected: person },
        { name: "PERSON", expected: person },
        { name: "PeRsOn", expected: person },
        { name: "cn", expected: commonName },
        { name: "CN", expected: commonName },
        { name: "caseIgnoreMatch", expected: caseIgnoreMatch },
    ])("resolves descriptor $name from string and octet input", ({ name, expected }) => {
        const resolveOID = vi.fn((descriptor: string) => descriptors.get(descriptor.toLowerCase()));
        for (const input of [name, Buffer.from(name)]) {
            const decoded = syntaxDecoders.oid(desc, input, { resolveOID });
            expectOID(decoded, expected);
            expect(resolveOID).toHaveBeenLastCalledWith(name);
            expect(Buffer.from(syntaxEncoders.oid(desc, decoded)).toString("ascii"))
                .toBe(expected.nodesBigAndSmall.join("."));
        }
        expect(resolveOID).toHaveBeenCalledTimes(2);
    });

    it.each([
        "2.5.6.6",
        "2.25.9007199254740993",
        "2.9007199254740991",
    ])("decodes numeric OID %s without consulting the resolver", (text) => {
        const resolveOID = vi.fn(() => { throw new Error("Resolver must not be called."); });
        for (const input of [text, Buffer.from(text)]) {
            const decoded = syntaxDecoders.oid(desc, input, { resolveOID });
            expect(decoded.objectIdentifier.nodesBigAndSmall.join(".")).toBe(text);
            expect(Buffer.from(syntaxEncoders.oid(desc, decoded)).toString("ascii")).toBe(text);
            expect(syntaxDecoders.oid(desc, input).objectIdentifier.nodesBigAndSmall.join(".")).toBe(text);
        }
        expect(resolveOID).not.toHaveBeenCalled();
    });

    it("preserves a resolved identifier across BER serialization", () => {
        const decoded = syntaxDecoders.oid(desc, "person", { resolveOID: () => person });
        const wire = new BERElement();
        wire.fromBytes(decoded.toBytes());
        expectOID(wire, person);
        expect(() => decodeLDAPOID(Buffer.from("person"))).toThrow();
    });

    it("preserves large arcs returned by a resolver", () => {
        const text = "2.25.9007199254740993";
        const largeOID = ObjectIdentifier.fromStringWithBigArcs(text);
        const decoded = syntaxDecoders.oid(desc, "large-oid", { resolveOID: () => largeOID });
        expect(decoded.objectIdentifier.nodesBigAndSmall.join(".")).toBe(text);
        expect(Buffer.from(syntaxEncoders.oid(desc, decoded)).toString("ascii")).toBe(text);
    });

    it("uses the resolver's schema context without guessing a namespace", () => {
        const first = vi.fn(() => person);
        const second = vi.fn(() => commonName);
        expectOID(syntaxDecoders.oid(desc, "same", { resolveOID: first }), person);
        expectOID(syntaxDecoders.oid(desc, "same", { resolveOID: second }), commonName);
        expect(first).toHaveBeenCalledWith("same");
        expect(second).toHaveBeenCalledWith("same");
    });

    it("allows valid single-character and hyphenated descriptors", () => {
        const resolveOID = vi.fn(() => person);
        expectOID(syntaxDecoders.oid(desc, "A", { resolveOID }), person);
        expectOID(syntaxDecoders.oid(desc, "a-123-", { resolveOID }), person);
        expect(resolveOID).toHaveBeenCalledWith("A");
        expect(resolveOID).toHaveBeenCalledWith("a-123-");
    });

    it("uses only the bytes in a view and does not mutate them", () => {
        const backing = Uint8Array.from(Buffer.concat([Buffer.from([0xff]), Buffer.from("Person"), Buffer.from([0xff])]));
        const before = Uint8Array.from(backing);
        const resolveOID = vi.fn((name: string) => descriptors.get(name.toLowerCase()));
        expectOID(syntaxDecoders.oid(desc, backing.subarray(1, backing.length - 1), { resolveOID }), person);
        expect(resolveOID).toHaveBeenCalledWith("Person");
        expect(backing).toEqual(before);
    });

    it("rejects descriptors when no resolver is supplied", () => {
        expect(() => syntaxDecoders.oid(desc, "person")).toThrow(/resolver/i);
    });

    it("rejects unknown or ambiguous descriptors", () => {
        const resolveOID = vi.fn(() => undefined);
        expect(() => syntaxDecoders.oid(desc, "unknown", { resolveOID })).toThrow(/descriptor/i);
        expect(resolveOID).toHaveBeenCalledWith("unknown");
    });

    it("does not guess a namespace for an ambiguous descriptor", () => {
        const resolveOID = vi.fn((_name: string, namespace?: string) => (
            namespace === "OBJECT-CLASS" ? person : undefined
        ));
        expect(() => syntaxDecoders.oid(desc, "person", { resolveOID })).toThrow(/descriptor/i);
        expect(resolveOID.mock.calls[0][1]).toBeUndefined();
    });

    it("propagates resolver failures", () => {
        const failure = new Error("Schema unavailable");
        expect(() => syntaxDecoders.oid(desc, "person", { resolveOID: () => { throw failure; } })).toThrow(failure);
    });

    it.each([
        "", "+person", "-person", "1person", "person ", "person\n",
        "person;lang-en", "p.erson", "p_erson", "p$erson", "person\0",
        "é", "pérson", "2.05", "2.5.4.3junk",
    ])("rejects invalid OID syntax without consulting the resolver: %j", (text) => {
        const resolveOID = vi.fn(() => person);
        for (const input of [text, Buffer.from(text, "utf-8")]) {
            expect(() => syntaxDecoders.oid(desc, input, { resolveOID })).toThrow();
        }
        expect(resolveOID).not.toHaveBeenCalled();
    });

    it("does not treat high-bit bytes as ASCII descriptors", () => {
        const original = Buffer.from("person");
        const resolveOID = vi.fn(() => person);
        const highBit = 0x80;
        for (let i = 0; i < original.length; i++) {
            const invalid = Buffer.from(original);
            invalid[i] |= highBit;
            expect(() => syntaxDecoders.oid(desc, invalid, { resolveOID })).toThrow();
        }
        expect(resolveOID).not.toHaveBeenCalled();
    });

    it("rejects invalid resolver results", () => {
        const resolveOID = () => "2.5.6.6" as unknown as ObjectIdentifier;
        expect(() => syntaxDecoders.oid(desc, "person", { resolveOID })).toThrow();
    });
});
