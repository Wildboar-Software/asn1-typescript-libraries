import { describe, expect, it } from "vitest";
import { BERElement } from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import { stringToTeletex, teletexToString } from "@wildboar/teletex";
import { orAddressFromString } from "./parse.mjs";
import { orAddressToAttributes } from "./attrs.mjs";
import {
    displayCountryName,
    displayCountryNameValue,
    displayORAddressComponents,
    encodeTeletexString,
    formatTeletexAndOrPs,
    print_teletex,
    displayAdmininistrationDomainName,
} from "./display.mjs";
import { escapeRFC2156StdPrintable } from "./utils.mjs";
import { TeletexPersonalName } from "./modules/PkiPmiExternalDataTypes/TeletexPersonalName.ta.mjs";
import { UniversalPersonalName } from "./modules/PkiPmiExternalDataTypes/UniversalPersonalName.ta.mjs";
import { UniversalOrBMPString } from "./modules/PkiPmiExternalDataTypes/UniversalOrBMPString.ta.mjs";
import {
    BuiltInStandardAttributes,
    BuiltInDomainDefinedAttribute,
    ExtensionAttribute,
    ORAddress,
    PDSParameter,
    physical_delivery_country_name,
    physical_delivery_office_name,
    TeletexDomainDefinedAttribute,
    teletex_domain_defined_attributes,
    teletex_common_name,
    teletex_organization_name,
    teletex_organizational_unit_names,
    teletex_personal_name,
    UniversalDomainDefinedAttribute,
    UnformattedPostalAddress,
    unformatted_postal_address,
    universal_domain_defined_attributes,
    universal_organization_name,
    universal_organizational_unit_names,
    universal_unformatted_postal_address,
    _decode_ORAddress,
    _encode_ORAddress,
} from "./modules/PkiPmiExternalDataTypes/index.mjs";

const rfc2156 = { rfc: 2156 as const };

describe("delimiter-safe display helpers", () => {
    it("doubles every delimiter in ASCII and decoded Teletex", () => {
        expect(print_teletex(Buffer.from("a;b;c"), 0x3b)).toBe("a;;b;;c");
        expect(print_teletex(Buffer.from([0x52, 0xc2, 0x65, 0x3b, 0x58, 0x3b, 0x59]), 0x3b))
            .toBe("Re\u0301;;X;;Y");
        expect(print_teletex(Buffer.from([0x41, 0xa5, 0x42, 0xa5, 0x43]), 0xa5))
            .toBe("A¥¥B¥¥C");
    });

    it("doubles delimiters in printable domain-name display", () => {
        expect(displayAdmininistrationDomainName({ printable: "a/b/c" }, 0x2f)).toBe("A=a//b//c");
        expect(displayAdmininistrationDomainName({ printable: "a b  c" }, 0x20)).toBe("A=a  b    c");
    });

    it("doubles numeric ADMD spaces when space is the delimiter", () => {
        expect(displayAdmininistrationDomainName({ numeric: "1 2  3" }, 0x3b)).toBe("A=1 2  3");
        expect(displayAdmininistrationDomainName({ numeric: " " }, 0x2f)).toBe("A= ");
        expect(displayAdmininistrationDomainName({ numeric: "123" }, 0x20)).toBe("A=123");
        expect(displayAdmininistrationDomainName({ numeric: "1 2  3" }, 0x20)).toBe("A=1  2    3");
        expect(displayAdmininistrationDomainName({ numeric: " " }, 0x20)).toBe("A=  ");
    });

    it("round-trips standard RFC 1685 delimiters", () => {
        const admd = displayAdmininistrationDomainName({ printable: "a/b/c" }, 0x2f);
        expect(orAddressFromString(`/${admd}/C=US/`).getADMDString()).toBe("a/b/c");
        const organization = print_teletex(Buffer.from("a;b;c"), 0x3b);
        expect(orAddressFromString(`O=${organization};C=US`).toAttributes().organization_name)
            .toEqual(["a;b;c"]);
    });
});

