import { ASN1UniversalType } from "@wildboar/asn1";
import { describe, expect, it } from "vitest";
import compareRDNSequence from "./compare.mjs";
import rdnSequenceFromString, { rdnSequenceFromStringX520 } from "./fromstr.mjs";
import rdnSequenceToInteropString from "./tointerop.mjs";
import { rdnSequenceToJER } from "./tojson.mjs";
import rdnSequenceToString from "./tostr.mjs";

function parse (dn: string): string[][][] {
    const rdns: string[][][] = [];
    for (const rdn of rdnSequenceFromString(dn)) {
        const atavs: string[][] = [];
        for (const atav of rdn) {
            atavs.push([atav.type, atav.value]);
        }
        rdns.push(atavs);
    }
    return rdns;
}

function expectSyntax (dn: string, message: string): void {
    let caught: unknown;
    try {
        parse(dn);
    } catch (error) {
        caught = error;
    }
    expect(caught).toBeInstanceOf(SyntaxError);
    expect((caught as SyntaxError).message).toBe(message);
}

describe("rdnSequenceFromString()", () => {
    it("yields nothing for an empty distinguished name and returns void", () => {
        const iterator = rdnSequenceFromString("");
        expect(iterator.next()).toEqual({ done: true, value: undefined });
        expect(parse("")).toEqual([]);
    });

    it("returns void from the inner iterator", () => {
        const rdn = rdnSequenceFromString("cn=Sam").next().value;
        expect(rdn).toBeDefined();
        expect(rdn!.next().value).toMatchObject({ type: "cn", value: "Sam" });
        expect(rdn!.next()).toEqual({ done: true, value: undefined });
    });

    it("parses the RFC 4514 examples and escapes values", () => {
        expect(parse("UID=jsmith,DC=example,DC=net")).toEqual([
            [["UID", "jsmith"]],
            [["DC", "example"]],
            [["DC", "net"]],
        ]);
        expect(parse("OU=Sales+CN=J.  Smith,DC=example,DC=net")).toEqual([
            [["OU", "Sales"], ["CN", "J.  Smith"]],
            [["DC", "example"]],
            [["DC", "net"]],
        ]);
        expect(parse("CN=James \\\"Jim\\\" Smith\\, III,DC=example,DC=net")).toEqual([
            [["CN", "James \"Jim\" Smith, III"]],
            [["DC", "example"]],
            [["DC", "net"]],
        ]);
        const carriageReturn = parse("CN=Before\\0dAfter,DC=example,DC=net");
        expect(carriageReturn[0][0][1]).toBe("Before\rAfter");
        expect(parse("1.3.6.1.4.1.1466.0=#04024869")).toEqual([
            [["1.3.6.1.4.1.1466.0", "#04024869"]],
        ]);
        expect(parse("CN=Lu\\C4\\8Di\\C4\\87")).toEqual([
            [["CN", "Lučić"]],
        ]);
    });

    it("escapes values and splits on unescaped commas and pluses", () => {
        expect(parse("sn=chunga\\+bunga\\=monkey\\00banana\\\\,st=Florida,c=US")).toEqual([
            [["sn", "chunga+bunga=monkey\0banana\\"]],
            [["st", "Florida"]],
            [["c", "US"]],
        ]);
        expect(parse("cn=Smith\\, Jr+gn=Jonathan")).toEqual([
            [["cn", "Smith, Jr"], ["gn", "Jonathan"]],
        ]);
        expect(parse("cn=foo\\\\,ou=People")).toEqual([
            [["cn", "foo\\"]],
            [["ou", "People"]],
        ]);
        expect(parse("cn=a\\\\+ou=b")).toEqual([
            [["cn", "a\\"], ["ou", "b"]],
        ]);
        expect(parse("cn=foo\\2Cou=bar")).toEqual([
            [["cn", "foo,ou=bar"]],
        ]);
        expect(parse("cn=a=b")).toEqual([
            [["cn", "a=b"]],
        ]);
    });

    it("slices the attribute type at the first equals sign", () => {
        expect(parse("01.2=foo")).toEqual([[["01.2", "foo"]]]);
        expect(parse("foo_bar=baz")).toEqual([[["foo_bar", "baz"]]]);
        expect(parse("cn =foo")).toEqual([[["cn ", "foo"]]]);
        expect(parse("cn=foo ")).toEqual([[["cn", "foo "]]]);
        expect(parse("cn=a\"b")).toEqual([[["cn", "a\"b"]]]);
    });

    it("throws a syntax error with a lowercase message", () => {
        expectSyntax("cn", "malformed attribute type and value");
        expectSyntax("cn=foo,", "malformed attribute type and value");
        expectSyntax("cn=foo+", "malformed attribute type and value");
        expectSyntax(",cn=foo", "malformed attribute type and value");
        expectSyntax("cn=foo,,ou=bar", "malformed attribute type and value");
        expectSyntax("+cn=a", "malformed attribute type and value");
    });
});

