import { describe, expect, it, vi } from "vitest";
import {
    BuiltInStandardAttributes,
    ORAddress,
    PersonalName,
    TeletexPersonalName,
    UniversalOrBMPString,
    UniversalPersonalName,
} from "./modules/PkiPmiExternalDataTypes/index.mjs";

const universal = (value: string, language?: string) =>
    new UniversalOrBMPString({ four_octets: value }, language);
const ascii = (value: string) => new TextEncoder().encode(value);

describe("X.402 personal-name equivalence", () => {
    it("ignores case and insignificant spaces in every printable component", () => {
        const a = new PersonalName("  Van  Rose ", " JOHN ", " J ", "jr");
        const b = new PersonalName("van rose", "john", "j", "JR");
        expect(a.isEqualTo(b)).toBe(true);
        expect(b.isEqualTo(a)).toBe(true);
        expect(a.isEqualTo(new PersonalName("vanrose", "john", "j", "JR"))).toBe(false);
    });

    it("compares universal names after case and canonical normalization", () => {
        const a = new UniversalPersonalName(
            universal("  Rosé  Smith ", "fr"),
            universal("ÉMILE", "fr"),
            universal("Å", "fr"),
            universal("Jr", "fr"),
        );
        const b = new UniversalPersonalName(
            new UniversalOrBMPString({ two_octets: "rose\u0301 smith" }, "en"),
            universal("e\u0301mile", "en"),
            universal("a\u030a", "en"),
            universal("jr", "en"),
        );
        expect(a.isEqualTo(b)).toBe(true);
        expect(a.isEqualTo(new UniversalPersonalName(universal("Rose Smith")))).toBe(false);
        expect(new UniversalPersonalName(universal("Straße"))
            .isEqualTo(new UniversalPersonalName(universal("STRASSE")))).toBe(true);
        expect(new UniversalPersonalName(universal("ẞ"))
            .isEqualTo(new UniversalPersonalName(universal("ß")))).toBe(true);
        expect(new UniversalPersonalName(universal("a\u0301\u0323"))
            .isEqualTo(new UniversalPersonalName(universal("a\u0323\u0301")))).toBe(true);
    });

    it("retains significant non-space characters", () => {
        expect(new UniversalPersonalName(universal("A\u00a0B"))
            .isEqualTo(new UniversalPersonalName(universal("A B")))).toBe(false);
        expect(new UniversalPersonalName(universal("Rosé"))
            .isEqualTo(new UniversalPersonalName(universal("Rose")))).toBe(false);
    });

    it.each(["\u00a0", "\u2003", "\u202f", "\ufeff", "\t", "\n"])(
        "does not ignore non-space Unicode character %j at the ends of a name",
        (character) => {
            const plain = new UniversalPersonalName(universal("Rose"));
            for (const text of [`${character}Rose`, `Rose${character}`, ` ${character}Rose `]) {
                const decorated = new UniversalPersonalName(universal(text));
                expect(decorated.isEqualTo(plain)).toBe(false);
                expect(plain.isEqualTo(decorated)).toBe(false);
            }
        },
    );

    it("keeps spaces adjacent to non-space characters at the ends", () => {
        const withSpaces = new UniversalPersonalName(universal(" \n Rose \n "));
        const withoutSpaces = new UniversalPersonalName(universal("\nRose\n"));
        expect(withSpaces.isEqualTo(withoutSpaces)).toBe(false);
        expect(withSpaces.isEqualTo(new UniversalPersonalName(universal("\n Rose \n")))).toBe(true);
    });

    it("distinguishes absent fields from present empty fields", () => {
        expect(new PersonalName("Rose").isEqualTo(new PersonalName("Rose", ""))).toBe(false);
        expect(new TeletexPersonalName(ascii("Rose"))
            .isEqualTo(new TeletexPersonalName(ascii("Rose"), new Uint8Array()))).toBe(false);
        expect(new UniversalPersonalName(universal("Rose"))
            .isEqualTo(new UniversalPersonalName(universal("Rose"), universal("")))).toBe(false);
    });

    it("ignores Teletex controls and non-spacing underline, but not accents", () => {
        const decorated = new TeletexPersonalName(Uint8Array.of(
            0x20, 0x52, 0xcc, 0x6f, 0x09, 0x73, 0x80, 0x65, 0x20, 0x20,
        ));
        expect(decorated.isEqualTo(new TeletexPersonalName(ascii("rose")))).toBe(true);
        expect(new TeletexPersonalName(Uint8Array.of(0xc2, 0x65))
            .isEqualTo(new TeletexPersonalName(ascii("e")))).toBe(false);
    });

    it("compares alternative Teletex encodings of the same character", () => {
        expect(new TeletexPersonalName(Uint8Array.of(0x24, 0x23))
            .isEqualTo(new TeletexPersonalName(Uint8Array.of(0xa4, 0xa6)))).toBe(true);
        expect(new TeletexPersonalName(Uint8Array.of(0xc8, 0x61))
            .isEqualTo(new TeletexPersonalName(Uint8Array.of(0xc9, 0x41)))).toBe(true);
    });

    it("applies Teletex equivalence to every present name component", () => {
        const a = new TeletexPersonalName(ascii(" Rose "), ascii("John"), ascii(" J"), ascii("Jr"));
        const b = new TeletexPersonalName(ascii("ROSE"), ascii("john"), ascii("j "), ascii("jr"));
        expect(a.isEqualTo(b)).toBe(true);
        expect(a.isEqualTo(new TeletexPersonalName(ascii("ROSE"), ascii("jane"), ascii("j"), ascii("jr"))))
            .toBe(false);
    });

    it.each([0x0e, 0x0f, 0x19, 0x1b, 0x1d, 0x8e, 0x8f])(
        "rejects unsupported Teletex code-extension control %i",
        (control) => {
            const name = new TeletexPersonalName(Uint8Array.of(control, 0x41));
            expect(() => name.isEqualTo(new TeletexPersonalName(ascii("A"))))
                .toThrow(/character-set switching/);
        },
    );

    it.each([0x90, 0x98, 0x9b, 0x9d, 0x9e, 0x9f])(
        "does not mistake parameters of Teletex control sequence %i for text",
        (control) => {
            const name = new TeletexPersonalName(Uint8Array.of(control, 0x41));
            expect(() => name.isEqualTo(new TeletexPersonalName(ascii("A"))))
                .toThrow(/control sequences/);
        },
    );
});

