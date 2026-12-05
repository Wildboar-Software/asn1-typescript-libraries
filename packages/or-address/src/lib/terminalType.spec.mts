import { describe, expect, it } from "vitest";
import { BERElement } from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import { orAddressFromString, parseAddressComponents } from "./parse.mjs";
import {
    BuiltInStandardAttributes,
    ExtensionAttribute,
    ORAddress,
    terminal_type,
    _decode_ORAddress,
    _encode_ORAddress,
} from "./modules/PkiPmiExternalDataTypes/index.mjs";

const rfc2156 = { rfc: 2156 as const };

describe("RFC 2156 terminal types", () => {
    it.each([
        ["tlx", 3],
        ["ttx", 4],
        ["g3fax", 5],
        ["g4fax", 6],
        ["ia5", 7],
        ["vtx", 8],
    ])("round-trips %s(%i) and retains RFC 1685 display", (label, number) => {
        const input = `/NET-NUM=123/T-TY=${label}(${number})/`;
        const address = orAddressFromString(input, rfc2156);
        expect(address.toAttributes().terminal_types).toEqual([number]);
        expect(address.toRFC2156String()).toBe(input);
        expect(address.toString()).toContain(`T-TY=${label}`);

        const element = new BERElement();
        element.fromBytes(_encode_ORAddress(address, $.BER).toBytes());
        expect(_decode_ORAddress(element).toRFC2156String()).toBe(input);
    });

    it.each([0, 1, 2, 9, 42, 256])("preserves an unlabelled value of %i", (number) => {
        const input = `/T-TY=(${number})/`;
        const address = orAddressFromString(input, rfc2156);
        expect(address.toAttributes().terminal_types).toEqual([number]);
        expect(address.toRFC2156String()).toBe(input);
        expect(orAddressFromString(address.toRFC2156String(), rfc2156).toAttributes().terminal_types)
            .toEqual([number]);
    });

    it.each([
        ["G3FAX(0005)", 5, "g3fax(5)"],
        ["tlx(6)", 6, "g4fax(6)"],
        ["custom-123( 0 4 2 )", 42, "(42)"],
        ["( 0 0 )", 0, "(0)"],
    ])("uses the integer, not the label, in %s", (input, number, expected) => {
        const address = orAddressFromString(`/T-TY=${input}/`, rfc2156);
        expect(address.toAttributes().terminal_types).toEqual([number]);
        expect(address.toRFC2156String()).toBe(`/T-TY=${expected}/`);
        expect(parseAddressComponents([["T-TY", input]], rfc2156)?.toAttributes().terminal_types)
            .toEqual([number]);
    });

    it.each([
        "g3fax", "5", "()", "(  )", "(-1)", "(257)", "(5.0)", "g3fax (5)",
        "g3_fax(5)", "(5)extra", "(5)\n", `(${"9".repeat(200)})`,
    ])("rejects malformed or out-of-range labelled integers: %s", (input) => {
        expect(parseAddressComponents([["T-TY", input]], rfc2156)).toBeNull();
        expect(() => orAddressFromString(`/T-TY=${input}/`, rfc2156)).toThrow(SyntaxError);
    });

    it.each([-1, 257])("rejects an out-of-range ASN.1 terminal type: %i", (number) => {
        const address = new ORAddress(new BuiltInStandardAttributes(), undefined, [
            new ExtensionAttribute(terminal_type["&id"], terminal_type.encoderFor["&Type"]!(number, $.DER)),
        ]);
        expect(() => address.toRFC2156String()).toThrow(RangeError);
    });
});

describe("RFC 1685 terminal types", () => {
    it.each([
        ["tlx", 3],
        ["ttx", 4],
        ["g3fax", 5],
        ["g4fax", 6],
        ["ia5", 7],
        ["vtx", 8],
    ])("continues to accept the %s abbreviation", (label, number) => {
        const address = orAddressFromString(`T-TY=${label}`);
        expect(address.toAttributes().terminal_types).toEqual([number]);
        expect(address.toString()).toBe(`T-TY=${label}`);
        expect(address.toRFC2156String()).toContain(`/T-TY=${label}(${number})/`);
    });

    it("does not interpret RFC 2156 labelled integers as RFC 1685 abbreviations", () => {
        expect(() => orAddressFromString("T-TY=g3fax(5)")).toThrow(SyntaxError);
    });
});
