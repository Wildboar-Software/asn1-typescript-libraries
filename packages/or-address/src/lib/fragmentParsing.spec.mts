import { describe, expect, it } from "vitest";
import {
    BuiltInDomainDefinedAttribute,
    PersonalName,
    TeletexDomainDefinedAttribute,
    TeletexPersonalName,
    UniversalDomainDefinedAttribute,
    UniversalPersonalName,
} from "./modules/PkiPmiExternalDataTypes/index.mjs";
import { countryNameFromString, orAddressFromString } from "./parse.mjs";

const nameParsers = [
    ["Printable", (s: string) => PersonalName.fromString(s)],
    ["Teletex", (s: string) => TeletexPersonalName.fromString(s)],
    ["Universal", (s: string) => UniversalPersonalName.fromString(s)],
] as const;

const ddaParsers = [
    ["Printable", (s: string) => BuiltInDomainDefinedAttribute.fromString(s)],
    ["Teletex", (s: string) => TeletexDomainDefinedAttribute.fromString(s)],
    ["Universal", (s: string) => UniversalDomainDefinedAttribute.fromString(s)],
] as const;

it("accepts the country label without regard to case", () => {
    expect(countryNameFromString("c=us")).toEqual({ iso_3166_alpha2_code: "US" });
});

describe("RFC 1685 personal-name fragments", () => {
    it.each(nameParsers)("%s accepts case-insensitive labels and escaped slashes", (_kind, parse) => {
        const input = " /s=Van//Dijk/g=Ann//Marie/i=AM/gq=Jr/";
        const expected = {
            surname: "Van/Dijk",
            "given-name": "Ann/Marie",
            initials: "AM",
            "generation-qualifier": "Jr",
        };
        const name = parse(input);
        expect(name?.toJSON()).toEqual(expected);
        expect(parse(name!.toString())?.toJSON()).toEqual(expected);
    });

    it.each(nameParsers)("%s rejects invalid or duplicate fields", (_kind, parse) => {
        for (const input of [
            "", "G=John", "S=", "S=Smith;G=", "S=Smith;I=", "S=Smith;Q=",
            "S=Smith;G=John;g=Jane", "S=Smith;Q=Jr;gq=Sr",
            "S=Smith;O=Org", "S=Smith;broken",
        ]) {
            expect(parse(input)).toBeNull();
        }
    });

    it("unescapes semicolons in Teletex and universal names, but not printable names", () => {
        const input = "g=Anne;;Marie;s=Smith;;Jones";
        const expected = {
            surname: "Smith;Jones",
            "given-name": "Anne;Marie",
            // initials: undefined,
            // "generation-qualifier": undefined,
        };
        expect(PersonalName.fromString(input)).toBeNull();
        for (const parse of [TeletexPersonalName.fromString, UniversalPersonalName.fromString]) {
            const name = parse(input);
            expect(name?.toJSON()).toEqual(expected);
            expect(parse(name!.toString())?.toJSON()).toEqual(expected);
        }
    });

    it("preserves supported Teletex and Unicode text", () => {
        expect(TeletexPersonalName.fromString("s=Cafe\u0301")?.toJSON().surname).toBe("Cafe\u0301");
        expect(UniversalPersonalName.fromString("s=Rosé")?.toJSON().surname).toBe("Rosé");
        expect(() => TeletexPersonalName.fromString("s=😀")).toThrow();
    });
});

describe("RFC 1685 DDA fragments", () => {
    it.each(ddaParsers)("%s unescapes types and values like the full parser", (_kind, parse) => {
        for (const input of ["DDA:a==b=c", "dDa:a==b=c", "a==b=c"]) {
            const dda = parse(input);
            expect(dda?.toJSON()).toEqual({ type: "a=b", value: "c" });
            expect(parse(dda!.toString())?.toJSON()).toEqual({ type: "a=b", value: "c" });
        }
        expect(orAddressFromString("DDA:a==b=c").built_in_domain_defined_attributes?.[0].toJSON())
            .toEqual({ type: "a=b", value: "c" });
    });

    it.each(ddaParsers)("%s handles quoted slashes and leading equals values", (_kind, parse) => {
        expect(parse(" /dDa:a==b=c//d/")?.toJSON()).toEqual({ type: "a=b", value: "c/d" });
        expect(parse("x==value")?.toJSON()).toEqual({ type: "x", value: "=value" });
        expect(parse("DDA:x==value")?.toJSON()).toEqual({ type: "x", value: "=value" });
    });

    it.each(ddaParsers)("%s rejects malformed or multiple DDA fragments", (_kind, parse) => {
        for (const input of ["", "=", "=value", "DDA:=value", "DDA:x=", "DDA:x", "DDA:x=v;DDA:y=w"]) {
            expect(parse(input)).toBeNull();
        }
    });

    it("unescapes semicolons in Teletex and universal DDA values", () => {
        expect(BuiltInDomainDefinedAttribute.fromString("DDA:x=a;;b")).toBeNull();
        for (const parse of [TeletexDomainDefinedAttribute.fromString, UniversalDomainDefinedAttribute.fromString]) {
            const dda = parse("DDA:x=a;;b");
            expect(dda?.toJSON()).toEqual({ type: "x", value: "a;b" });
            expect(parse(dda!.toString())?.toJSON()).toEqual({ type: "x", value: "a;b" });
        }
    });

    it("keeps Unicode and Teletex encoder limitations", () => {
        expect(UniversalDomainDefinedAttribute.fromString("DDA:é=😀")?.toJSON())
            .toEqual({ type: "é", value: "😀" });
        expect(TeletexDomainDefinedAttribute.fromString("DDA:x=Cafe\u0301")?.toJSON())
            .toEqual({ type: "x", value: "Cafe\u0301" });
        expect(() => TeletexDomainDefinedAttribute.fromString("DDA:x=😀")).toThrow();
    });
});
