import { DER } from "@wildboar/asn1/functional";
import {
    ExtendedNetworkAddress_e163_4_address,
    _decode_ExtendedNetworkAddress_e163_4_address,
    _encode_ExtendedNetworkAddress_e163_4_address,
} from "./ExtendedNetworkAddress-e163-4-address.ta.mjs";
import {
    PDSParameter,
    _decode_PDSParameter,
    _encode_PDSParameter,
} from "./PDSParameter.ta.mjs";
import {
    PersonalName,
    _decode_PersonalName,
    _encode_PersonalName,
} from "./PersonalName.ta.mjs";
import {
    TeletexDomainDefinedAttribute,
    _decode_TeletexDomainDefinedAttribute,
    _encode_TeletexDomainDefinedAttribute,
} from "./TeletexDomainDefinedAttribute.ta.mjs";
import {
    TeletexPersonalName,
    _decode_TeletexPersonalName,
    _encode_TeletexPersonalName,
} from "./TeletexPersonalName.ta.mjs";
import {
    UnformattedPostalAddress,
    _decode_UnformattedPostalAddress,
    _encode_UnformattedPostalAddress,
} from "./UnformattedPostalAddress.ta.mjs";
import {
    UniversalDomainDefinedAttribute,
    _decode_UniversalDomainDefinedAttribute,
    _encode_UniversalDomainDefinedAttribute,
} from "./UniversalDomainDefinedAttribute.ta.mjs";
import {
    UniversalOrBMPString,
    _decode_UniversalOrBMPString,
    _encode_UniversalOrBMPString,
} from "./UniversalOrBMPString.ta.mjs";
import {
    UniversalPersonalName,
    _decode_UniversalPersonalName,
    _encode_UniversalPersonalName,
} from "./UniversalPersonalName.ta.mjs";

function expectDense(elements: unknown[]): void {
    expect(elements.length).toBeGreaterThan(0);
    for (const element of elements) {
        expect(element).toBeDefined();
    }
}

function bmp(value: string): UniversalOrBMPString {
    return new UniversalOrBMPString({ two_octets: value });
}

function teletex(value: string): Uint8Array {
    return Buffer.from(value, "latin1");
}

function teletexText(value: Uint8Array): string {
    return Buffer.from(value).toString("latin1");
}