describe("X.402 domain equivalence", () => {
    it("compares ADMDs case-insensitively with insignificant spaces removed", () => {
        const a = new BuiltInStandardAttributes(undefined, { printable: "  AtT  Mail " });
        const b = new BuiltInStandardAttributes(undefined, { printable: "att mail" });
        expect(a.isEqualADMD(b)).toBe(true);
        expect(new ORAddress(a).isEqualADMD(new ORAddress(b))).toBe(true);
        expect(a.isEqualADMD(new BuiltInStandardAttributes(undefined, { printable: "attmail" }))).toBe(false);
    });

    it("equates numeric and printable ADMDs and retains any-ADMD behavior", () => {
        const numeric = new BuiltInStandardAttributes(undefined, { numeric: " 12  34 " });
        const printable = new BuiltInStandardAttributes(undefined, { printable: "12 34" });
        const any = new BuiltInStandardAttributes(undefined, { numeric: " " });
        expect(numeric.isEqualADMD(printable)).toBe(true);
        expect(any.isEqualADMD(printable)).toBe(true);
        expect(new ORAddress(any).isEqualADMD(new ORAddress(printable))).toBe(true);
        expect(new BuiltInStandardAttributes().isEqualADMD(printable)).toBe(false);
    });

    it.each([{ printable: " " }, { numeric: " " }] as const)(
        "matches an absent ADMD against any-ADMD %o in either direction",
        (value) => {
            const absent = new BuiltInStandardAttributes();
            const any = new BuiltInStandardAttributes(undefined, value);
            expect(absent.isEqualADMD(any)).toBe(true);
            expect(any.isEqualADMD(absent)).toBe(true);
            expect(absent.isEqualADMD(new BuiltInStandardAttributes())).toBe(true);
            expect(new ORAddress(absent).isEqualADMD(new ORAddress(any))).toBe(true);
            expect(new ORAddress(any).isEqualADMD(new ORAddress(absent))).toBe(true);
        },
    );

    it("compares PRMDs using case, space and numeric/printable equivalence", () => {
        const address = (prmd: { printable: string } | { numeric: string } | undefined) =>
            new ORAddress(new BuiltInStandardAttributes(undefined, undefined, undefined, undefined, prmd));
        expect(address({ printable: "  Wild  Boar " }).isEqualPRMD(address({ printable: "wild boar" })))
            .toBe(true);
        expect(address({ numeric: " 12  34 " }).isEqualPRMD(address({ printable: "12 34" })))
            .toBe(true);
        expect(address({ printable: "Wild Boar" }).isEqualPRMD(address({ printable: "WildBoar" })))
            .toBe(false);
        expect(address(undefined).isEqualPRMD(address({ printable: "" }))).toBe(false);
        expect(address(undefined).isEqualPRMD(address(undefined))).toBe(true);
    });
});
