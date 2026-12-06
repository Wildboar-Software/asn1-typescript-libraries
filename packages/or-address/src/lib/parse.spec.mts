import { describe, expect, it, vi } from "vitest";
import {
    builtInStandardAttributesFromString,
    orAddressFromString,
    parseAddressComponents,
} from "./parse.mjs";
import { orAddressToAttributes } from "./attrs.mjs";
import {
    BuiltInStandardAttributes,
    BuiltInDomainDefinedAttribute,
    ORAddress,
    PersonalName,
    TeletexDomainDefinedAttribute,
    TeletexPersonalName,
    UniversalDomainDefinedAttribute,
    UniversalPersonalName,
    universal_domain_defined_attributes,
} from "./modules/PkiPmiExternalDataTypes/index.mjs";

const rfc2156 = { rfc: 2156 as const };

describe("orAddressFromString RFC 1685", () => {
    it("should parse a mnemonic address", () => {
        const addr = orAddressFromString(
            "G=Jonathan;I=M;S=Wilbur;O=Wildboar Software;A=123;C=US",
        );
        expect(addr).not.toBeNull();
        const bisa = addr!.built_in_standard_attributes;
        expect(bisa.personal_name?.given_name).toBe("Jonathan");
        expect(bisa.personal_name?.initials).toBe("M");
        expect(bisa.personal_name?.surname).toBe("Wilbur");
        expect(bisa.organization_name).toBe("Wildboar Software");
        expect(bisa.administration_domain_name).toEqual({ numeric: "123" });
        expect(bisa.country_name).toEqual({ iso_3166_alpha2_code: "US" });
    });

    it("should default to RFC 1685 when options are omitted", () => {
        const addr = orAddressFromString("S=Wilbur;C=US");
        expect(addr?.built_in_standard_attributes.personal_name?.surname).toBe("Wilbur");
    });

    it("should unescape a doubled semicolon in a value", () => {
        const addr = orAddressFromString("O=a;;bank;S=b;C=US");
        expect(addr).not.toBeNull();
        const attrs = orAddressToAttributes(addr!);
        expect(attrs.organization_name).toContain("a;bank");
        expect(addr?.built_in_standard_attributes.personal_name?.surname).toBe("b");
    });

    it("should unescape == only in a DDA type", () => {
        const addr = orAddressFromString("DDA:foo==bar=value;C=US");
        expect(addr?.built_in_domain_defined_attributes).toEqual([
            expect.objectContaining({ type_: "foo=bar", value: "value" }),
        ]);
    });

    it("should leave a literal equals in a value", () => {
        const addr = orAddressFromString("O=foo=bar;C=US");
        expect(addr?.built_in_standard_attributes.organization_name).toBe("foo=bar");
    });

    it.each(["=Foo", "==Foo", "=", "=Foo=Bar"])(
        "parses and displays an organization beginning with equals: %s",
        (organization) => {
            const attributes = new BuiltInStandardAttributes(
                { iso_3166_alpha2_code: "US" }, undefined, undefined, undefined, undefined, organization,
            );
            const displayed = new ORAddress(attributes).toString();
            expect(orAddressFromString(displayed).built_in_standard_attributes.organization_name)
                .toBe(organization);
            expect(orAddressFromString(`/O=${organization}/C=US/`).built_in_standard_attributes.organization_name)
                .toBe(organization);
        },
    );

    it("parses personal-name values beginning with equals", () => {
        const input = "G===John;S==Smith";
        const address = orAddressFromString(`${input};C=US`);
        expect(address.built_in_standard_attributes.personal_name).toMatchObject({
            given_name: "==John", surname: "=Smith",
        });
        expect(PersonalName.fromString(input)?.surname).toBe("=Smith");
        expect(TeletexPersonalName.fromString(input)?.toJSON().surname).toBe("=Smith");
        expect(UniversalPersonalName.fromString(input)?.toJSON().surname).toBe("=Smith");
        expect(orAddressFromString(address.toString()).built_in_standard_attributes.personal_name?.surname)
            .toBe("=Smith");
    });

    it("parses DDA values beginning with equals when there is no unpaired separator", () => {
        const address = orAddressFromString("DDA:x==value==more;C=US");
        expect(orAddressToAttributes(address).domain_defined_attributes)
            .toEqual([{ type: "x", value: "=value==more" }]);
        expect(orAddressToAttributes(orAddressFromString(address.toString())).domain_defined_attributes)
            .toEqual([{ type: "x", value: "=value==more" }]);
        expect(orAddressToAttributes(orAddressFromString("/DDA:x==/C=US/")).domain_defined_attributes)
            .toEqual([{ type: "x", value: "=" }]);
    });

    it("prefers escaped DDA types over an ambiguous value beginning with equals", () => {
        const address = orAddressFromString("DDA:x==y=more;C=US");
        expect(orAddressToAttributes(address).domain_defined_attributes)
            .toEqual([{ type: "x=y", value: "more" }]);
        expect(orAddressToAttributes(orAddressFromString("DDA:x===value;C=US")).domain_defined_attributes)
            .toEqual([{ type: "x=", value: "value" }]);
    });

    it("parses bare standalone DDA values beginning with equals", () => {
        expect(BuiltInDomainDefinedAttribute.fromString("x==value")?.toJSON())
            .toEqual({ type: "x", value: "=value" });
        expect(TeletexDomainDefinedAttribute.fromString("x==value")?.toJSON())
            .toEqual({ type: "x", value: "=value" });
        expect(UniversalDomainDefinedAttribute.fromString("x==value")?.toJSON())
            .toEqual({ type: "x", value: "=value" });
    });

    it("should unescape doubled slashes in slash form", () => {
        const addr = orAddressFromString("/O=a//b/C=US/");
        expect(addr?.built_in_standard_attributes.organization_name).toBe("a/b");
    });

    it("should treat a third semicolon as a separator", () => {
        const addr = orAddressFromString("O=a;;;S=b;C=US");
        expect(addr).not.toBeNull();
        const attrs = orAddressToAttributes(addr!);
        expect(attrs.organization_name).toContain("a;");
        expect(addr?.built_in_standard_attributes.personal_name?.surname).toBe("b");
    });

    it("should keep DDA appearance order", () => {
        const addr = orAddressFromString("DDA:a=1;DDA:b=2;C=US");
        expect(addr?.built_in_domain_defined_attributes?.map((d) => d.type_))
            .toEqual(["a", "b"]);
    });

    it("should assemble OU1 through OU4 in numeric order", () => {
        const addr = orAddressFromString("OU1=one;OU2=two;C=US");
        expect(addr?.built_in_standard_attributes.organizational_unit_names)
            .toEqual(["one", "two"]);
    });

    it("should use PD-PC for the postal code rather than PD-PN", () => {
        const addr = orAddressFromString("PD-PC=12345;PD-PN=Smith;PD-C=US");
        expect(addr).not.toBeNull();
        const attrs = orAddressToAttributes(addr!);
        expect(attrs.postal_codes).toContain("12345");
        expect(attrs.pd_personal_names).toContain("Smith");
    });

    it("should fail when an earlier OU is missing", () => {
        expect(() => orAddressFromString("OU2=two;C=US")).toThrow();
    });

    it("should not treat a mixed slash and semicolon as two pairs", () => {
        const addr = orAddressFromString("/O=Andy;S=Wharol/C=US/");
        expect(orAddressToAttributes(addr).organization_name).toEqual(["Andy;S=Wharol"]);
        expect(addr.built_in_standard_attributes.personal_name).toBeUndefined();
        expect(() => orAddressFromString("/G=Andy;S=Wharol/C=US/")).toThrow(SyntaxError);
    });

    it("should not unescape RFC 2156 $ quoting", () => {
        expect(() => orAddressFromString("/O=a$/b/C=US/")).toThrow();
    });
});