describe("RFC 1685 country display", () => {
    it("displays and reparses built-in and physical-delivery ISO countries", () => {
        const address = orAddressFromString("S=Smith;A=ATT;C=US;PD-C=GB");
        expect(address.toString()).toBe("S=Smith;A=ATT;C=US;PD-C=GB");
        expect(address.built_in_standard_attributes.toString()).toBe("S=Smith;A=ATT;C=US");
        expect(orAddressFromString(address.toString()).toString()).toBe(address.toString());
        expect(orAddressFromString(address.built_in_standard_attributes.toString())
            .built_in_standard_attributes.toString()).toBe("S=Smith;A=ATT;C=US");
    });

    it.each([
        ["310", "US"],
        ["901", "901"],
    ])("displays X.121 DCC %s as %s", (dcc, expected) => {
        const address = orAddressFromString(`C=${dcc};PD-C=${dcc}`);
        expect(address.toString()).toBe(`C=${expected};PD-C=${expected}`);
        expect(address.built_in_standard_attributes.toString()).toBe(`C=${expected}`);
        expect(orAddressFromString(address.toString()).toString()).toBe(address.toString());
    });

    it.each(["US", "GB", "XX", "WW"])("displays the country value %s without a label", (code) => {
        expect(displayCountryNameValue({ iso_3166_alpha2_code: code })).toBe(code);
        expect(displayCountryName({ iso_3166_alpha2_code: code })).toBe(`C=${code}`);
    });

    it.each(["us", "USA", "US;", "US\n", "1A", ""])(
        "uses an unlabelled placeholder for invalid ISO country %j",
        (code) => {
            const country = { iso_3166_alpha2_code: code };
            expect(displayCountryNameValue(country)).toBe("?");
            expect(displayCountryName(country)).toBe("C=?");
        },
    );

    it("keeps an invalid physical-delivery placeholder under its own label", () => {
        const country = physical_delivery_country_name;
        const address = new ORAddress(
            new BuiltInStandardAttributes({ iso_3166_alpha2_code: "US" }),
            undefined,
            [new ExtensionAttribute(
                country["&id"],
                country.encoderFor["&Type"]!({ iso_3166_alpha2_code: "USA" }, $.DER),
            )],
        );
        expect(address.toString()).toBe("C=US;PD-C=?");
    });
});

describe("RFC 1685 personal name display", () => {
    const teletexExtension = (name: TeletexPersonalName) => new ExtensionAttribute(
        teletex_personal_name["&id"],
        teletex_personal_name.encoderFor["&Type"]!(name, $.DER),
    );

    it("round-trips a Unicode personal name including escaped delimiters", () => {
        const text = "G=Émile;;Anne;I=Å;S=Rosé;;Smith;Q=Jr;A=ATT;C=US";
        const address = orAddressFromString(text);
        expect(address.toString()).toBe(text);
        expect(orAddressFromString(address.toString()).toString()).toBe(text);
    });

    it("displays decoded Teletex name components with escaped delimiters", () => {
        const name = new TeletexPersonalName(
            Uint8Array.from([0x52, 0x6f, 0x73, 0xc2, 0x65, 0x3b, 0x53]),
            Buffer.from("Anne;Marie"),
            Buffer.from("AB"),
            Buffer.from("Jr"),
        );
        const address = new ORAddress(new BuiltInStandardAttributes(), undefined, [teletexExtension(name)]);
        const expected = "G=Anne;;Marie;I=AB;S=Rose\u0301;;S;Q=Jr";
        expect(address.toString()).toBe(expected);
        expect(orAddressFromString(expected).toString()).toBe(expected);
    });

});