describe("OR-address encoder component lists", () => {
    it("omits absent PersonalName fields and keeps present ones", () => {
        const surnameOnly = _encode_PersonalName(new PersonalName("Rose"), DER);
        expect(surnameOnly.set).toHaveLength(1);
        expectDense(surnameOnly.set);
        expect(_decode_PersonalName(surnameOnly).given_name).toBeUndefined();

        const full = _encode_PersonalName(
            new PersonalName("Rose", "Marshall", "MT", "Jr"),
            DER,
        );
        expect(full.set).toHaveLength(4);
        expectDense(full.set);
        const decoded = _decode_PersonalName(full);
        expect(decoded.surname).toBe("Rose");
        expect(decoded.given_name).toBe("Marshall");
        expect(decoded.initials).toBe("MT");
        expect(decoded.generation_qualifier).toBe("Jr");
    });

    it("omits absent TeletexPersonalName and UniversalPersonalName fields", () => {
        const teletexName = _encode_TeletexPersonalName(new TeletexPersonalName(teletex("Rose")), DER);
        expect(teletexName.set).toHaveLength(1);
        expect(_decode_TeletexPersonalName(teletexName).initials).toBeUndefined();

        const teletexFull = _encode_TeletexPersonalName(
            new TeletexPersonalName(teletex("Rose"), teletex("Marshall"), teletex("MT"), teletex("Jr")),
            DER,
        );
        expect(teletexFull.set).toHaveLength(4);
        expectDense(teletexFull.set);
        expect(teletexText(_decode_TeletexPersonalName(teletexFull).generation_qualifier!)).toBe("Jr");

        const universal = _encode_UniversalPersonalName(
            new UniversalPersonalName(bmp("Rose")),
            DER,
        );
        expect(universal.set).toHaveLength(1);
        expect(_decode_UniversalPersonalName(universal).given_name).toBeUndefined();

        const universalFull = _encode_UniversalPersonalName(
            new UniversalPersonalName(bmp("Rose"), bmp("Marshall"), bmp("MT"), bmp("Jr")),
            DER,
        );
        expect(universalFull.set).toHaveLength(4);
        expectDense(universalFull.set);
        expect(_decode_UniversalPersonalName(universalFull).initials?.character_encoding).toEqual({
            two_octets: "MT",
        });
    });

    it("encodes PDSParameter and UnformattedPostalAddress with either field absent", () => {
        const printable = _encode_PDSParameter(new PDSParameter("Main"), DER);
        expect(printable.set).toHaveLength(1);
        expect(_decode_PDSParameter(printable).teletex_string).toBeUndefined();

        const both = _encode_PDSParameter(new PDSParameter("Main", teletex("Main")), DER);
        expect(both.set).toHaveLength(2);
        expectDense(both.set);
        const decodedBoth = _decode_PDSParameter(both);
        expect(decodedBoth.printable_string).toBe("Main");
        expect(teletexText(decodedBoth.teletex_string!)).toBe("Main");

        const empty = _encode_PDSParameter(new PDSParameter(), DER);
        expect(empty.set).toHaveLength(0);

        const address = _encode_UnformattedPostalAddress(
            new UnformattedPostalAddress(["12 Main"]),
            DER,
        );
        expect(address.set).toHaveLength(1);
        expect(_decode_UnformattedPostalAddress(address).teletex_string).toBeUndefined();

        const addressBoth = _encode_UnformattedPostalAddress(
            new UnformattedPostalAddress(["12 Main"], teletex("12 Main")),
            DER,
        );
        expect(addressBoth.set).toHaveLength(2);
        expectDense(addressBoth.set);
        expect(_decode_UnformattedPostalAddress(addressBoth).printable_address).toEqual(["12 Main"]);
    });

    it("omits an absent language code and an absent sub-address", () => {
        const withoutLanguage = _encode_UniversalOrBMPString(bmp("Rose"), DER);
        expect(withoutLanguage.set).toHaveLength(1);
        expect(_decode_UniversalOrBMPString(withoutLanguage).iso_639_language_code).toBeUndefined();

        const withLanguage = _encode_UniversalOrBMPString(
            new UniversalOrBMPString({ two_octets: "Rose" }, "en"),
            DER,
        );
        expect(withLanguage.set).toHaveLength(2);
        expectDense(withLanguage.set);
        expect(_decode_UniversalOrBMPString(withLanguage).iso_639_language_code).toBe("en");

        const numberOnly = _encode_ExtendedNetworkAddress_e163_4_address(
            new ExtendedNetworkAddress_e163_4_address("15551212"),
            DER,
        );
        expect(numberOnly.sequence).toHaveLength(1);
        expect(numberOnly.sequence[0].tagNumber).toBe(0);
        expect(_decode_ExtendedNetworkAddress_e163_4_address(numberOnly).sub_address).toBeUndefined();

        const withSub = _encode_ExtendedNetworkAddress_e163_4_address(
            new ExtendedNetworkAddress_e163_4_address("15551212", "99"),
            DER,
        );
        expect(withSub.sequence.map((component) => component.tagNumber)).toEqual([0, 1]);
        expect(_decode_ExtendedNetworkAddress_e163_4_address(withSub).sub_address).toBe("99");
    });

    it("keeps both required components of the domain-defined attributes", () => {
        const teletexAttribute = _encode_TeletexDomainDefinedAttribute(
            new TeletexDomainDefinedAttribute(teletex("Dept"), teletex("Sales")),
            DER,
        );
        expect(teletexAttribute.sequence).toHaveLength(2);
        expectDense(teletexAttribute.sequence);
        const decodedTeletex = _decode_TeletexDomainDefinedAttribute(teletexAttribute);
        expect(teletexText(decodedTeletex.type_)).toBe("Dept");
        expect(teletexText(decodedTeletex.value)).toBe("Sales");

        const universal = _encode_UniversalDomainDefinedAttribute(
            new UniversalDomainDefinedAttribute(bmp("Dept"), bmp("Sales")),
            DER,
        );
        expect(universal.sequence).toHaveLength(2);
        expectDense(universal.sequence);
        const decodedUniversal = _decode_UniversalDomainDefinedAttribute(universal);
        expect(decodedUniversal.type_.character_encoding).toEqual({ two_octets: "Dept" });
        expect(decodedUniversal.value.character_encoding).toEqual({ two_octets: "Sales" });
    });
});