describe("orAddressFromString RFC 2156", () => {
    it("should parse a canonical std-or-address", () => {
        const addr = orAddressFromString(
            "/G=Andy/S=Wharol/O=MMNY/ADMD=ATT/C=us/",
            rfc2156,
        );
        expect(addr).not.toBeNull();
        const bisa = addr!.built_in_standard_attributes;
        expect(bisa.personal_name?.given_name).toBe("Andy");
        expect(bisa.personal_name?.surname).toBe("Wharol");
        expect(bisa.organization_name).toBe("MMNY");
        expect(bisa.administration_domain_name).toEqual({ printable: "ATT" });
        expect(bisa.country_name).toEqual({ iso_3166_alpha2_code: "US" });
    });

    it("should accept mixed delimiters", () => {
        const addr = orAddressFromString(
            "/G=Andy;S=Wharol/O=MMNY;ADMD=ATT/C=us/",
            rfc2156,
        );
        expect(addr?.built_in_standard_attributes.personal_name?.surname).toBe("Wharol");
        expect(addr?.built_in_standard_attributes.organization_name).toBe("MMNY");
    });

    it("should unescape $ quoting", () => {
        const addr = orAddressFromString("/O=a$/b/C=US/", rfc2156);
        expect(addr?.built_in_standard_attributes.organization_name).toBe("a/b");
    });

    it("should parse PN as encoded-pn", () => {
        const addr = orAddressFromString("/PN=Marshall.M.T.Rose/C=US/", rfc2156);
        const pn = addr?.built_in_standard_attributes.personal_name;
        expect(pn?.given_name).toBe("Marshall");
        expect(pn?.initials).toBe("MT");
        expect(pn?.surname).toBe("Rose");
    });

    it("should accept UA-ID as the numeric user identifier", () => {
        const addr = orAddressFromString("/UA-ID=12345/C=US/", rfc2156);
        expect(addr?.built_in_standard_attributes.numeric_user_identifier).toBe("12345");
    });

    it("should parse PD-ADDRESS pipe-separated lines", () => {
        const addr = orAddressFromString(
            "/PD-ADDRESS=The Dome|The Square|Richmond|England/PD-C=GB/",
            rfc2156,
        );
        expect(addr).not.toBeNull();
        const attrs = orAddressToAttributes(addr!);
        expect(attrs.unformatted_postal_addresses[0]).toEqual([
            "The Dome",
            "The Square",
            "Richmond",
            "England",
        ]);
    });

    it("should parse DD.Title as a domain-defined attribute", () => {
        const addr = orAddressFromString("/DD.Title=Manager/C=US/", rfc2156);
        expect(addr?.built_in_domain_defined_attributes).toEqual([
            expect.objectContaining({ type_: "Title", value: "Manager" }),
        ]);
    });

    it("accepts DDA. as an input alias and generates the primary DD. form", () => {
        const address = orAddressFromString("/DDA.Role=Manager/C=US/", rfc2156);
        expect(orAddressToAttributes(address).domain_defined_attributes)
            .toEqual([{ type: "Role", value: "Manager" }]);
        expect(address.toRFC2156String()).toContain("/DD.Role=Manager/");
        expect(address.toRFC2156String()).not.toContain("/DDA.");
        expect(parseAddressComponents([["DDA.Role", "Manager"]], rfc2156)
            ?.built_in_domain_defined_attributes?.[0].toJSON())
            .toEqual({ type: "Role", value: "Manager" });
    });

    it.each([
        ["/DD.*{165}=*{233}/C=US/", "¥", "é"],
        ["/DD:*{165}=*{233}/C=US/", "¥", "é"],
        ["/DDA:*{165}=*{233}/C=US/", "¥", "é"],
        ["/DDA.*{165}=*{233}/C=US/", "¥", "é"],
        ["/dDa.Role=Manager/C=US/", "Role", "Manager"],
        ["/DDA.a$=b=Manager/C=US/", "a=b", "Manager"],
        ["/DDA.a$/b=Manager/C=US/", "a/b", "Manager"],
        ["/DD1.*{165}=*{233}/C=US/", "¥", "é"],
        ["/DD1:*{165}=*{233}/C=US/", "¥", "é"],
        ["/DD.Role*{165}=Manager*{233}/C=US/", "¥", "é"],
        ["/DD.Role=Manager*{233}/C=US/", "Role", "é"],
        ["/DD.a$=b=Manager/C=US/", "a=b", "Manager"],
        ["/DD.a$/b=Manager/C=US/", "a/b", "Manager"],
    ])("decodes the DDA type and value in %s", (input, type, value) => {
        const address = orAddressFromString(input, rfc2156);
        expect(orAddressToAttributes(address).domain_defined_attributes).toEqual([{ type, value }]);
    });

    it.each(["*{321}", "*{12}", "*{027041118233}", "*"])(
        "rejects malformed or unsupported MIXER DDA type %s",
        (type) => {
            expect(() => orAddressFromString(`/DD.${type}=value/C=US/`, rfc2156)).toThrow();
        },
    );

    it("reports Latin-1 decoding errors in the DDA type", () => {
        expect(() => orAddressFromString("/DD.*{321}=value/C=US/", rfc2156))
            .toThrow("exceeds 255");
        expect(() => orAddressFromString("/DD.*{027041118233}=value/C=US/", rfc2156))
            .toThrow("character-set switching is not supported");
    });

    it("stores the decoded type and value together in the universal attribute", () => {
        const address = orAddressFromString("/DD.*{165}=*{233}/C=US/", rfc2156);
        const extension = address.extension_attributes!.find(
            (attr) => attr.extension_attribute_type === universal_domain_defined_attributes["&id"],
        )!;
        const [dda] = universal_domain_defined_attributes.decoderFor["&Type"]!(
            extension.extension_attribute_value,
        );
        expect(dda.type_.character_encoding).toEqual({ four_octets: "¥" });
        expect(dda.value.character_encoding).toEqual({ four_octets: "é" });
    });

    it("keeps numbered encoded DDA types in their specified order", () => {
        const address = orAddressFromString("/DD2.*{233}=*{232}/DD1.*{165}=*{163}/C=US/", rfc2156);
        expect(orAddressToAttributes(address).domain_defined_attributes)
            .toEqual([{ type: "¥", value: "£" }, { type: "é", value: "è" }]);
    });

    it("does not interpret MIXER Teletex syntax in RFC 1685 DDA types", () => {
        const address = orAddressFromString("DDA:*{165}=*{233}");
        expect(orAddressToAttributes(address).domain_defined_attributes)
            .toEqual([{ type: "*{165}", value: "*{233}" }]);
    });

    it("should match keywords case-insensitively and keep DDA type case", () => {
        const addr = orAddressFromString("/admd=ATT/pn=Rose/dd.Title=Manager/c=us/", rfc2156);
        expect(addr?.built_in_standard_attributes.administration_domain_name)
            .toEqual({ printable: "ATT" });
        expect(addr?.built_in_standard_attributes.personal_name?.surname).toBe("Rose");
        expect(addr?.built_in_domain_defined_attributes?.[0]?.type_).toBe("Title");
    });

    it("should inject a blank ADMD when C is present", () => {
        const addr = orAddressFromString("/S=Rose/C=US/", rfc2156);
        expect(addr?.built_in_standard_attributes.administration_domain_name)
            .toEqual({ numeric: " " });
    });

    it("should interpret an omitted RFC 1685 ADMD as a single space", () => {
        const addr = orAddressFromString("S=Rose;C=US");
        expect(addr?.built_in_standard_attributes.administration_domain_name)
            .toEqual({ numeric: " " });
    });

    it("should reverse repeated OU so the rightmost is most significant", () => {
        const addr = orAddressFromString("/OU=low/OU=high/O=org/C=US/", rfc2156);
        expect(addr?.built_in_standard_attributes.organizational_unit_names)
            .toEqual(["high", "low"]);
    });

    it("should reverse RFC 2156 DD attributes so the rightmost is most significant", () => {
        const addr = orAddressFromString("/DD.a=1/DD.b=2/C=US/", rfc2156);
        expect(addr?.built_in_domain_defined_attributes?.map((d) => d.type_))
            .toEqual(["b", "a"]);
    });

    it("keeps RFC 2156 occurrence order across mixed DDA aliases", () => {
        const address = orAddressFromString("/DDA.a=1/DD.b=2/DDA:c=3/DD:d=4/", rfc2156);
        expect(orAddressToAttributes(address).domain_defined_attributes).toEqual([
            { type: "d", value: "4" }, { type: "c", value: "3" },
            { type: "b", value: "2" }, { type: "a", value: "1" },
        ]);
        expect(address.toRFC2156String()).toBe("/DD.a=1/DD.b=2/DD.c=3/DD.d=4/");
    });

    it("keeps RFC 1685 occurrence order across accepted unnumbered aliases", () => {
        const address = orAddressFromString("DDA:a=1;DD.b=2;DDA.c=3");
        expect(orAddressToAttributes(address).domain_defined_attributes).toEqual([
            { type: "a", value: "1" }, { type: "b", value: "2" }, { type: "c", value: "3" },
        ]);
    });

    it.each([
        "/DDA.=value/",
        "/DDA.a=1/DD1.b=2/",
        "/DD1.b=2/DDA.a=1/",
        "/DDAA.a=1/",
    ])("rejects invalid or mixed DDA labels: %s", (input) => {
        expect(() => orAddressFromString(input, rfc2156)).toThrow(SyntaxError);
    });

    it("should fail when bare OU is mixed with OU1", () => {
        expect(() => orAddressFromString("/OU=low/OU1=one/C=US/", rfc2156)).toThrow();
    });

    it("should fail when PD-ADDRESS is mixed with PD-A1", () => {
        expect(() => orAddressFromString(
            "/PD-ADDRESS=The Dome/PD-A1=Other/PD-C=GB/",
            rfc2156,
        )).toThrow();
    });

    it("should fail when PN is mixed with G, I, or S", () => {
        expect(() => orAddressFromString("/PN=Rose/G=Marshall/C=US/", rfc2156)).toThrow();
        expect(() => orAddressFromString("/G=Marshall/PN=Rose/C=US/", rfc2156)).toThrow();
    });

    it("should allow PN with a separate GQ", () => {
        const addr = orAddressFromString("/PN=Rose/GQ=Jr/C=US/", rfc2156);
        expect(addr?.built_in_standard_attributes.personal_name?.surname).toBe("Rose");
        expect(addr?.built_in_standard_attributes.personal_name?.generation_qualifier)
            .toBe("Jr");
    });

    it("should fail when NET-NUM is mixed with ISDN", () => {
        expect(() => orAddressFromString("/NET-NUM=123/ISDN=456/C=US/", rfc2156)).toThrow();
    });

    it("should decode teletex-and-or-ps {ddd} sequences", () => {
        const addr = orAddressFromString("/CN=yen*{165}/C=US/", rfc2156);
        expect(addr).not.toBeNull();
        const attrs = orAddressToAttributes(addr!);
        expect(attrs.common_names[0]).not.toBe("yen*{165}");
        expect(attrs.common_names[0]).not.toContain("{165}");
    });

    it("should not interpret teletex-and-or-ps in RFC 1685 values", () => {
        const addr = orAddressFromString("CN=yen*{165};C=US");
        expect(addr).not.toBeNull();
        const attrs = orAddressToAttributes(addr!);
        expect(attrs.common_names[0]).toBe("yen*{165}");
    });

    it("should not unescape doubled RFC 1685 delimiters as quoting", () => {
        expect(() => orAddressFromString("/O=a//b/C=US/", rfc2156)).toThrow();
    });
});

