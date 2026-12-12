import { DER, _encodeUTF8String } from "@wildboar/asn1/functional";
import { PresentationAddress } from "@wildboar/presentation-address";
import { describe, expect, it } from "vitest";
import {
    BuiltInDomainDefinedAttribute,
    BuiltInStandardAttributes,
    ExtendedNetworkAddress_e163_4_address,
    ExtensionAttribute,
    ORAddress,
    PDSParameter,
    PersonalName,
    UniversalDomainDefinedAttribute,
    UniversalOrBMPString,
    _decode_ORAddress,
    _encode_ExtendedNetworkAddress,
    _encode_ORAddress,
    _encode_PDSParameter,
    _encode_PhysicalDeliveryCountryName,
    _encode_PostalCode,
    _encode_TeletexCommonName,
    _encode_UniversalCommonName,
    _encode_UniversalDomainDefinedAttributes,
    _encode_UniversalOrganizationName,
    compareORAddressInfo,
    extended_network_address,
    normalizeORAddressInfo,
    orAddressesMatch,
    orAddressToInfo,
    physical_delivery_country_name,
    postal_code,
    street_address,
    teletex_common_name,
    universal_common_name,
    universal_domain_defined_attributes,
    universal_organization_name,
} from "../index.mjs";

function roundTrip(address: ORAddress): ORAddress {
    return _decode_ORAddress(_encode_ORAddress(address, DER));
}