describe("RFC 1685 organization display", () => {
    it.each([
        ["a;b", "a;;b"],
        [";leading", ";;leading"],
        ["trailing;", "trailing;;"],
        ["a;;b", "a;;;;b"],
        [";", ";;"],
    ])("preserves semicolons in organization and unit values: %s", (value, escaped) => {
        const text = `O=${escaped};OU1=${escaped};C=US`;
        const address = orAddressFromString(text);
        expect(address.toString()).toBe(text);
        const attributes = orAddressToAttributes(orAddressFromString(address.toString()));
        expect(attributes.organization_name).toEqual([value]);
        expect(attributes.organizational_unit_names).toEqual([[value]]);
    });

    it("preserves Unicode organization and unit names through ASN.1 and display", () => {
        const text = "O=Café;;Research;OU1=Équipe;;A;OU2=Unit;;B;C=US";
        const address = orAddressFromString(text);
        expect(address.extension_attributes?.map((attr) => attr.extension_attribute_type))
            .toEqual(expect.arrayContaining([
                universal_organization_name["&id"],
                universal_organizational_unit_names["&id"],
            ]));

        const element = new BERElement();
        element.fromBytes(_encode_ORAddress(address, $.BER).toBytes());
        const decoded = _decode_ORAddress(element);
        expect(decoded.toString()).toBe(text);
        const attributes = orAddressToAttributes(orAddressFromString(decoded.toString()));
        expect(attributes.organization_name).toEqual(["Café;Research"]);
        expect(attributes.organizational_unit_names).toEqual([["Équipe;A", "Unit;B"]]);
    });

    it("escapes decoded Teletex organization and unit names", () => {
        const organization = teletex_organization_name;
        const units = teletex_organizational_unit_names;
        const address = new ORAddress(
            new BuiltInStandardAttributes({ iso_3166_alpha2_code: "US" }),
            undefined,
            [
                new ExtensionAttribute(organization["&id"], organization.encoderFor["&Type"]!(
                    stringToTeletex("Cafe\u0301;Research"), $.DER,
                )),
                new ExtensionAttribute(units["&id"], units.encoderFor["&Type"]!(
                    [stringToTeletex("Main;Office"), stringToTeletex("Team;;B")], $.DER,
                )),
            ],
        );
        const text = "O=Cafe\u0301;;Research;OU1=Main;;Office;OU2=Team;;;;B;C=US";
        expect(address.toString()).toBe(text);
        const attributes = orAddressToAttributes(orAddressFromString(text));
        expect(attributes.organization_name).toEqual(["Cafe\u0301;Research"]);
        expect(attributes.organizational_unit_names).toEqual([["Main;Office", "Team;;B"]]);
    });

    it("continues preferring built-in printable values", () => {
        const organization = universal_organization_name;
        const units = universal_organizational_unit_names;
        const address = new ORAddress(
            BuiltInStandardAttributes._from_object({
                country_name: { iso_3166_alpha2_code: "US" },
                organization_name: "Printable",
                organizational_unit_names: ["Unit"],
            }),
            undefined,
            [
                new ExtensionAttribute(organization["&id"], organization.encoderFor["&Type"]!(
                    new UniversalOrBMPString({ four_octets: "Other;Name" }), $.DER,
                )),
                new ExtensionAttribute(units["&id"], units.encoderFor["&Type"]!(
                    [new UniversalOrBMPString({ four_octets: "Other;Unit" })], $.DER,
                )),
            ],
        );
        expect(address.toString()).toBe("O=Printable;OU1=Unit;C=US");
    });
});

describe("RFC 1685 ISDN display", () => {
    it.each([
        ["123", undefined],
        ["123", "4"],
        ["12 34", "5 67"],
    ])("displays and reparses number %s and sub-address %s", (number, subAddress) => {
        const component = `ISDN=${number}${subAddress ? `x${subAddress}` : ""}`;
        const address = orAddressFromString(`${component};C=US`);
        const element = new BERElement();
        element.fromBytes(_encode_ORAddress(address, $.BER).toBytes());
        const decoded = _decode_ORAddress(element);

        expect(displayORAddressComponents(decoded)).toContain(component);
        expect(decoded.toString()).toBe(`${component};C=US`);
        const reparsed = orAddressFromString(decoded.toString());
        expect(orAddressToAttributes(reparsed).isdn_addresses)
            .toEqual([{ number, subaddress: subAddress }]);
    });

    it("displays an RFC 2156 network address as an RFC 1685 ISDN component", () => {
        const address = orAddressFromString("/NET-NUM=123/NET-SUB=4/C=US/", rfc2156);
        expect(address.toString()).toBe("ISDN=123x4;C=US");
        const reparsed = orAddressFromString(address.toString());
        expect(orAddressToAttributes(reparsed).isdn_addresses)
            .toEqual([{ number: "123", subaddress: "4" }]);
        expect(reparsed.toRFC2156String()).toContain("/NET-NUM=123/NET-SUB=4/");
    });
});