describe("orAddressFromString whitespace", () => {
    it("should allow a space after a delimiter before a label", () => {
        const addr = orAddressFromString("G=Andy; S=Wharol; C=US");
        expect(addr?.built_in_standard_attributes.personal_name?.given_name).toBe("Andy");
        expect(addr?.built_in_standard_attributes.personal_name?.surname).toBe("Wharol");
    });

    it("should trim leading and trailing spaces on the whole string", () => {
        const addr = orAddressFromString("  S=Rose;C=US  ");
        expect(addr?.built_in_standard_attributes.personal_name?.surname).toBe("Rose");
    });

    it("should not treat a space before equals as the G keyword", () => {
        expect(() => orAddressFromString("G =John;C=US")).toThrow();
    });

    it("should keep interior spaces in values", () => {
        const addr = orAddressFromString("O=a bank ltd;C=US");
        expect(addr?.built_in_standard_attributes.organization_name).toBe("a bank ltd");
    });
});

describe("personal names require a surname", () => {
    it.each([
        ["G", "John"],
        ["I", "J"],
        ["GQ", "Jr"],
        ["q", "Jr"],
    ])("rejects %s without a surname in both RFC formats", (label, value) => {
        const components: [string, string][] = [[label, value], ["C", "US"]];
        expect(parseAddressComponents(components)).toBeNull();
        expect(parseAddressComponents(components, rfc2156)).toBeNull();

        const rfc1685Text = `${label}=${value};C=US`;
        const rfc2156Text = `/${label}=${value}/C=US/`;
        expect(() => orAddressFromString(rfc1685Text)).toThrow(SyntaxError);
        expect(() => ORAddress.fromString(rfc1685Text)).toThrow(SyntaxError);
        expect(() => BuiltInStandardAttributes.fromString(rfc1685Text)).toThrow(SyntaxError);
        expect(() => orAddressFromString(rfc2156Text, rfc2156)).toThrow(SyntaxError);
        expect(() => ORAddress.fromString(rfc2156Text, rfc2156)).toThrow(SyntaxError);
    });

    it("rejects multiple supplied components and non-printable names without a surname", () => {
        expect(() => orAddressFromString("G=John;I=J;C=US")).toThrow(SyntaxError);
        expect(() => orAddressFromString("G=Émile;C=US")).toThrow(SyntaxError);
        expect(() => orAddressFromString("/G=*{233}/C=US/", rfc2156)).toThrow(SyntaxError);
    });

    it("accepts addresses without any personal-name components", () => {
        const address = orAddressFromString("CN=John;PD-PN=Smith;C=US");
        expect(address.built_in_standard_attributes.personal_name).toBeUndefined();
        const attributes = orAddressToAttributes(address);
        expect(attributes.common_names).toEqual(["John"]);
        expect(attributes.pd_personal_names).toEqual(["Smith"]);
    });

    it("preserves printable and universal names when a surname is present", () => {
        const printable = orAddressFromString("G=John;I=J;Q=Jr;S=Smith;C=US");
        expect(orAddressToAttributes(printable).personal_name).toEqual([{
            surname: "Smith", "given-name": "John", initials: "J", "generation-qualifier": "Jr",
        }]);
        const universal = orAddressFromString("G=Émile;S=Rosé;C=US");
        expect(orAddressToAttributes(universal).personal_name[0]).toMatchObject({
            surname: "Rosé", "given-name": "Émile",
        });
        expect(orAddressFromString("S=Smith;C=US").built_in_standard_attributes.personal_name?.surname)
            .toBe("Smith");
    });

    it.each(["/PN=Rose/GQ=Jr/C=US/", "/GQ=Jr/PN=Rose/C=US/"])(
        "accepts a compound PN with a separate qualifier: %s",
        (input) => {
            const name = orAddressFromString(input, rfc2156).built_in_standard_attributes.personal_name;
            expect(name?.surname).toBe("Rose");
            expect(name?.generation_qualifier).toBe("Jr");
        },
    );
});

