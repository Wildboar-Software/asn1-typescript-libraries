import { describe, expect, it } from "vitest";
import * as $ from "@wildboar/asn1/functional";
import { stringToTeletex } from "@wildboar/teletex";
import { splitPostalAddressLines } from "./postalAddress.mjs";
import { orAddressFromString } from "./parse.mjs";
import {
    BuiltInStandardAttributes,
    ExtensionAttribute,
    ORAddress,
    UnformattedPostalAddress,
    UniversalOrBMPString,
    unformatted_postal_address,
    universal_unformatted_postal_address,
} from "./modules/PkiPmiExternalDataTypes/index.mjs";

function addressWithTeletex(text: string, printable?: string[]): ORAddress {
    const ext = unformatted_postal_address;
    return new ORAddress(
        new BuiltInStandardAttributes({ iso_3166_alpha2_code: "US" }),
        undefined,
        [new ExtensionAttribute(ext["&id"], ext.encoderFor["&Type"]!(
            new UnformattedPostalAddress(printable, stringToTeletex(text)), $.DER,
        ))],
    );
}

function addressWithUniversal(text: string): ORAddress {
    const ext = universal_unformatted_postal_address;
    return new ORAddress(
        new BuiltInStandardAttributes({ iso_3166_alpha2_code: "US" }),
        undefined,
        [new ExtensionAttribute(ext["&id"], ext.encoderFor["&Type"]!(
            new UniversalOrBMPString({ four_octets: text }), $.DER,
        ))],
    );
}

describe("unformatted postal line separators", () => {
    it.each([
        ["CRLF", "\r\n", "{013010}"],
        ["LFCR", "\n\r", "{010013}"],
        ["bare LF", "\n", "{010}"],
        ["bare CR", "\r", "{013}"],
    ])("splits %s consistently in Teletex and universal forms", (_name, separator, encoded) => {
        const text = `A${separator}B`;
        const teletex = addressWithTeletex(text);
        const universal = addressWithUniversal(text);
        expect(new UnformattedPostalAddress(undefined, stringToTeletex(text)).toLines()).toEqual(["A", "B"]);
        for (const address of [teletex, universal]) {
            expect(address.toAttributes().unformatted_postal_addresses).toEqual([["A", "B"]]);
            expect(address.toString()).toBe("C=US;PD-A1=A;PD-A2=B");
        }
        expect(universal.toRFC2156String()).toBe("/C=US/PD-ADDRESS=A|B/");
        expect(teletex.toRFC2156String()).toBe(`/C=US/PD-ADDRESS=*A${encoded}B/`);
    });

    it("treats paired separators atomically and preserves empty lines", () => {
        expect(splitPostalAddressLines("\n\rA\r\n\n\rB\r")).toEqual(["", "A", "", "B", ""]);
        expect(splitPostalAddressLines("A\r\n\rB\n")).toEqual(["A", "", "B", ""]);
    });

    it.each([
        ["CRLF", "{013010}"],
        ["LFCR", "{010013}"],
        ["bare LF", "{010}"],
        ["bare CR", "{013}"],
    ])("parses MIXER Teletex with %s separators", (_name, separator) => {
        const address = orAddressFromString(`/PD-ADDRESS=*A${separator}B/`, { rfc: 2156 });
        expect(address.toAttributes().unformatted_postal_addresses).toEqual([["A", "B"]]);
        expect(address.toString()).toBe("PD-A1=A;PD-A2=B");
    });

    it.each(["\r\n", "\n\r", "\r", "\n"])(
        "rejects embedded line breaks in numbered postal values: %j",
        (separator) => {
            const value = `A${separator}B`;
            expect(() => orAddressFromString(`PD-A1=${value};C=US`)).toThrow(SyntaxError);
            expect(() => orAddressFromString(`/PD-A1=${value}/C=US/`, { rfc: 2156 }))
                .toThrow(SyntaxError);
            expect(UnformattedPostalAddress.fromString(`PD-A1=${value}`)).toBeNull();
        },
    );

    it("accepts six lines and rejects seven, including empty lines", () => {
        const six = Array(6).fill("A").join("\n\r");
        const seven = Array(7).fill("A").join("\n\r");
        expect(splitPostalAddressLines(six)).toHaveLength(6);
        expect(splitPostalAddressLines("A" + "\r\n".repeat(5))).toHaveLength(6);
        expect(() => splitPostalAddressLines(seven)).toThrow(RangeError);
        expect(() => splitPostalAddressLines("A" + "\n\r".repeat(6))).toThrow(RangeError);
    });

    it.each([addressWithTeletex, addressWithUniversal])(
        "rejects oversized postal forms in attribute and display operations",
        (makeAddress) => {
            const address = makeAddress(Array(7).fill("A").join("\n\r"));
            expect(() => address.toAttributes()).toThrow(RangeError);
            expect(() => address.toString()).toThrow(RangeError);
            expect(() => address.toRFC2156String()).toThrow(RangeError);
        },
    );

    it("rejects oversized printable and Teletex line collections without validating constructors", () => {
        const tooMany = new UnformattedPostalAddress(Array(7).fill("A"));
        expect(tooMany.printable_address).toHaveLength(7);
        expect(() => tooMany.toLines()).toThrow(RangeError);

        const address = addressWithTeletex(Array(7).fill("B").join("\n\r"), ["A"]);
        expect(() => address.toRFC2156String()).toThrow(RangeError);
    });

    it.each(["{013010}", "{010013}", "{010}", "{013}"])(
        "rejects a seventh MIXER Teletex line with separator %s",
        (separator) => {
            const input = `/PD-ADDRESS=*${Array(7).fill("A").join(separator)}/`;
            expect(() => orAddressFromString(input, { rfc: 2156 })).toThrow(RangeError);
        },
    );
});