describe("RFC 1685 domain-defined attribute display", () => {
    const printable = (type: string, value: string) => new BuiltInDomainDefinedAttribute(type, value);
    const teletex = (type: string, value: string) => new TeletexDomainDefinedAttribute(
        Buffer.from(type), Buffer.from(value),
    );
    const universal = (type: string, value: string) => new UniversalDomainDefinedAttribute(
        new UniversalOrBMPString({ four_octets: type }),
        new UniversalOrBMPString({ four_octets: value }),
    );
    const teletexExtension = (values: TeletexDomainDefinedAttribute[]) => new ExtensionAttribute(
        teletex_domain_defined_attributes["&id"],
        teletex_domain_defined_attributes.encoderFor["&Type"]!(values, $.DER),
    );
    const universalExtension = (values: UniversalDomainDefinedAttribute[]) => new ExtensionAttribute(
        universal_domain_defined_attributes["&id"],
        universal_domain_defined_attributes.encoderFor["&Type"]!(values, $.DER),
    );

    it.each([false, true])("merges identical alternatives independently of extension order (%s)", (reverse) => {
        const printableDdas = [printable("x", "1")];
        const teletexDdas = teletexExtension([
            teletex("x", "1"), teletex("y", "2"),
        ]);
        const universalDdas = universalExtension([
            universal("x", "1"), universal("y", "2"), universal("z", "3"),
        ]);
        const extensions = reverse ? [universalDdas, teletexDdas] : [teletexDdas, universalDdas];
        const address = new ORAddress(new BuiltInStandardAttributes(), printableDdas, extensions);
        expect(address.toString()).toBe("DDA:x=1;DDA:y=2;DDA:z=3");
    });

    it("round-trips repeated printable types with different values in order", () => {
        const text = "DDA:x=1;DDA:y=2;DDA:x=4;DDA:x=3";
        const address = orAddressFromString(text);
        expect(address.toString()).toBe(text);
        expect(orAddressToAttributes(orAddressFromString(address.toString())).domain_defined_attributes)
            .toEqual([
                { type: "x", value: "1" }, { type: "y", value: "2" },
                { type: "x", value: "4" }, { type: "x", value: "3" },
            ]);
    });

    it("displays repeated DDAs in the order decoded from ASN.1", () => {
        const address = new ORAddress(new BuiltInStandardAttributes(), [
            printable("x", "1"), printable("y", "2"), printable("x", "3"),
        ]);
        const element = new BERElement();
        element.fromBytes(_encode_ORAddress(address, $.BER).toBytes());
        expect(_decode_ORAddress(element).toString()).toBe("DDA:x=1;DDA:y=2;DDA:x=3");
    });

    it.each(["teletex", "universal"] as const)("preserves distinct repeated %s types", (kind) => {
        const extension = kind === "teletex"
            ? teletexExtension([teletex("x", "1"), teletex("y", "2"), teletex("x", "3"), teletex("x", "3")])
            : universalExtension([universal("x", "1"), universal("y", "2"), universal("x", "3"), universal("x", "3")]);
        const address = new ORAddress(new BuiltInStandardAttributes(), undefined, [extension]);
        expect(address.toString()).toBe("DDA:x=1;DDA:y=2;DDA:x=3");
    });

    it("deduplicates identical serialized DDAs within and across sequences", () => {
        const address = new ORAddress(new BuiltInStandardAttributes(), [
            printable("x", "1"), printable("x", "1"), printable("x", "2"),
        ], [
            teletexExtension([teletex("x", "1"), teletex("x", "2"), teletex("x", "2")]),
            universalExtension([universal("x", "1"), universal("x", "1"), universal("x", "2")]),
        ]);
        expect(address.toString()).toBe("DDA:x=1;DDA:x=2");
    });

    it("retains different values of the same type across character sets", () => {
        const address = new ORAddress(new BuiltInStandardAttributes(), [printable("x", "1")], [
            teletexExtension([teletex("x", "2")]),
            universalExtension([universal("x", "3")]),
        ]);
        expect(address.toString()).toBe("DDA:x=1;DDA:x=2;DDA:x=3");
    });

    it("displays unique DDAs in first-seen encoding order", () => {
        const address = new ORAddress(new BuiltInStandardAttributes(), [
            printable("x", "1"), printable("y", "2"), printable("x", "3"),
        ], [
            universalExtension([universal("z", "4"), universal("x", "1"), universal("x", "3")]),
        ]);
        expect(address.toString()).toBe("DDA:x=1;DDA:y=2;DDA:x=3;DDA:z=4");
    });

    it("deduplicates alternatives even when sequence orders conflict", () => {
        const address = new ORAddress(new BuiltInStandardAttributes(), [
            printable("x", "1"), printable("y", "2"), printable("z", "3"),
        ], [
            universalExtension([universal("z", "3"), universal("x", "1"), universal("y", "2")]),
        ]);
        expect(address.toString()).toBe("DDA:x=1;DDA:y=2;DDA:z=3");
    });

    it("escapes repeated DDA types and values", () => {
        const address = new ORAddress(new BuiltInStandardAttributes(), undefined, [
            universalExtension([universal("a=b", "one;two"), universal("a=b", "three;four")]),
        ]);
        expect(address.toString()).toBe("DDA:a==b=one;;two;DDA:a==b=three;;four");
        expect(orAddressFromString(address.toString()).toString()).toBe(address.toString());
    });

    it.each(["type", "value"] as const)("rejects unsupported Teletex switching in the DDA %s", (field) => {
        const switching = Uint8Array.of(0x1b, 0x28, 0x42, 0x41);
        const plain = Uint8Array.of(0x41);
        const extension = teletexExtension([
            teletex("valid", "value"),
            new TeletexDomainDefinedAttribute(
                field === "type" ? switching : plain,
                field === "value" ? switching : plain,
            ),
        ]);
        const address = new ORAddress(
            new BuiltInStandardAttributes(),
            [printable("known", "value")],
            [extension],
        );
        expect(() => address.toString()).toThrow(/character-set switching/);
        expect(() => address.toRFC2156String()).toThrow(/character-set switching/);
    });
});