describe("orAddressFromString empty and malformed", () => {
    it.each([
        "",
        "/",
        "///",
        ";;;",
        "   ",
    ])("should reject %j", (s) => {
        expect(() => orAddressFromString(s)).toThrow();
        expect(() => orAddressFromString(s, rfc2156)).toThrow();
    });

    it("should reject a zero-length label", () => {
        expect(() => orAddressFromString("=value;C=US")).toThrow();
        expect(() => orAddressFromString("/=US/", rfc2156)).toThrow();
    });

    it("should reject a zero-length value", () => {
        expect(() => orAddressFromString("G=;S=Smith;C=US")).toThrow();
        expect(() => orAddressFromString("/G=/S=Smith/C=US/", rfc2156)).toThrow();
    });

    it("should reject a component with no equals", () => {
        expect(() => orAddressFromString("/G=John/Smith/C=US/", rfc2156)).toThrow();
    });

    it("should reject a trailing $ in RFC 2156", () => {
        expect(() => orAddressFromString("/O=a$", rfc2156)).toThrow();
    });

    it("should reject a malformed PN", () => {
        expect(() => orAddressFromString("/PN=/C=US/", rfc2156)).toThrow();
        expect(() => orAddressFromString("/PN=Rose./C=US/", rfc2156)).toThrow();
        expect(() => orAddressFromString("/PN=..Rose/C=US/", rfc2156)).toThrow();
        expect(() => orAddressFromString("/PN=Marshall.Rosé/C=US/", rfc2156)).toThrow();
    });

    it("should parse J.Smith as initials plus surname", () => {
        const addr = orAddressFromString("/PN=J.Smith/C=US/", rfc2156);
        expect(addr?.built_in_standard_attributes.personal_name?.given_name)
            .toBeUndefined();
        expect(addr?.built_in_standard_attributes.personal_name?.initials).toBe("J");
        expect(addr?.built_in_standard_attributes.personal_name?.surname).toBe("Smith");
    });

    it("should reject PD-ADDRESS with more than six lines", () => {
        expect(() => orAddressFromString(
            "/PD-ADDRESS=a|b|c|d|e|f|g/PD-C=GB/",
            rfc2156,
        )).toThrow();
    });

    it("should reject an invalid country", () => {
        expect(() => orAddressFromString("C=USA")).toThrow();
    });

    it("should reject a non-numeric UA-ID", () => {
        expect(() => orAddressFromString("/UA-ID=abc/C=US/", rfc2156)).toThrow();
    });

    it("should reject an unknown T-TY", () => {
        expect(() => orAddressFromString("/T-TY=modem/C=US/", rfc2156)).toThrow();
    });

    it("should reject an unknown keyword", () => {
        expect(() => orAddressFromString("FOO=bar;C=US")).toThrow();
    });

    it("should reject a duplicate singleton keyword", () => {
        expect(() => orAddressFromString("/C=US/C=GB/", rfc2156)).toThrow();
    });
});

