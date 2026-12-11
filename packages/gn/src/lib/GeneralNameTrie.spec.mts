import { ObjectIdentifier } from "@wildboar/asn1";
import { BER, _encodePrintableString, _encodeUTF8String } from "@wildboar/asn1/functional";
import {
    AttributeTypeAndValue,
    relativeDistinguishedNameToKey,
    type DistinguishedName,
} from "@wildboar/dn";
import type { GeneralName } from "./GeneralName.ta.mjs";
import { GeneralNameTrie } from "./GeneralNameTrie.mjs";

const commonName: ObjectIdentifier = ObjectIdentifier.fromString("2.5.4.3");
const surname: ObjectIdentifier = ObjectIdentifier.fromString("2.5.4.4");

function printable(value: string) {
    return _encodePrintableString(value, BER);
}

describe("GeneralNameTrie", () => {

    it("walks deeply nested OID paths and yields missing suffix levels", () => {
        const prefix = `2.25.${Array(1000).fill("1").join(".")}`;
        const child = { registeredID: ObjectIdentifier.fromStringWithBigArcs(`${prefix}.2`) };
        const sibling = { registeredID: ObjectIdentifier.fromStringWithBigArcs(`${prefix}.3.4`) };
        const trie = new GeneralNameTrie<string>(undefined, { maxOIDBytes: 1100 });
        expect(trie.setValue({ registeredID: ObjectIdentifier.fromStringWithBigArcs(prefix) }, "prefix")).toBe(true);
        expect(trie.setValue(child, "child")).toBe(true);
        expect(trie.getValue(child)).toBe("child");
        expect(Array.from(trie.descendValues(child))).toEqual(["prefix", "child"]);
        const path = Array.from(trie.descendOptionalValues(sibling));
        expect(path).toHaveLength(1004);
        expect(path.slice(-3)).toEqual(["prefix", undefined, undefined]);
        expect(trie.z__testingInternals()[2]?.size).toBe(2);
    });

    it("walks a deep directory name without recursive traversal", () => {
        const rdn = [new AttributeTypeAndValue(commonName, printable("x"))];
        const prefix = { directoryName: { rdnSequence: Array(2000).fill(rdn) } };
        const child = { directoryName: { rdnSequence: [...prefix.directoryName.rdnSequence, rdn] } };
        const trie = new GeneralNameTrie<number>(undefined, { maxRDNs: 2001, maxATAVs: 2001 });
        expect(trie.setValue(prefix, 1)).toBe(true);
        expect(trie.setValue(child, 2)).toBe(true);
        expect(trie.getValue(child)).toBe(2);
        expect(Array.from(trie.descendValues(child))).toEqual([1, 2]);
    });

    it("applies optional input budgets before name normalization", () => {
        const trie = new GeneralNameTrie<number>(undefined, {
            maxDNSCodeUnits: 11, maxRDNs: 1, maxOIDBytes: 2,
        });
        expect(trie.setValue({ dNSName: "example.com" }, 1)).toBe(true);
        expect(trie.setValue({ dNSName: "x.example.com" }, 2)).toBe(false);
        expect(trie.getValue({ dNSName: "x.example.com" })).toBeUndefined();
        expect(Array.from(trie.descendOptionalValues({ dNSName: "x.example.com" }))).toEqual([]);
        expect(trie.setValue({ registeredID: ObjectIdentifier.fromString("1.2.3") }, 3)).toBe(true);
        expect(trie.setValue({ registeredID: ObjectIdentifier.fromString("1.2.128") }, 4)).toBe(false);
        const rdn = [new AttributeTypeAndValue(commonName, printable("x"))];
        expect(trie.setValue({ directoryName: { rdnSequence: [rdn] } }, 5)).toBe(true);
        expect(trie.setValue({ directoryName: { rdnSequence: [rdn, rdn] } }, 6)).toBe(false);
    });

    it("rejects invalid budgets", () => {
        for (const maxRDNs of [-1, 1.5, NaN, Infinity]) {
            expect(() => new GeneralNameTrie(undefined, { maxRDNs })).toThrow(RangeError);
        }
        for (const maxATAVs of [-1, 1.5, NaN, Infinity]) {
            expect(() => new GeneralNameTrie(undefined, { maxATAVs })).toThrow(RangeError);
        }
    });

    it("bounds total ATAVs before invoking the formatter", () => {
        let calls = 0;
        const trie = new GeneralNameTrie<number>(() => {
            calls++;
            return undefined;
        });
        const atav = new AttributeTypeAndValue(commonName, printable("x"));
        const oversized = { directoryName: { rdnSequence: [Array(1_000_000).fill(atav)] } };
        expect(trie.setValue(oversized, 1)).toBe(false);
        expect(trie.getValue(oversized)).toBeUndefined();
        expect(Array.from(trie.descendOptionalValues(oversized))).toEqual([]);
        expect(calls).toBe(0);
    });

    it("enforces the ATAV limit across all RDNs and supports overrides", () => {
        const atav = new AttributeTypeAndValue(commonName, printable("x"));
        const make = (...counts: number[]) => ({
            directoryName: { rdnSequence: counts.map((count) => Array(count).fill(atav)) },
        });
        const defaults = new GeneralNameTrie<number>();
        expect(defaults.setValue(make(255), 1)).toBe(true);
        expect(defaults.setValue(make(256), 2)).toBe(false);
        expect(defaults.setValue(make(128, 127), 3)).toBe(true);
        expect(defaults.setValue(make(128, 128), 4)).toBe(false);
        const raised = new GeneralNameTrie<number>(undefined, { maxATAVs: 256 });
        expect(raised.setValue(make(256), 5)).toBe(true);
        const zero = new GeneralNameTrie<number>(undefined, { maxATAVs: 0 });
        expect(zero.setValue(make(), 6)).toBe(true);
        expect(zero.setValue(make(1), 7)).toBe(false);
    });

    it("checks the RDN budget before invoking a custom formatter", () => {
        let called = false;
        const trie = new GeneralNameTrie<number>(() => {
            called = true;
            return undefined;
        }, { maxRDNs: 0 });
        const rdn = [new AttributeTypeAndValue(commonName, printable("x"))];
        expect(trie.setValue({ directoryName: { rdnSequence: [rdn] } }, 1)).toBe(false);
        expect(called).toBe(false);
    });

    it("distinguishes a stored undefined root from a missing root", () => {
        const trie = new GeneralNameTrie<number | undefined>();
        const root = { dNSName: "." };
        const child = { dNSName: "example" };
        expect(Array.from(trie.descendOptionalValues(child))).toEqual([undefined]);
        expect(trie.setValue(root, undefined)).toBe(true);
        expect(Array.from(trie.descendOptionalValues(child))).toEqual([undefined, undefined]);
        expect(trie.z__testingInternals()[0]?.has("")).toBe(true);
        expect(Array.from(trie.descendValues(child))).toEqual([]);
    });

    it("returns no results when empty", () => {
        const gn: GeneralName = {
            dNSName: "asdf.zxcv.com",
        };
        const trie = new GeneralNameTrie();
        expect(trie.getValue(gn)).toBeUndefined();
        expect(Array.from(trie.descendOptionalValues(gn))).toEqual([
            undefined,
            undefined,
            undefined,
        ]);
        expect(Array.from(trie.descendValues(gn))).toEqual([]);
    });


    it("can index a value with a deep DNS name", () => {
        const gn: GeneralName = {
            dNSName: "asdf.zxcv.com",
        };
        const trie = new GeneralNameTrie();
        expect(trie.setValue(gn, 5)).toBe(true);
        const [ dnsRoot ]  = trie.z__testingInternals();
        expect(dnsRoot.size).toBe(1);
        expect(dnsRoot.has("com\x1Fzxcv\x1Fasdf")).toBe(true);
        expect(trie.getValue(gn)).toBe(5);
        gn.dNSName = gn.dNSName.replace(".com", "");
        expect(trie.getValue(gn)).toBeUndefined();
        gn.dNSName = gn.dNSName.replace(".zxcv", "");
        expect(trie.getValue(gn)).toBeUndefined();
    });

    it("can index a value with a deep directory name", () => {
        const gn: GeneralName = {
            directoryName: {
                rdnSequence: [
                    [
                        new AttributeTypeAndValue(
                            commonName,
                            printable("v1"),
                        ),
                        new AttributeTypeAndValue(
                            surname,
                            printable("v2"),
                        ),
                    ],
                    [
                        new AttributeTypeAndValue(
                            commonName,
                            printable("v3"),
                        ),
                    ],
                    [
                        new AttributeTypeAndValue(
                            commonName,
                            printable("v4"),
                        ),
                        new AttributeTypeAndValue(
                            surname,
                            printable("v5"),
                        ),
                    ],
                ],
            },
        };
        const trie = new GeneralNameTrie();
        expect(trie.setValue(gn, 5)).toBe(true);
        const [ _, x500Root ]  = trie.z__testingInternals();
        expect(x500Root.size).toBe(1);
        expect(trie.getValue(gn)).toBe(5);
    });

    it("indexes a UTF8String directory value containing the unit separator", () => {
        const rdn = [new AttributeTypeAndValue(commonName, _encodeUTF8String("\x1F", BER))];
        // Preparation cannot reduce this to a nonempty string, so the DN
        // heuristic retains the raw unit separator in its key.
        expect(relativeDistinguishedNameToKey(rdn)).toContain("\x1F");
        const parent: GeneralName = { directoryName: { rdnSequence: [rdn] } };
        const child: GeneralName = {
            directoryName: {
                rdnSequence: [rdn, [new AttributeTypeAndValue(commonName, printable("child"))]],
            },
        };
        const trie = new GeneralNameTrie<number>();
        expect(trie.setValue(parent, 1)).toBe(true);
        expect(trie.setValue(child, 2)).toBe(true);
        expect(trie.getValue(parent)).toBe(1);
        expect(trie.getValue(child)).toBe(2);
        expect(Array.from(trie.descendValues(child))).toEqual([1, 2]);
    });

    it("can index a value with an OID", () => {
        const gn: GeneralName = {
            registeredID: ObjectIdentifier.fromString("2.5.4.3")
        };
        const trie = new GeneralNameTrie();
        expect(trie.setValue(gn, 5)).toBe(true);
        const [ _1, _2, oidRoot ]  = trie.z__testingInternals();
        expect(oidRoot.size).toBe(1);
        expect(oidRoot.has("2\x1F5\x1F4\x1F3")).toBe(true);
        expect(trie.getValue(gn)).toBe(5);
        const gn2: GeneralName = {
            registeredID: ObjectIdentifier.fromString("2.5.4"),
        };
        expect(trie.getValue(gn2)).toBeUndefined();
    });

    it("does not tolerate a DNS name with the ASCII unit separator in it", () => {
        const gn: GeneralName = {
            dNSName: "asdf.zx\x1Fcv.com",
        };
        const trie = new GeneralNameTrie();
        expect(trie.setValue(gn, 5)).toBe(false);
        const [ dnsRoot ]  = trie.z__testingInternals();
        expect(dnsRoot.size).toBe(0);
        expect(trie.getValue(gn)).toBeUndefined();
    });

    it("does not interpret DNS names as URLs or silently discard characters", () => {
        const trie = new GeneralNameTrie<string>();
        expect(trie.setValue({ dNSName: "." }, "root")).toBe(true);
        expect(trie.setValue({ dNSName: "example.com" }, "zone")).toBe(true);
        const invalid = [
            "example.com/path",
            "example.com:443",
            "https://example.com",
            "http:example.com",
            "intruder@example.com",
            "example.com?query",
            "example.com#fragment",
            "example.com\\path",
            "ex%61mple.com",
            " example.com",
            "example.com ",
            "exa\tmple.com",
            "example.com\n",
            "example.\x1Fcom",
            "example.\u0085com",
            "example.\u200Bcom",
            "exa\u00ADmple.com",
            "example.com\uFEFF",
            "a\u200Cb.example",
            "example\u00A0.com",
            "example\uFF0Fpath.com",
            "intruder\uFF20example.com",
            ".example.com",
            "example..com",
            "example.com..",
            "\uD800.example",
            "a;b.example",
            "a!b.example",
            "-bad.example",
            "bad-.example",
            "_service.example",
            "bücher.a;b.example",
            "bücher.-bad.example",
        ];
        for (const domain of invalid) {
            const name: GeneralName = { dNSName: domain };
            expect(trie.setValue(name, "invalid"), domain).toBe(false);
            expect(trie.getValue(name), domain).toBeUndefined();
            expect(Array.from(trie.descendValues(name)), domain).toEqual([]);
            expect(Array.from(trie.descendOptionalValues(name)), domain).toEqual([]);
        }
        expect(trie.getValue({ dNSName: "." })).toBe("root");
        expect(trie.getValue({ dNSName: "example.com" })).toBe("zone");
    });

    it("enforces DNS label and complete-name length limits", () => {
        const trie = new GeneralNameTrie<string>();
        const label63 = "a".repeat(63);
        const valid = [label63, label63, label63, "b".repeat(61)].join(".");
        const tooLong = [label63, label63, label63, "b".repeat(62)].join(".");
        expect(valid.length).toBe(253);
        expect(tooLong.length).toBe(254);
        expect(trie.setValue({ dNSName: valid }, "valid")).toBe(true);
        expect(trie.getValue({ dNSName: `${valid}.` })).toBe("valid");
        expect(trie.setValue({ dNSName: tooLong }, "invalid")).toBe(false);
        expect(trie.getValue({ dNSName: tooLong })).toBeUndefined();
        expect(trie.setValue({ dNSName: `${"a".repeat(64)}.example` }, "invalid")).toBe(false);
        expect(trie.setValue({ dNSName: `${"a".repeat(60)}ü.example` }, "invalid")).toBe(false);
    });

    it("matches valid ASCII labels case-insensitively", () => {
        const trie = new GeneralNameTrie<string>();
        expect(trie.setValue({ dNSName: "Z-9.Example" }, "valid")).toBe(true);
        expect(trie.getValue({ dNSName: "z-9.EXAMPLE." })).toBe("valid");
        expect(trie.setValue({ dNSName: "1.2" }, "numeric")).toBe(true);
        expect(trie.getValue({ dNSName: "1.2" })).toBe("numeric");
    });

    it("keeps numeric-looking DNS labels distinct instead of rewriting IPv4", () => {
        const trie = new GeneralNameTrie<string>();
        const values = [
            ["0x1", "hex"],
            ["0x01", "hex-leading-zero"],
            ["010.001.000.001", "octal-looking"],
            ["8.1.0.1", "decimal"],
            ["0x7f.0.0.1", "hex-address-looking"],
            ["127.0.0.1", "address-looking"],
        ] as const;
        for (const [domain, value] of values) {
            expect(trie.setValue({ dNSName: domain }, value)).toBe(true);
        }
        for (const [domain, value] of values) {
            expect(trie.getValue({ dNSName: domain }), domain).toBe(value);
        }
        expect(trie.setValue({ dNSName: "www.0x1" }, "child")).toBe(true);
        expect(Array.from(trie.descendValues({ dNSName: "www.0x1" }))).toEqual(["hex", "child"]);
        expect(Array.from(trie.descendValues({ dNSName: "www.0x01" }))).toEqual(["hex-leading-zero"]);
        expect(trie.setValue({ dNSName: "bücher.0x1" }, "idn-child")).toBe(true);
        expect(trie.getValue({ dNSName: "xn--bcher-kva.0x1" })).toBe("idn-child");
        expect(Array.from(trie.descendValues({ dNSName: "bücher.0x1" }))).toEqual(["hex", "idn-child"]);
    });

    it("normalizes IDNs and DNS separators without altering the hierarchy", () => {
        const trie = new GeneralNameTrie<string>();
        expect(trie.setValue({ dNSName: "xn--bcher-kva.example" }, "books")).toBe(true);
        expect(trie.getValue({ dNSName: "BÜCHER.Example." })).toBe("books");
        expect(trie.getValue({ dNSName: "BÜCHER。Example．" })).toBe("books");
        expect(Array.from(trie.descendValues({ dNSName: "www.BÜCHER｡example" }))).toEqual(["books"]);
        expect(trie.setValue({ dNSName: "xn--fa-hia.example" }, "sharp-s")).toBe(true);
        expect(trie.getValue({ dNSName: "faß.example" })).toBe("sharp-s");
        expect(trie.setValue({ dNSName: "xn--mgba3gch31f060k.example" }, "joiner")).toBe(true);
        expect(trie.getValue({ dNSName: "نامه‌ای.example" })).toBe("joiner");
        expect(trie.setValue({ dNSName: "*.example" }, "wildcard-label")).toBe(true);
        expect(trie.getValue({ dNSName: "*.example" })).toBe("wildcard-label");
        expect(trie.getValue({ dNSName: "example" })).toBe("wildcard-label");
        expect(trie.getValue({ dNSName: "www.example" })).toBeUndefined();
        expect(Array.from(trie.descendValues({ dNSName: "www.example" }))).toEqual(["wildcard-label"]);
    });

    it("indexes a leading DNS wildcard at its base for all trie operations", () => {
        const trie = new GeneralNameTrie<string>();
        expect(trie.setValue({ dNSName: "*.Example.COM" }, "wildcard")).toBe(true);
        expect(trie.getValue({ dNSName: "example.com" })).toBe("wildcard");
        expect(trie.getValue({ dNSName: "*.EXAMPLE.COM." })).toBe("wildcard");
        expect(trie.getValue({ dNSName: "www.example.com" })).toBeUndefined();
        expect(Array.from(trie.descendValues({ dNSName: "example.com" }))).toEqual(["wildcard"]);
        expect(Array.from(trie.descendValues({ dNSName: "*.example.com" }))).toEqual(["wildcard"]);
        expect(Array.from(trie.descendValues({ dNSName: "www.example.com" }))).toEqual(["wildcard"]);
        expect(Array.from(trie.descendValues({ dNSName: "a.b.example.com" }))).toEqual(["wildcard"]);
        expect(trie.setValue({ dNSName: "example.com" }, "replacement")).toBe(true);
        expect(trie.getValue({ dNSName: "*.example.com" })).toBe("replacement");
        expect(trie.z__testingInternals()[0]?.size).toBe(1);
        expect(trie.setValue({ dNSName: "www.example.com" }, "host")).toBe(true);
        expect(Array.from(trie.descendValues({ dNSName: "*.www.example.com" })))
            .toEqual(["replacement", "host"]);
        expect(Array.from(trie.descendOptionalValues({ dNSName: "*.www.example.com" })))
            .toEqual([undefined, "replacement", "host"]);
    });

    it("maps a lone wildcard to the DNS root exactly once", () => {
        const trie = new GeneralNameTrie<number>();
        expect(Array.from(trie.descendOptionalValues({ dNSName: "*" }))).toEqual([]);
        expect(trie.setValue({ dNSName: "*" }, 0)).toBe(true);
        for (const domain of ["*", "*.", ".", ""]) {
            expect(trie.getValue({ dNSName: domain })).toBe(0);
            expect(Array.from(trie.descendOptionalValues({ dNSName: domain }))).toEqual([0]);
            expect(Array.from(trie.descendValues({ dNSName: domain }))).toEqual([0]);
        }
        expect(Array.from(trie.descendValues({ dNSName: "example.com" }))).toEqual([0]);
    });

    it("truncates a leading wildcard after IDN and separator normalization", () => {
        const trie = new GeneralNameTrie<string>();
        expect(trie.setValue({ dNSName: "*。BÜCHER.Example．" }, "books")).toBe(true);
        expect(trie.getValue({ dNSName: "xn--bcher-kva.example" })).toBe("books");
        expect(trie.getValue({ dNSName: "*.bücher.example" })).toBe("books");
        expect(Array.from(trie.descendValues({ dNSName: "shop.bücher.example" }))).toEqual(["books"]);
    });

    it("only truncates the leftmost complete wildcard label", () => {
        const trie = new GeneralNameTrie<string>();
        expect(trie.setValue({ dNSName: "*.*.example" }, "inner-wildcard")).toBe(true);
        expect(trie.getValue({ dNSName: "*.*.example" })).toBe("inner-wildcard");
        expect(trie.getValue({ dNSName: "example" })).toBeUndefined();
        expect(Array.from(trie.descendValues({ dNSName: "www.*.example" }))).toEqual(["inner-wildcard"]);
        expect(trie.setValue({ dNSName: "foo*.example" }, "partial")).toBe(false);
    });

    it("can index a value with the DNS root '.'", () => {
        const gn: GeneralName = {
            dNSName: ".",
        };
        const trie = new GeneralNameTrie();
        expect(trie.setValue(gn, 5)).toBe(true);
        const [ dnsRoot ]  = trie.z__testingInternals();
        expect(dnsRoot.size).toBe(1);
        expect(dnsRoot.has("")).toBe(true);
        expect(trie.getValue(gn)).toBe(5);
    });

    it("can index a value with the DNS root ''", () => {
        const gn: GeneralName = {
            dNSName: "",
        };
        const trie = new GeneralNameTrie();
        expect(trie.setValue(gn, 5)).toBe(true);
        const [ dnsRoot ]  = trie.z__testingInternals();
        expect(dnsRoot.size).toBe(1);
        expect(dnsRoot.has("")).toBe(true);
        expect(trie.getValue(gn)).toBe(5);
    });

    it("can index a value with the directory naming root", () => {
        const gn: GeneralName = {
            directoryName: {
                rdnSequence: [],
            },
        };
        const trie = new GeneralNameTrie();
        expect(trie.setValue(gn, 5)).toBe(true);
        const [ _, x500Root ]  = trie.z__testingInternals();
        expect(x500Root.size).toBe(1);
        expect(trie.getValue(gn)).toBe(5);
        gn.directoryName.rdnSequence.push([
            new AttributeTypeAndValue(
                commonName,
                printable("v1"),
            ),
        ]);
        expect(trie.getValue(gn)).toBeUndefined();
    });

    it("can index multiple prefixing DNS names", () => {
        const gn1: GeneralName = {
            dNSName: "asdf.zxcv.com",
        };
        const gn2: GeneralName = {
            dNSName: "",
        };
        const gn3: GeneralName = {
            dNSName: "qwer.asdf.zxcv.com",
        };
        const trie = new GeneralNameTrie();
        expect(trie.setValue(gn1, 1)).toBe(true);
        expect(trie.setValue(gn2, 2)).toBe(true);
        expect(trie.setValue(gn3, 3)).toBe(true);
        const [ dnsRoot ]  = trie.z__testingInternals();
        expect(dnsRoot.size).toBe(3);
        expect(dnsRoot.has("com\x1Fzxcv\x1Fasdf")).toBe(true);
        expect(dnsRoot.has("com\x1Fzxcv\x1Fasdf\x1Fqwer")).toBe(true);
        expect(dnsRoot.has("")).toBe(true);

        expect(trie.getValue(gn1)).toBe(1);
        expect(trie.getValue(gn2)).toBe(2);
        expect(trie.getValue(gn3)).toBe(3);

        const results = Array.from(trie.descendOptionalValues(gn3));
        expect(results).toHaveLength(5); // 4 labels + 1 for root
        expect(results[0]).toBe(2);
        expect(results[1]).toBeUndefined();
        expect(results[2]).toBeUndefined();
        expect(results[3]).toBe(1);
        expect(results[4]).toBe(3);

        const results2 = Array.from(trie.descendValues(gn3));
        expect(results2).toHaveLength(3); // Only three set values
        expect(results2[0]).toBe(2);
        expect(results2[1]).toBe(1);
        expect(results2[2]).toBe(3);
    });

    it("can index multiple prefixing directory names", () => {
        const rdns: DistinguishedName = [
            [
                new AttributeTypeAndValue(
                    commonName,
                    printable("v1"),
                ),
                new AttributeTypeAndValue(
                    surname,
                    printable("v2"),
                ),
            ],
            [
                new AttributeTypeAndValue(
                    commonName,
                    printable("v3"),
                ),
            ],
            [
                new AttributeTypeAndValue(
                    commonName,
                    printable("v4"),
                ),
                new AttributeTypeAndValue(
                    surname,
                    printable("v5"),
                ),
            ],
            [
                new AttributeTypeAndValue(
                    commonName,
                    printable("v6"),
                ),
            ],
        ];

        const gn: GeneralName = {
            directoryName: {
                rdnSequence: [ ...rdns ],
            },
        };
        const fullgn: GeneralName = {
            directoryName: {
                rdnSequence: [ ...rdns ],
            },
        };
        const trie = new GeneralNameTrie();
        expect(trie.setValue(gn, 5)).toBe(true); // v6
        gn.directoryName.rdnSequence.pop();
        expect(trie.setValue(gn, 4)).toBe(true); // v4+v5
        gn.directoryName.rdnSequence.pop(); // v3
        gn.directoryName.rdnSequence.pop(); // v1+v2
        expect(trie.setValue(gn, 8)).toBe(true);
        gn.directoryName.rdnSequence.pop(); // empty rdn
        expect(trie.setValue(gn, 9)).toBe(true);
        const [ _, x500Root ]  = trie.z__testingInternals();
        expect(x500Root.size).toBe(4);
        expect(trie.getValue(gn)).toBe(9);

        gn.directoryName.rdnSequence = [ ...rdns ];
        expect(trie.getValue(gn)).toBe(5); // v6
        gn.directoryName.rdnSequence.pop();
        expect(trie.getValue(gn)).toBe(4); // v4+v5
        gn.directoryName.rdnSequence.pop(); // v3
        gn.directoryName.rdnSequence.pop(); // v1+v2
        expect(trie.getValue(gn)).toBe(8);
        gn.directoryName.rdnSequence.pop(); // empty rdn
        expect(trie.getValue(gn)).toBe(9);

        const results = Array.from(trie.descendOptionalValues(fullgn));
        expect(results).toHaveLength(5);
        expect(results[0]).toBe(9);
        expect(results[1]).toBe(8);
        expect(results[2]).toBeUndefined();
        expect(results[3]).toBe(4);
        expect(results[4]).toBe(5);

        const results2 = Array.from(trie.descendValues(fullgn));
        expect(results2).toHaveLength(4);
        expect(results2[0]).toBe(9);
        expect(results2[1]).toBe(8);
        expect(results2[2]).toBe(4);
        expect(results2[3]).toBe(5);
    });

    it("can index multiple prefixing object identifiers", () => {
        const gn: GeneralName = {
            registeredID: ObjectIdentifier.fromString("2.5.4.3.1")
        };
        const trie = new GeneralNameTrie();
        expect(trie.setValue(gn, 5)).toBe(true);
        gn.registeredID = ObjectIdentifier.fromString("2.5.4.3");
        expect(trie.setValue(gn, 6)).toBe(true);
        gn.registeredID = ObjectIdentifier.fromString("2.5");
        expect(trie.setValue(gn, 7)).toBe(true);
        const [ _1, _2, oidRoot ]  = trie.z__testingInternals();
        expect(oidRoot.size).toBe(3);
        expect(oidRoot.has("2\x1F5\x1F4\x1F3\x1F1")).toBe(true);
        expect(oidRoot.has("2\x1F5\x1F4\x1F3")).toBe(true);
        expect(oidRoot.has("2\x1F5")).toBe(true);

        gn.registeredID = ObjectIdentifier.fromString("2.5.4.3.1");
        expect(trie.getValue(gn)).toBe(5);
        gn.registeredID = ObjectIdentifier.fromString("2.5.4.3");
        expect(trie.getValue(gn)).toBe(6);
        gn.registeredID = ObjectIdentifier.fromString("2.5.4");
        expect(trie.getValue(gn)).toBeUndefined();
        gn.registeredID = ObjectIdentifier.fromString("2.5");
        expect(trie.getValue(gn)).toBe(7);

        gn.registeredID = ObjectIdentifier.fromString("2.5.4.3.1");
        const results = Array.from(trie.descendOptionalValues(gn));
        expect(results).toHaveLength(5);
        expect(results[0]).toBeUndefined();
        expect(results[1]).toBe(7);
        expect(results[2]).toBeUndefined();
        expect(results[3]).toBe(6);
        expect(results[4]).toBe(5);

        const results2 = Array.from(trie.descendValues(gn));
        expect(results2).toHaveLength(3);
        expect(results2[0]).toBe(7);
        expect(results2[1]).toBe(6);
        expect(results2[2]).toBe(5);
    });

    it("yields a falsy value stored at the root and skips a missing root", () => {
        const trie = new GeneralNameTrie<number>();
        const name: GeneralName = { dNSName: "com" };
        expect(Array.from(trie.descendOptionalValues(name))).toEqual([undefined]);
        expect(trie.setValue({ dNSName: "." }, 0)).toBe(true);
        expect(Array.from(trie.descendOptionalValues(name))).toEqual([0, undefined]);
    });

});