describe("ORAddress.toRFC2156String", () => {
    it("should round-trip a mnemonic std-or-address", () => {
        const input = "/G=Andy/S=Wharol/O=MMNY/ADMD=ATT/C=US/";
        const addr = orAddressFromString(input, rfc2156);
        expect(addr).not.toBeNull();
        expect(addr!.toRFC2156String()).toBe(input);
    });

    it("should display built-in standard attributes without extensions", () => {
        const addr = orAddressFromString(
            "/G=Jonathan/I=M/S=Wilbur/O=Wildboar Software/ADMD=123/C=US/",
            rfc2156,
        );
        expect(addr).not.toBeNull();
        expect(addr!.built_in_standard_attributes.toRFC2156String()).toBe(
            "/G=Jonathan/I=M/S=Wilbur/O=Wildboar Software/ADMD=123/C=US/",
        );
    });

    it("should dollar-quote a slash in a value", () => {
        const addr = orAddressFromString("/O=a$/b/C=US/", rfc2156);
        expect(addr).not.toBeNull();
        expect(addr!.toRFC2156String()).toContain("O=a$/b");
    });

    it("should dollar-quote equals in a value", () => {
        const addr = orAddressFromString("/O=a$=b/C=US/", rfc2156);
        expect(addr).not.toBeNull();
        expect(addr!.built_in_standard_attributes.organization_name).toBe("a=b");
        expect(addr!.toRFC2156String()).toContain("O=a$=b");
    });

    it("rejects characters that cannot be quoted as a PrintableString", () => {
        for (const value of ["a$c", "a*c", "a;c", "a@c", "é"]) {
            expect(() => escapeRFC2156StdPrintable(value)).toThrow(RangeError);
        }
    });

    it("should dollar-quote equals in a domain-defined attribute type", () => {
        const addr = orAddressFromString("/DD.a$=b=c/C=US/", rfc2156);
        expect(addr).not.toBeNull();
        expect(addr!.toRFC2156String()).toContain("DD.a$=b=c");
    });

    it("should display a structured postal address as PD-ADDRESS", () => {
        const addr = orAddressFromString(
            "/PD-ADDRESS=The Dome|The Square|Richmond|England/C=GB/",
            rfc2156,
        );
        expect(addr).not.toBeNull();
        expect(addr!.toRFC2156String())
            .toContain("PD-ADDRESS=The Dome|The Square|Richmond|England");
        expect(addr!.toRFC2156String()).not.toContain("PD-A1=");
    });

    it("should display an ISDN number as NET-NUM and NET-SUB", () => {
        const addr = orAddressFromString(
            "/NET-NUM=441234567890/NET-SUB=1234/C=GB/",
            rfc2156,
        );
        expect(addr).not.toBeNull();
        const displayed = addr!.toRFC2156String();
        expect(displayed).toContain("NET-NUM=441234567890");
        expect(displayed).toContain("NET-SUB=1234");
        expect(displayed).not.toContain("ISDN=");
    });

    it("rejects presentation addresses requiring non-MIXER characters", () => {
        const psap = '"1234"/"1234"/"1234"/URL+0001+https://example.com';
        const addr = orAddressFromString(
            `/NET-PSAP=${psap.replaceAll("/", "$/")}/C=US/`,
            rfc2156,
        );
        expect(addr).not.toBeNull();
        expect(() => addr!.toRFC2156String()).toThrow(RangeError);
    });

    it("should reverse organizational units so the rightmost is most significant", () => {
        const addr = orAddressFromString("/OU=low/OU=high/O=org/C=US/", rfc2156);
        expect(addr).not.toBeNull();
        expect(addr!.built_in_standard_attributes.organizational_unit_names)
            .toEqual(["high", "low"]);
        expect(addr!.toRFC2156String()).toContain("/OU=low/OU=high/");
    });
});