describe("parser constraint failures", () => {
    it.each([
        ["ISDN=" + "1".repeat(16), "ISDN=" + "1".repeat(15)],
        ["ISDN=123x" + "1".repeat(41), "ISDN=123x" + "1".repeat(40)],
        ["NET-NUM=" + "1".repeat(16), "NET-NUM=" + "1".repeat(15)],
        ["NET-NUM=123;NET-SUB=" + "1".repeat(41), "NET-NUM=123;NET-SUB=" + "1".repeat(40)],
        ["S=" + "é".repeat(65), "S=" + "é".repeat(64)],
        ["S=é;G=" + "é".repeat(41), "S=é;G=" + "é".repeat(40)],
        ["S=é;I=" + "é".repeat(17), "S=é;I=" + "é".repeat(16)],
        ["S=é;Q=" + "é".repeat(17), "S=é;Q=" + "é".repeat(16)],
        ["DDA:" + "é".repeat(9) + "=a", "DDA:" + "é".repeat(8) + "=a"],
        ["DDA:a=" + "é".repeat(129), "DDA:a=" + "é".repeat(128)],
        ["DDA:" + "a".repeat(9) + "=a", "DDA:" + "a".repeat(8) + "=a"],
        ["DDA:a=" + "a".repeat(129), "DDA:a=" + "a".repeat(128)],
        ["O=" + "a".repeat(65), "O=" + "a".repeat(64)],
    ])("rejects overlong %s and accepts the boundary", (invalid, valid) => {
        expect(() => ORAddress.fromString(invalid)).toThrow();
        expect(() => BuiltInStandardAttributes.fromString(invalid)).toThrow();
        expect(ORAddress.fromString(valid)).not.toBeNull();
    });

    it.each([
        ["/CN=*{027041118194194065}/C=US/", "/CN=*{194}A/C=US/"],
        ["/DD.test=*{027041118194194065}/C=US/", "/DD.test=*{194}A/C=US/"],
        ["/PD-ADDRESS=*{027041118194194065}/C=US/", "/PD-ADDRESS=*{194}A/C=US/"],
    ])("rejects unsupported Teletex switching in %s", (invalid, valid) => {
        expect(() => ORAddress.fromString(invalid, rfc2156)).toThrow("character-set switching is not supported");
        expect(() => builtInStandardAttributesFromString(invalid, rfc2156)).toThrow("character-set switching is not supported");
        expect(ORAddress.fromString(valid, rfc2156)).not.toBeNull();
    });

    it("rejects overlong network and universal-name values in RFC 2156", () => {
        expect(() => ORAddress.fromString("/ISDN=" + "1".repeat(16) + "/C=US/", rfc2156)).toThrow();
        expect(ORAddress.fromString("/ISDN=" + "1".repeat(15) + "/C=US/", rfc2156)).not.toBeNull();
        expect(() => ORAddress.fromString("/S=" + "é".repeat(65) + "/C=US/", rfc2156)).toThrow();
        expect(ORAddress.fromString("/S=" + "é".repeat(64) + "/C=US/", rfc2156)).not.toBeNull();
    });

    it("rejects too many built-in domain-defined attributes", () => {
        const dda = "DDA:a=b";
        expect(() => ORAddress.fromString(Array(5).fill(dda).join(";"))).toThrow();
        expect(ORAddress.fromString(Array(4).fill(dda).join(";"))).not.toBeNull();
    });

    it("preserves specific constructor error messages", () => {
        expect(() => ORAddress.fromString("ISDN=" + "1".repeat(16)))
            .toThrow("ExtendedNetworkAddress-e163-4-address.number must be 15 characters or less");
        expect(() => ORAddress.fromString("S=" + "é".repeat(65)))
            .toThrow("UniversalPersonalName.surname must be 64 characters or less");
        expect(() => ORAddress.fromString("O=" + "a".repeat(65)))
            .toThrow("Organization name must be 64 characters or less");
        expect(() => ORAddress.fromString("C=USA")).toThrow("invalid country name");
    });

    it("throws syntax errors when parsing cannot identify valid components", () => {
        expect(() => ORAddress.fromString("not an address")).toThrow("Invalid RFC 1685 O/R address syntax");
        expect(() => ORAddress.fromString("UNKNOWN=value")).toThrow("Invalid RFC 1685 O/R address components");
        expect(() => BuiltInStandardAttributes.fromString("UNKNOWN=value")).toThrow(SyntaxError);
    });

    it("does not suppress unexpected errors from a component source", () => {
        const error = new Error("unexpected component source failure");
        const components: Iterable<[string, string]> = {
            [Symbol.iterator]() {
                throw error;
            },
        };
        expect(() => parseAddressComponents(components)).toThrow(error);
    });

    it.each([
        new Error("unexpected personal name failure"),
        new TypeError("unexpected personal name failure"),
    ])("does not suppress unexpected errors from encoded personal name parsing", (error) => {
        const spy = vi.spyOn(PersonalName, "fromRFC2156String").mockImplementation(() => {
            throw error;
        });
        try {
            expect(() => ORAddress.fromString("/PN=Rose/C=US/", rfc2156)).toThrow(error);
        } finally {
            spy.mockRestore();
        }
    });

    it("reports unsupported MIXER Teletex designations", () => {
        expect(() => ORAddress.fromString("/CN=*{027045090233}/C=US/", rfc2156))
            .toThrow("character-set switching is not supported");
    });
});