describe("O/R address matching", () => {
    it("matches country codes, names, ordered OUs and domain-defined attributes", () => {
        const ous = [" Sales ", "West"];
        const a = new ORAddress(
            new BuiltInStandardAttributes(
                { iso_3166_alpha2_code: "US" }, { printable: " 12 34 " },
                undefined, undefined, undefined, "  Example Corp ", undefined,
                new PersonalName("Smith", "Alice"), ous,
            ),
            [new BuiltInDomainDefinedAttribute("Dept", " Accounts ")],
        );
        const b = new ORAddress(
            new BuiltInStandardAttributes(
                { x121_dcc_code: "310" }, { numeric: "1234" },
                undefined, undefined, undefined, "example  corp", undefined,
                new PersonalName("SMITH", "ALICE"), ["sales", "WEST"],
            ),
            [new BuiltInDomainDefinedAttribute("dept", "accounts")],
        );
        expect(orAddressesMatch(a, roundTrip(b))).toBe(true);
        expect(ous).toEqual([" Sales ", "West"]);
        const raw = orAddressToInfo(a, false);
        expect(raw).not.toBeNull();
        expect(normalizeORAddressInfo(raw!)).toEqual(orAddressToInfo(a));
    });

    it("matches numeric and printable postal codes and Teletex/Universal names", () => {
        const a = new ORAddress(new BuiltInStandardAttributes(), undefined, [
            new ExtensionAttribute(postal_code["&id"]!, _encode_PostalCode({ numeric_code: "902 10" }, DER)),
            new ExtensionAttribute(teletex_common_name["&id"]!, _encode_TeletexCommonName(
                Uint8Array.of(0x43, 0x61, 0x66, 0xc2, 0x65, 0xcc), DER,
            )),
            new ExtensionAttribute(street_address["&id"]!, _encode_PDSParameter(new PDSParameter(" Main Street "), DER)),
        ]);
        const b = new ORAddress(new BuiltInStandardAttributes(), undefined, [
            new ExtensionAttribute(postal_code["&id"]!, _encode_PostalCode({ printable_code: "90210" }, DER)),
            new ExtensionAttribute(universal_common_name["&id"]!, _encode_UniversalCommonName(
                new UniversalOrBMPString({ two_octets: "café" }, "en"), DER,
            )),
            new ExtensionAttribute(street_address["&id"]!, _encode_PDSParameter(
                new PDSParameter(undefined, Uint8Array.from(Buffer.from("main street"))), DER,
            )),
        ]);
        expect(orAddressesMatch(roundTrip(a), roundTrip(b))).toBe(true);
    });

    it("matches any corresponding repertoire form without mixing DDA maps", () => {
        const bmp = (text: string) => new UniversalOrBMPString({ two_octets: text });
        const dual = new ORAddress(
            new BuiltInStandardAttributes(undefined, undefined, undefined, undefined, undefined, "Mueller"),
            [new BuiltInDomainDefinedAttribute("dept", "sales")],
            [
                new ExtensionAttribute(universal_organization_name["&id"]!, _encode_UniversalOrganizationName(bmp("Müller"), DER)),
                new ExtensionAttribute(universal_domain_defined_attributes["&id"]!, _encode_UniversalDomainDefinedAttributes(
                    [new UniversalDomainDefinedAttribute(bmp("DEPT"), bmp("Vertrieb"))], DER,
                )),
            ],
        );
        const universal = new ORAddress(new BuiltInStandardAttributes(), undefined, [
            new ExtensionAttribute(universal_organization_name["&id"]!, _encode_UniversalOrganizationName(bmp("müller"), DER)),
            new ExtensionAttribute(universal_domain_defined_attributes["&id"]!, _encode_UniversalDomainDefinedAttributes(
                [new UniversalDomainDefinedAttribute(bmp("dept"), bmp("VERTRIEB"))], DER,
            )),
        ]);
        const mixed = new ORAddress(
            new BuiltInStandardAttributes(undefined, undefined, undefined, undefined, undefined, "Mueller"),
            [new BuiltInDomainDefinedAttribute("dept", "other")],
        );
        expect(orAddressesMatch(universal, dual)).toBe(true);
        expect(orAddressesMatch(mixed, dual)).toBe(false);
    });

    it("compares physical country and numeric extended network addresses", () => {
        const address = (dcc: boolean, number: string) => new ORAddress(new BuiltInStandardAttributes(), undefined, [
            new ExtensionAttribute(physical_delivery_country_name["&id"]!, _encode_PhysicalDeliveryCountryName(
                dcc ? { x121_dcc_code: "234" } : { iso_3166_alpha2_code: "GB" }, DER,
            )),
            new ExtensionAttribute(extended_network_address["&id"]!, _encode_ExtendedNetworkAddress(
                { e163_4_address: new ExtendedNetworkAddress_e163_4_address(number, "99") }, DER,
            )),
        ]);
        expect(orAddressesMatch(address(true, "44 207"), address(false, "44207"))).toBe(true);
        expect(orAddressesMatch(address(true, "44 207"), address(false, "44208"))).toBe(false);
    });

    it("compares PSAP selectors and asserted network-address subsets", () => {
        const address = (p: PresentationAddress) => new ORAddress(new BuiltInStandardAttributes(), undefined, [
            new ExtensionAttribute(extended_network_address["&id"]!, _encode_ExtendedNetworkAddress(
                { psap_address: p }, DER,
            )),
        ]);
        const small = address(new PresentationAddress(Uint8Array.of(1), undefined, undefined, [Uint8Array.of(2)]));
        const large = address(new PresentationAddress(Uint8Array.of(1), undefined, undefined, [Uint8Array.of(3), Uint8Array.of(2)]));
        const other = address(new PresentationAddress(Uint8Array.of(9), undefined, undefined, [Uint8Array.of(2)]));
        expect(orAddressesMatch(small, large)).toBe(true);
        expect(orAddressesMatch(large, small)).toBe(false);
        expect(orAddressesMatch(small, other)).toBe(false);
        expect(compareORAddressInfo(
            { extendedNetworkAddress: new PresentationAddress(undefined, undefined, undefined, []) },
            { extendedNetworkAddress: new PresentationAddress(undefined, undefined, undefined, [Uint8Array.of(2)]) },
        )).toBe(true);
        expect(compareORAddressInfo(
            { extendedNetworkAddress: ["123"] },
            { extendedNetworkAddress: new PresentationAddress(undefined, undefined, undefined, [Uint8Array.of(2)]) },
        )).toBe(false);
        const longNSAP = new Uint8Array(1024).fill(0xa5);
        const structural = {
            pSelector: undefined, sSelector: undefined, tSelector: undefined,
            nAddresses: [longNSAP.slice()],
        } as unknown as PresentationAddress;
        expect(compareORAddressInfo(
            { extendedNetworkAddress: new PresentationAddress(undefined, undefined, undefined, [longNSAP]) },
            { extendedNetworkAddress: structural },
        )).toBe(true);
    });

    it("returns undefined for empty, unsupported and duplicate extension attributes", () => {
        const empty = new ORAddress(new BuiltInStandardAttributes());
        const valid = new ORAddress(new BuiltInStandardAttributes({ iso_3166_alpha2_code: "US" }));
        const ext = new ExtensionAttribute(postal_code["&id"]!, _encode_PostalCode({ printable_code: "123" }, DER));
        const duplicate = new ORAddress(new BuiltInStandardAttributes(), undefined, [ext, ext]);
        const unknown = new ORAddress(new BuiltInStandardAttributes(), undefined, [
            new ExtensionAttribute(999, _encode_PostalCode({ printable_code: "123" }, DER)),
        ]);
        expect(orAddressesMatch(empty, valid)).toBeUndefined();
        expect(orAddressesMatch(valid, duplicate)).toBeUndefined();
        expect(orAddressesMatch(valid, unknown)).toBeUndefined();
    });

    it("propagates malformed extension decoding errors", () => {
        const malformed = new ORAddress(new BuiltInStandardAttributes(), undefined, [
            new ExtensionAttribute(postal_code["&id"]!, _encodeUTF8String("not a postal code", DER)),
        ]);
        const valid = new ORAddress(new BuiltInStandardAttributes({ iso_3166_alpha2_code: "US" }));
        expect(() => orAddressesMatch(valid, malformed)).toThrow();
    });

    it("rejects conflicting domain-defined types and retains unknown country codes", () => {
        const conflicting = new ORAddress(new BuiltInStandardAttributes(), [
            new BuiltInDomainDefinedAttribute("Dept", "one"),
            new BuiltInDomainDefinedAttribute("dept", "two"),
        ]);
        const unknownCountry = new ORAddress(new BuiltInStandardAttributes({ x121_dcc_code: "999" }));
        expect(orAddressToInfo(conflicting)).toBeNull();
        expect(orAddressesMatch(conflicting, unknownCountry)).toBeUndefined();
        expect(orAddressToInfo(unknownCountry)?.countryName).toBe("999");
    });

    it("supports exact, element and substring comparison on normalized info", () => {
        const asserted = {
            countryName: "US",
            organizationName: new Set(["EXAMPLE"]),
            organizationalUnitNames: [["SALES", "WEST"]],
        };
        const stored = {
            countryName: "US",
            organizationName: new Set(["EXAMPLE CORP"]),
            organizationalUnitNames: [["SALES TEAM", "CENTRAL", "WEST COAST"]],
        };
        expect(compareORAddressInfo(asserted, stored, "exact")).toBe(false);
        expect(compareORAddressInfo(asserted, stored, "elements")).toBe(false);
        expect(compareORAddressInfo(asserted, stored, "substrings")).toBe(true);
        expect(compareORAddressInfo(stored, asserted, "substrings")).toBe(false);
        expect(compareORAddressInfo(
            { organizationalUnitNames: [["SALES", "WEST"]] },
            { countryName: "US", organizationalUnitNames: [["SALES", "CENTRAL", "WEST"]] },
            "elements",
        )).toBe(true);
        expect(compareORAddressInfo(
            { organizationalUnitNames: [["WEST", "SALES"]] },
            { organizationalUnitNames: [["SALES", "CENTRAL", "WEST"]] },
            "elements",
        )).toBe(false);
    });
});
