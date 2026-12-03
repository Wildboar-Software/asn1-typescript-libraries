import { describe, expect, it } from "vitest";
import { BERElement } from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import { parseAddressComponents } from "./parse.mjs";
import {
    BuiltInStandardAttributes,
    ORAddress,
    _decode_BuiltInStandardAttributes,
    _encode_BuiltInStandardAttributes,
} from "./modules/PkiPmiExternalDataTypes/index.mjs";

describe("administration domain names", () => {
    it.each([
        "S=Smith;P=Example;C=US",
        "S=Smith;C=US",
        "P=Example",
        "/S=Smith/P=Example/C=US/",
    ])("uses a single-space ADMD when RFC 1685 omits it: %s", (input) => {
        expect(ORAddress.fromString(input).getADMDString()).toBe(" ");
        expect(BuiltInStandardAttributes.fromString(input).getADMDString()).toBe(" ");
    });

    it.each([
        "S=Smith;P=Example;A=;C=US",
        "S=Smith;P=Example;a= ;C=US",
        "/S=Smith/P=Example/ADMD=/C=US/",
        "A=",
    ])("maps an empty RFC 1685 ADMD to a single space: %s", (input) => {
        expect(ORAddress.fromString(input).getADMDString()).toBe(" ");
    });

    it("does not print the single-space ADMD in RFC 1685", () => {
        const address = ORAddress.fromString("S=Smith;P=Example;A= ;C=US");
        expect(address.toString()).toBe("S=Smith;P=Example;C=US");
        expect(address.built_in_standard_attributes.toString()).toBe("S=Smith;P=Example;C=US");
    });

    it("applies the same default to abstract components", () => {
        expect(parseAddressComponents([["P", "Example"]])?.getADMDString()).toBe(" ");
        expect(parseAddressComponents([["A", ""]])?.getADMDString()).toBe(" ");
        expect(parseAddressComponents([["C", "US"]], { rfc: 2156 })?.getADMDString()).toBe(" ");
    });

    it("keeps RFC 2156 explicit empty ADMDs distinct from omitted ones", () => {
        const rfc = { rfc: 2156 as const };
        expect(ORAddress.fromString("/C=US/", rfc).getADMDString()).toBe(" ");
        expect(ORAddress.fromString("/ADMD=/C=US/", rfc).getADMDString()).toBe("");
        expect(ORAddress.fromString("/A=/", rfc).getADMDString()).toBe("");
        expect(ORAddress.fromString("/S=Smith/", rfc).getADMDString()).toBeUndefined();
        expect(ORAddress.fromString("/PRMD=Example/", rfc).getADMDString()).toBeUndefined();
    });

    it.each([
        ["A=0", { numeric: "0" }],
        ["A=12 3", { numeric: "12 3" }],
        ["A=ATT", { printable: "ATT" }],
    ])("preserves an explicit ADMD value: %s", (input, expected) => {
        expect(ORAddress.fromString(input).built_in_standard_attributes.administration_domain_name)
            .toEqual(expected);
    });

    it.each([
        ["A= ", 1685, " "],
        ["A=  ", 1685, "  "],
        ["A= \n", 1685, " "],
        ["A=  \r\n  ", 1685, "  "],
        ["S=Smith;A= ", 1685, " "],
        ["S=Smith;  a= ", 1685, " "],
        ["/S=Smith/ADMD= ", 2156, " "],
        ["/S=Smith/  AdMd=  \n", 2156, "  "],
        ["/S=Smith/ADMD= /", 2156, " "],
        ["/ADMD=  ", 2156, "  "],
        ["/ADMD= \n", 2156, " "],
        ["/ADMD= \u00a0", 2156, " "],
    ] as const)("preserves trailing ADMD spaces in %s", (input, rfc, expected) => {
        expect(ORAddress.fromString(input, { rfc }).getADMDString()).toBe(expected);
    });

    it("continues rejecting empty values for other attributes", () => {
        expect(() => ORAddress.fromString("O=;C=US")).toThrow();
        expect(() => ORAddress.fromString("/O=/C=US/", { rfc: 2156 })).toThrow();
        expect(() => ORAddress.fromString("A=;ADMD=ATT")).toThrow();
    });

    it.each([
        { numeric: "" },
        { printable: "" },
    ])("encodes and decodes an empty ADMD choice: %o", (admd) => {
        const attributes = new BuiltInStandardAttributes(undefined, admd);
        const element = new BERElement();
        element.fromBytes(_encode_BuiltInStandardAttributes(attributes, $.BER).toBytes());
        expect(_decode_BuiltInStandardAttributes(element).administration_domain_name).toEqual(admd);
        expect(attributes.toJSON()["administration-domain-name"]).toBe("");
        expect(BuiltInStandardAttributes.fromJSON(attributes.toJSON()).getADMDString()).toBe("");
    });

    it("preserves an empty printable ADMD from JSON", () => {
        const attributes = BuiltInStandardAttributes.fromJSON({ "administration-domain-name": "" });
        expect(attributes.administration_domain_name).toEqual({ printable: "" });
        expect(attributes.toJSON()["administration-domain-name"]).toBe("");
        expect(BuiltInStandardAttributes.fromJSON({}).administration_domain_name).toBeUndefined();
    });

    it("omits either single-space ADMD choice from RFC 1685 display", () => {
        for (const admd of [{ numeric: " " }, { printable: " " }]) {
            const attributes = new BuiltInStandardAttributes({ iso_3166_alpha2_code: "US" }, admd);
            expect(attributes.toString()).toBe("C=US");
            expect(new ORAddress(attributes).toString()).toBe("C=US");
        }
    });

    it("still rejects invalid numeric ADMD strings", () => {
        expect(() => new BuiltInStandardAttributes(undefined, { numeric: "12A" })).toThrow();
        expect(() => new BuiltInStandardAttributes(undefined, { numeric: "12\n" })).toThrow();
    });
});