describe("RFC 2156 Latin-1 decoding", () => {
    it.each([
        ["{233}", "é"],
        ["Ros{233}", "Rosé"],
        ["{165}{194194}A", "¥ÂÂA"],
        ["{000}{255}", "\0ÿ"],
        ["é", "é"],
    ])("decodes %s as Latin-1", (encoded, expected) => {
        const address = ORAddress.fromString(`/CN=*${encoded}/C=US/`, rfc2156);
        expect(orAddressToAttributes(address).common_names).toContain(expected);
    });

    it.each(["{}", "{12}", "{12x}", "{233", "}", "{256}", "{321}", "{999}", "Ā"])(
        "rejects invalid Teletex input %s",
        (encoded) => {
            expect(() => ORAddress.fromString(`/CN=*${encoded}/C=US/`, rfc2156)).toThrow();
        },
    );

    it.each(["014", "015", "025", "027", "029", "142", "143"])(
        "rejects unsupported shift or escape octet %s",
        (octet) => {
            expect(() => ORAddress.fromString(`/CN=*{${octet}}/C=US/`, rfc2156))
                .toThrow("character-set switching is not supported");
        },
    );

    it.each(["CN", "DD.test", "PD-ADDRESS"])("rejects out-of-range octets in %s", (label) => {
        expect(() => ORAddress.fromString(`/${label}=*{321}/C=US/`, rfc2156)).toThrow("exceeds 255");
    });

    it("preserves CRLF in unformatted postal addresses", () => {
        const address = ORAddress.fromString("/PD-ADDRESS=*{065013010066}/C=US/", rfc2156);
        expect(orAddressToAttributes(address).unformatted_postal_addresses[0]).toEqual(["A", "B"]);
    });
});