describe("encodeTeletexString", () => {
    it("should emit PrintableString characters as themselves", () => {
        expect(encodeTeletexString(Uint8Array.from([0x79, 0x65, 0x6e]))).toBe("yen");
    });

    it("should encode a yen octet as a three-digit brace sequence", () => {
        expect(encodeTeletexString(Uint8Array.from([0xa5]))).toBe("{165}");
    });

    it("should combine adjacent unprintable octets in one brace pair", () => {
        expect(encodeTeletexString(Uint8Array.from([12, 13]))).toBe("{012013}");
    });

    it("should pad a single-digit octet to three digits", () => {
        expect(encodeTeletexString(Uint8Array.from([7]))).toBe("{007}");
    });

    it("encodes non-PrintableString ASCII as decimal octets", () => {
        expect(encodeTeletexString(Uint8Array.of(0x40, 0x3b, 0x24, 0x2a, 0x7b, 0x7d)))
            .toBe("{064059036042123125}");
    });

    it("transcodes T.61 text to the MIXER Latin-1 page", () => {
        expect(encodeTeletexString(Uint8Array.of(0xe9))).toBe("{216}"); // T.61 Ø
        expect(encodeTeletexString(Uint8Array.of(0xc2, 0x65))).toBe("{233}"); // T.61 é
        expect(formatTeletexAndOrPs(undefined, Uint8Array.of(0xe9))).toBe("*{216}");
    });

    it("uses only ps-char and decimal groups for representable T.61 bytes", () => {
        const switching = new Set([0x0e, 0x0f, 0x19, 0x1b, 0x1d, 0x8e, 0x8f]);
        for (let byte = 0; byte <= 255; byte++) {
            if (switching.has(byte) || (byte >= 0xc1 && byte <= 0xcf)) continue;
            const bytes = Uint8Array.of(byte);
            const text = teletexToString(bytes).normalize("NFC");
            if (text.codePointAt(0)! > 0xff) {
                expect(() => encodeTeletexString(bytes)).toThrow(RangeError);
                continue;
            }
            const output = encodeTeletexString(bytes);
            expect(output).toMatch(/^(?:[A-Za-z0-9 '()+,./:=?-]|\{(?:[0-9]{3})+\})*$/);
            const decoded: number[] = [];
            for (const token of output.match(/[A-Za-z0-9 '()+,./:=?-]|\{(?:[0-9]{3})+\}/g)!) {
                if (token.startsWith("{")) {
                    for (const digits of token.slice(1, -1).match(/.{3}/g)!) decoded.push(Number(digits));
                } else {
                    decoded.push(token.charCodeAt(0));
                }
            }
            expect(String.fromCharCode(...decoded)).toBe(text);
        }
    });

    it("rejects unrepresentable or unsupported T.61 text", () => {
        expect(() => encodeTeletexString(Uint8Array.of(0xea))).toThrow(RangeError); // Œ
        expect(() => encodeTeletexString(Uint8Array.of(0x1b, 0x28, 0x42))).toThrow(/switching/);
        expect(() => encodeTeletexString(Uint8Array.of(0xc2))).toThrow(/accent/);
    });
});

describe("formatTeletexAndOrPs", () => {
    it("should emit printable-only values without a star", () => {
        expect(formatTeletexAndOrPs("yen", undefined)).toBe("yen");
    });

    it("should prefix a non-printable teletex-only value with a star", () => {
        expect(formatTeletexAndOrPs(undefined, Uint8Array.from([0xa5])))
            .toBe("*{165}");
    });

    it("escapes non-printable octets and quotes outer slash and equals delimiters", () => {
        const bytes = Uint8Array.of(0x41, 0x40, 0x3b, 0x24, 0x2a, 0x7b, 0x7d, 0x2f, 0x3d, 0x5a);
        expect(formatTeletexAndOrPs(undefined, bytes)).toBe("*A{064059036042123125}$/$=Z");
        expect(formatTeletexAndOrPs("Name", bytes)).toBe("Name*A{064059036042123125}$/$=Z");
    });
});

describe("RFC 2156 Teletex and universal output", () => {
    it("preserves T.61 characters in MIXER organization, DDA and postal text", () => {
        const address = new ORAddress(
            new BuiltInStandardAttributes({ iso_3166_alpha2_code: "US" }),
            undefined,
            [
                new ExtensionAttribute(teletex_organization_name["&id"],
                    teletex_organization_name.encoderFor["&Type"]!(Uint8Array.of(0xe9), $.DER)),
                new ExtensionAttribute(teletex_domain_defined_attributes["&id"],
                    teletex_domain_defined_attributes.encoderFor["&Type"]!([
                        new TeletexDomainDefinedAttribute(Uint8Array.of(0xe9), Uint8Array.of(0xc2, 0x65)),
                    ], $.DER)),
                new ExtensionAttribute(unformatted_postal_address["&id"],
                    unformatted_postal_address.encoderFor["&Type"]!(
                        new UnformattedPostalAddress(undefined, Uint8Array.of(0xe9)), $.DER,
                    )),
            ],
        );
        const displayed = address.toRFC2156String();
        expect(displayed).toContain("/O=*{216}/");
        expect(displayed).toContain("/DD.*{216}=*{233}/");
        expect(displayed).toContain("/PD-ADDRESS=*{216}/");
        const attributes = orAddressToAttributes(orAddressFromString(displayed, rfc2156));
        expect(attributes.organization_name).toEqual(["Ø"]);
        expect(attributes.domain_defined_attributes).toEqual([{ type: "Ø", value: "é" }]);
        expect(attributes.unformatted_postal_addresses).toEqual([["Ø"]]);
    });

    it("transcodes Teletex names, organizational units and PDS parameters", () => {
        const value = Uint8Array.of(0xe9);
        const address = new ORAddress(new BuiltInStandardAttributes(), undefined, [
            new ExtensionAttribute(teletex_common_name["&id"],
                teletex_common_name.encoderFor["&Type"]!(value, $.DER)),
            new ExtensionAttribute(teletex_personal_name["&id"],
                teletex_personal_name.encoderFor["&Type"]!(new TeletexPersonalName(value), $.DER)),
            new ExtensionAttribute(teletex_organizational_unit_names["&id"],
                teletex_organizational_unit_names.encoderFor["&Type"]!([value], $.DER)),
            new ExtensionAttribute(physical_delivery_office_name["&id"],
                physical_delivery_office_name.encoderFor["&Type"]!(new PDSParameter(undefined, value), $.DER)),
        ]);
        const displayed = address.toRFC2156String();
        expect(displayed).toContain("/CN=*{216}/");
        expect(displayed).toContain("/S=*{216}/");
        expect(displayed).toContain("/OU=*{216}/");
        expect(displayed).toContain("/PD-OFFICE=*{216}/");
        const attrs = orAddressToAttributes(orAddressFromString(displayed, rfc2156));
        expect(attrs.common_names).toEqual(["Ø"]);
        expect(attrs.personal_name[0].surname).toBe("Ø");
        expect(attrs.organizational_unit_names).toEqual([["Ø"]]);
        expect(attrs.pd_office_names).toEqual(["Ø"]);
    });

    it("rejects T.61 text outside the supported MIXER Latin-1 page", () => {
        const address = new ORAddress(new BuiltInStandardAttributes(), undefined, [
            new ExtensionAttribute(teletex_organization_name["&id"],
                teletex_organization_name.encoderFor["&Type"]!(Uint8Array.of(0xea), $.DER)),
        ]);
        expect(() => address.toRFC2156String()).toThrow(/Latin-1/);
    });

    it("emits parseable Teletex organization and DDA octets", () => {
        const organization = teletex_organization_name;
        const ddas = teletex_domain_defined_attributes;
        const address = new ORAddress(
            new BuiltInStandardAttributes({ iso_3166_alpha2_code: "US" }),
            undefined,
            [
                new ExtensionAttribute(organization["&id"], organization.encoderFor["&Type"]!(
                    Uint8Array.of(0x41, 0x40, 0x3b, 0x2f, 0x3d, 0x5a), $.DER,
                )),
                new ExtensionAttribute(ddas["&id"], ddas.encoderFor["&Type"]!(
                    [new TeletexDomainDefinedAttribute(Uint8Array.of(0x40), Uint8Array.of(0x3b))], $.DER,
                )),
            ],
        );
        const displayed = address.toRFC2156String();
        expect(displayed).toContain("/O=*A{064059}$/$=Z/");
        expect(displayed).toContain("/DD.*{064}=*{059}/");
        const attrs = orAddressToAttributes(orAddressFromString(displayed, rfc2156));
        expect(attrs.organization_name).toEqual(["A@;/=Z"]);
        expect(attrs.domain_defined_attributes).toEqual([{ type: "@", value: ";" }]);
    });

    it("encodes a non-printable Teletex postal address", () => {
        const postal = unformatted_postal_address;
        const address = new ORAddress(
            new BuiltInStandardAttributes({ iso_3166_alpha2_code: "US" }),
            undefined,
            [new ExtensionAttribute(postal["&id"], postal.encoderFor["&Type"]!(
                new UnformattedPostalAddress(undefined, Uint8Array.of(0x41, 0x3b, 0x40, 0x42)), $.DER,
            ))],
        );
        const displayed = address.toRFC2156String();
        expect(displayed).toContain("/PD-ADDRESS=*A{059064}B/");
        expect(orAddressToAttributes(orAddressFromString(displayed, rfc2156)).unformatted_postal_addresses)
            .toEqual([["A;@B"]]);
    });

    it("encodes the Teletex part when a printable postal form is also present", () => {
        const postal = unformatted_postal_address;
        const address = new ORAddress(
            new BuiltInStandardAttributes({ iso_3166_alpha2_code: "US" }),
            undefined,
            [new ExtensionAttribute(postal["&id"], postal.encoderFor["&Type"]!(
                new UnformattedPostalAddress(["Line"], Uint8Array.of(0x40, 0x3b)), $.DER,
            ))],
        );
        expect(address.toRFC2156String()).toContain("/PD-ADDRESS=Line*{064059}/");
    });

    it.each([
        "S=Rosé;C=US",
        "G=Émile;S=Smith;C=US",
        "O=Café;C=US",
        "O=a;;b;C=US",
        "OU1=Équipe;C=US",
        "CN=Émile;C=US",
        "PD-OF=Café;C=US",
        "PD-A1=Café;C=US",
        "DDA:é=value;C=US",
        "DDA:x=é;C=US",
    ])("rejects universal-only non-printable output: %s", (input) => {
        expect(() => orAddressFromString(input).toRFC2156String()).toThrow(RangeError);
    });

    it("uses a printable representation even when a non-printable universal one is present", () => {
        const organization = universal_organization_name;
        const address = new ORAddress(
            BuiltInStandardAttributes._from_object({ organization_name: "Example" }),
            undefined,
            [new ExtensionAttribute(organization["&id"], organization.encoderFor["&Type"]!(
                new UniversalOrBMPString({ four_octets: "Exémple" }), $.DER,
            ))],
        );
        expect(address.toRFC2156String()).toBe("/O=Example/");
    });

    it("formats printable universal-only organization and postal values", () => {
        const organization = universal_organization_name;
        const postal = universal_unformatted_postal_address;
        const address = new ORAddress(new BuiltInStandardAttributes(), undefined, [
            new ExtensionAttribute(organization["&id"], organization.encoderFor["&Type"]!(
                new UniversalOrBMPString({ four_octets: "A/B=Company" }), $.DER,
            )),
            new ExtensionAttribute(postal["&id"], postal.encoderFor["&Type"]!(
                new UniversalOrBMPString({ four_octets: "Line 1\r\nLine 2" }), $.DER,
            )),
        ]);
        expect(address.toRFC2156String()).toBe("/O=A$/B$=Company/PD-ADDRESS=Line 1|Line 2/");
    });
});

describe("TeletexPersonalName.toRFC2156String", () => {
    it("should use encoded-pn when every component is printable", () => {
        const name = new TeletexPersonalName(
            Uint8Array.from(Buffer.from("Rose")),
            Uint8Array.from(Buffer.from("Marshall")),
        );
        expect(name.toRFC2156String()).toBe("Marshall.Rose");
    });

    it("should display a yen octet in the surname as {165}", () => {
        const name = new TeletexPersonalName(Uint8Array.from([0xa5]));
        const displayed = name.toRFC2156String();
        expect(displayed).toContain("{165}");
        expect(displayed).toBe("S=*{165}");
    });

    it("transcodes a T.61 Ø in the surname to MIXER Latin-1", () => {
        const name = new TeletexPersonalName(Uint8Array.of(0xe9));
        expect(name.toRFC2156String()).toBe("S=*{216}");
    });
});

describe("UniversalPersonalName.toRFC2156String", () => {
    it("should convert unicode code points and use encoded-pn when printable", () => {
        const name = new UniversalPersonalName(
            new UniversalOrBMPString({ four_octets: "Rose" }),
            new UniversalOrBMPString({ four_octets: "Marshall" }),
        );
        expect(name.toRFC2156String()).toBe("Marshall.Rose");
    });

    it("rejects universal-only names outside the PrintableString repertoire", () => {
        const name = new UniversalPersonalName(
            new UniversalOrBMPString({ four_octets: "Rosé" }),
        );
        expect(() => name.toRFC2156String()).toThrow(RangeError);
    });
});