describe("rdnSequenceFromStringX520()", () => {
    it("returns an empty sequence for an empty distinguished name", () => {
        expect(rdnSequenceFromStringX520("")).toEqual([]);
    });

    it("encodes each RDN with its X.520 directory syntax", () => {
        const dn = rdnSequenceFromStringX520("gn=Jonathan+sn=Wilbur,st=Florida,c=US");
        expect(dn.map((rdn) => rdn.map((atav) => atav.type_.toString()))).toEqual([
            ["2.5.4.42", "2.5.4.4"],
            ["2.5.4.8"],
            ["2.5.4.6"],
        ]);
        expect(dn[0][0].value.tagNumber).toBe(ASN1UniversalType.printableString);
        expect(dn[0][0].value.printableString).toBe("Jonathan");
        expect(dn[0][1].value.printableString).toBe("Wilbur");
        expect(dn[1][0].value.printableString).toBe("Florida");
        expect(dn[2][0].value.printableString).toBe("US");
        expect(rdnSequenceToString(dn)).toBe("gn=Jonathan+sn=Wilbur,st=Florida,c=US");
    });

    it("unescapes a value before encoding it", () => {
        const dn = rdnSequenceFromStringX520("cn=Lu\\C4\\8Di\\C4\\87,c=US");
        expect(dn[0][0].value.tagNumber).toBe(ASN1UniversalType.utf8String);
        expect(dn[0][0].value.utf8String).toBe("Lučić");
        expect(rdnSequenceToString(dn)).toBe("cn=Lučić,c=US");
    });

    it.each([
        ["\\EF\\BB\\BF", "\uFEFF"],
        ["\\EF\\BB\\BFx", "\uFEFFx"],
        ["x\\EF\\BB\\BFy", "x\uFEFFy"],
        ["x\\EF\\BB\\BFy\\EF\\BB\\BFz", "x\uFEFFy\uFEFFz"],
    ])("preserves escaped and literal U+FEFF in the attribute value %s", (escapedValue, value) => {
        const escaped = `cn=${escapedValue},ou=People`;
        const literal = `cn=${value},ou=People`;
        expect(parse(escaped)).toEqual(parse(literal));

        const dn = rdnSequenceFromStringX520(escaped);
        expect(dn.map((rdn) => rdn[0].type_.toString())).toEqual(["2.5.4.3", "2.5.4.11"]);
        expect(dn[0][0].value.utf8String).toBe(value);
        expect(rdnSequenceToString(dn)).toBe(literal);
        expect(rdnSequenceFromStringX520(rdnSequenceToString(dn))[0][0].value.utf8String)
            .toBe(value);
    });

    it("parses known numeric types with string values without reordering RDNs", () => {
        const dn = rdnSequenceFromStringX520("2.5.4.3=Bob,2.5.4.6=US");
        expect(dn.map((rdn) => rdn[0].type_.toString())).toEqual(["2.5.4.3", "2.5.4.6"]);
        expect(dn[0][0].value.printableString).toBe("Bob");
        expect(dn[1][0].value.printableString).toBe("US");
        expect(rdnSequenceToString(dn)).toBe("cn=Bob,c=US");
        expect(compareRDNSequence(dn, rdnSequenceFromStringX520("cn=Bob,c=US"))).toBe(true);
    });

    it("round-trips large OBJECT IDENTIFIER values in the supplied RDN order", () => {
        const oid = "2.25.9007199254740993";
        const input = `objectIdentifier=${oid},cn=Alice`;
        const dn = rdnSequenceFromStringX520(input);
        expect(dn.map((rdn) => rdn[0].type_.toString())).toEqual(["2.5.4.106", "2.5.4.3"]);
        expect(dn[0][0].value.objectIdentifier.toString()).toBe(oid);
        expect(rdnSequenceToString(dn)).toBe(input);
        const reparsed = rdnSequenceFromStringX520(rdnSequenceToInteropString(dn));
        expect(reparsed[0][0].value.objectIdentifier.toString()).toBe(oid);
        expect(compareRDNSequence(reparsed, dn)).toBe(true);
    });

    it("propagates an attribute syntax error", () => {
        expect(() => rdnSequenceFromStringX520("c=USA,o=Wildboar")).toThrow(
            new SyntaxError('attribute type "c": length problem (value length 3, expected 2)'),
        );
        expect(() => rdnSequenceFromStringX520("foo=example")).toThrow(
            new SyntaxError('unrecognized attribute type "foo"'),
        );
        const dn = rdnSequenceFromStringX520("uid=jsmith,dc=example,dc=net");
        expect(dn[1][0].value.ia5String).toBe("example");
        expect(rdnSequenceToString(dn)).toBe("uid=jsmith,dc=example,dc=net");
    });

    it("decodes descr=#hexstring values as BER elements", () => {
        const a = rdnSequenceFromStringX520("CN=#0c03426f62");
        expect(rdnSequenceToJER(a)).toEqual([[{ type: "2.5.4.3", value: "Bob" }]]);
        expect(rdnSequenceToString(a)).toBe("cn=Bob");
        expect(compareRDNSequence(a, rdnSequenceFromStringX520("CN=Bob"))).toBe(true);

        const c = rdnSequenceFromStringX520("C=#13025553");
        expect(c[0][0].type_.toString()).toBe("2.5.4.6");
        expect(c[0][0].value.tagNumber).toBe(ASN1UniversalType.printableString);
        expect(c[0][0].value.printableString).toBe("US");
    });

    it("keeps escaped leading # values as literal text", () => {
        const a = rdnSequenceFromStringX520("CN=\\#0c03426f62");
        expect(a[0][0].value.utf8String).toBe("#0c03426f62");
        expect(rdnSequenceToString(a)).toBe("cn=\\#0c03426f62");

        const b = rdnSequenceFromStringX520("CN=\\230c03426f62");
        expect(b[0][0].value.utf8String).toBe("#0c03426f62");
        expect(rdnSequenceToString(b)).toBe("cn=\\#0c03426f62");
    });

    it("parses numericoid=#hexstring and round-trips rdnSequenceToInteropString()", () => {
        const original = rdnSequenceFromStringX520("CN=Bob,C=US");
        const interop = rdnSequenceToInteropString(original);
        const parsed = rdnSequenceFromStringX520(interop);
        expect(compareRDNSequence(parsed, original)).toBe(true);
        expect(rdnSequenceToInteropString(parsed)).toBe(interop);

        const rfcExample = rdnSequenceFromStringX520("1.3.6.1.4.1.1466.0=#04024869");
        expect(rfcExample[0][0].type_.toString()).toBe("1.3.6.1.4.1.1466.0");
        expect(rfcExample[0][0].value.tagNumber).toBe(ASN1UniversalType.octetString);
        expect(Buffer.from(rfcExample[0][0].value.octetString).toString("ascii")).toBe("Hi");
        expect(rdnSequenceToString(rfcExample)).toBe("1.3.6.1.4.1.1466.0=#04024869");

        const mixed = rdnSequenceFromStringX520("CN=#0c03426f62+1.3.6.1.4.1.1466.0=#04024869,C=US");
        expect(mixed).toHaveLength(2);
        expect(mixed[0]).toHaveLength(2);
        expect(mixed[0][0].value.utf8String).toBe("Bob");
        expect(mixed[0][1].type_.toString()).toBe("1.3.6.1.4.1.1466.0");
        expect(mixed[1][0].value.printableString).toBe("US");
    });
});
