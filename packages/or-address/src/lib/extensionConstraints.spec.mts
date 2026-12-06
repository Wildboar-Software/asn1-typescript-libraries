import { describe, expect, it } from "vitest";
import { BERElement } from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import { orAddressToAttributes } from "./attrs.mjs";
import { parseAddressComponents } from "./parse.mjs";
import {
    ORAddress,
    TeletexDomainDefinedAttribute,
    UniversalDomainDefinedAttribute,
    UniversalPersonalName,
    _decode_ORAddress,
    _encode_ORAddress,
    universal_common_name,
    universal_unformatted_postal_address,
} from "./modules/PkiPmiExternalDataTypes/index.mjs";

describe("parsed extension attribute constraints", () => {
    it.each([
        ["CN", 64],
        ["O", 64],
        ["OU1", 32],
        ["PD-PN", 30],
        ["PD-EA", 30],
        ["PD-ED", 30],
        ["PD-OFN", 30],
        ["PD-OF", 30],
        ["PD-O", 30],
        ["PD-S", 30],
        ["PD-U", 30],
        ["PD-L", 30],
        ["PD-R", 30],
        ["PD-B", 30],
    ])("enforces the %s character limit in printable and universal forms", (label, limit) => {
        for (const character of ["x", "é", "😀"]) {
            expect(() => ORAddress.fromString(`${label}=${character.repeat(limit)}`)).not.toThrow();
            expect(() => ORAddress.fromString(`${label}=${character.repeat(limit + 1)}`)).toThrow();
        }
    });

    it.each(["CN", "O", "OU1", "PD-S", "DDA:x", "S"])(
        "rejects an unpaired surrogate in %s",
        (label) => {
            for (const value of ["\ud800", "\udc00", "a\ud800b"]) {
                expect(() => ORAddress.fromString(`${label}=${value}`)).toThrow();
            }
        },
    );

    it("enforces the PDS name and postal-code limits and character sets", () => {
        expect(() => ORAddress.fromString(`PD-SN=${"x".repeat(16)}`)).not.toThrow();
        expect(() => ORAddress.fromString(`PD-SN=${"x".repeat(17)}`)).toThrow();
        expect(() => ORAddress.fromString("PD-SN=é")).toThrow();
        expect(() => ORAddress.fromString("PD-SN=x\n;C=US")).toThrow();
        expect(() => ORAddress.fromString(`PD-PC=${"1".repeat(16)}`)).not.toThrow();
        expect(() => ORAddress.fromString(`PD-PC=${"1".repeat(17)}`)).toThrow();
        expect(() => ORAddress.fromString("PD-PC=é")).toThrow();
        expect(() => ORAddress.fromString("PD-PC=1\n;C=US")).toThrow();
    });

    it("requires an exact three-digit physical-delivery country code", () => {
        expect(() => ORAddress.fromString("PD-C=310")).not.toThrow();
        expect(() => ORAddress.fromString("PD-C=US")).not.toThrow();
        expect(() => ORAddress.fromString("PD-C=31")).toThrow();
        expect(() => ORAddress.fromString("PD-C=3100")).toThrow();
    });

    it("limits organizational unit sequences in both encodings", () => {
        for (const character of ["x", "é", "😀"]) {
            expect(() => ORAddress.fromString(Array(4).fill(`OU=${character}`).join(";"))).not.toThrow();
            expect(() => ORAddress.fromString(Array(5).fill(`OU=${character}`).join(";"))).toThrow();
        }
    });

    it("limits each encoded DDA sequence while accepting its boundary", () => {
        for (const character of ["x", "é", "😀"]) {
            expect(() => ORAddress.fromString(Array(4).fill(`DDA:x=${character}`).join(";"))).not.toThrow();
            expect(() => ORAddress.fromString(Array(5).fill(`DDA:x=${character}`).join(";"))).toThrow();
        }
        const mixed = [...Array(4).fill("DDA:x=1"), ...Array(4).fill("DDA:y=é")].join(";");
        expect(() => ORAddress.fromString(mixed)).not.toThrow();
    });

    it("bounds printable postal-address lines and their count", () => {
        expect(() => ORAddress.fromString(`PD-A1=${"x".repeat(30)}`)).not.toThrow();
        expect(() => ORAddress.fromString(`PD-A1=${"x".repeat(31)}`)).toThrow();
        expect(() => ORAddress.fromString(`/PD-ADDRESS=${Array(6).fill("x").join("|")}/`, { rfc: 2156 })).not.toThrow();
        expect(() => ORAddress.fromString(`/PD-ADDRESS=${Array(7).fill("x").join("|")}/`, { rfc: 2156 })).toThrow();
        const address = ORAddress.fromString("/PD-ADDRESS=*{065013010}/", { rfc: 2156 });
        const extension = address.extension_attributes!.find(
            (attr) => attr.extension_attribute_type === universal_unformatted_postal_address["&id"],
        )!;
        expect(universal_unformatted_postal_address.decoderFor["&Type"]!(extension.extension_attribute_value).toString())
            .toBe("A\r\n");
    });

    it("bounds universal unformatted postal addresses as a whole", () => {
        expect(() => ORAddress.fromString(`PD-A1=${"é".repeat(180)}`)).not.toThrow();
        expect(() => ORAddress.fromString(`PD-A1=${"é".repeat(181)}`)).toThrow();
        expect(() => ORAddress.fromString(`PD-A1=${"😀".repeat(180)}`)).not.toThrow();
        expect(() => ORAddress.fromString(`PD-A1=${"😀".repeat(181)}`)).toThrow();
        expect(() => ORAddress.fromString(`PD-A1=${"é".repeat(178)};PD-A2=x`)).toThrow();
        const mixer = { rfc: 2156 as const };
        expect(() => ORAddress.fromString(`/PD-ADDRESS=*${"x".repeat(180)}/`, mixer)).not.toThrow();
        expect(() => ORAddress.fromString(`/PD-ADDRESS=*${"x".repeat(181)}/`, mixer)).toThrow();
        expect(() => ORAddress.fromString(`/PD-ADDRESS=*${Array(7).fill("x").join("{013010}")}/`, mixer))
            .toThrow();
    });

    it("rejects invalid E.163/E.164 subaddresses and numeric characters", () => {
        expect(() => ORAddress.fromString("ISDN=123x")).toThrow();
        expect(() => ORAddress.fromString("NET-NUM=123\n;C=US")).toThrow();
        expect(() => ORAddress.fromString("NET-NUM=123;NET-SUB=1\n;C=US")).toThrow();
        expect(() => ORAddress.fromString("ISDN=123x1\n;C=US")).toThrow();
    });

    it("bounds both ISDN number and subaddress before encoding", () => {
        expect(() => ORAddress.fromString(`ISDN=${"1".repeat(15)}x${"2".repeat(40)}`)).not.toThrow();
        expect(() => ORAddress.fromString(`ISDN=${"1".repeat(16)}x1`)).toThrow();
        expect(() => ORAddress.fromString(`ISDN=1x${"2".repeat(41)}`)).toThrow();
        expect(() => ORAddress.fromString("ISDN=x1")).toThrow();
        expect(() => ORAddress.fromString("ISDN=1x")).toThrow();
    });

    it("enforces universal DDA type and value limits in Unicode characters", () => {
        const type = "😀".repeat(8);
        const value = "😀".repeat(128);
        const address = ORAddress.fromString(`DDA:${type}=${value}`);
        const element = new BERElement();
        element.fromBytes(_encode_ORAddress(address, $.BER).toBytes());
        expect(orAddressToAttributes(_decode_ORAddress(element)).domain_defined_attributes)
            .toEqual([{ type, value }]);
        expect(() => ORAddress.fromString(`DDA:${"😀".repeat(9)}=x`)).toThrow();
        expect(() => ORAddress.fromString(`DDA:x=${"😀".repeat(129)}`)).toThrow();
    });

    it("enforces universal personal-name limits in Unicode characters", () => {
        const address = `S=${"😀".repeat(64)};G=${"😀".repeat(40)};I=${"😀".repeat(16)};Q=${"😀".repeat(16)}`;
        expect(() => ORAddress.fromString(address)).not.toThrow();
        expect(() => ORAddress.fromString(`S=${"😀".repeat(65)}`)).toThrow();
    });

    it("enforces universal personal-name fragment limits before encoding", () => {
        expect(() => UniversalPersonalName.fromString(`S=${"😀".repeat(64)}`)).not.toThrow();
        expect(() => UniversalPersonalName.fromString(`S=${"😀".repeat(65)}`)).toThrow();
        expect(() => UniversalPersonalName.fromString(`S=x;G=${"😀".repeat(41)}`)).toThrow();
        expect(() => UniversalPersonalName.fromString(`S=x;I=${"😀".repeat(17)}`)).toThrow();
        expect(() => UniversalPersonalName.fromString(`S=x;Q=${"😀".repeat(17)}`)).toThrow();
        expect(() => UniversalPersonalName.fromString("S=\ud800")).toThrow();
    });

    it.each([
        ["Teletex", TeletexDomainDefinedAttribute.fromString],
        ["Universal", UniversalDomainDefinedAttribute.fromString],
    ])("enforces %s DDA fragment type and value limits", (_kind, parse) => {
        expect(() => parse(`DDA:${"x".repeat(8)}=${"y".repeat(128)}`)).not.toThrow();
        expect(() => parse(`DDA:${"x".repeat(9)}=y`)).toThrow();
        expect(() => parse(`DDA:x=${"y".repeat(129)}`)).toThrow();
        expect(() => parse("DDA:x=\ud800")).toThrow();
    });

    it("counts decoded Teletex accents when validating DDA fragments", () => {
        expect(() => TeletexDomainDefinedAttribute.fromString(`DDA:${"e\u0301".repeat(4)}=x`)).not.toThrow();
        expect(() => TeletexDomainDefinedAttribute.fromString(`DDA:${"e\u0301".repeat(5)}=x`)).toThrow();
    });

    it("rejects unsupported Teletex switching in DDA fragments", () => {
        expect(() => TeletexDomainDefinedAttribute.fromString("DDA:\u001b=x")).toThrow(/switching/);
        expect(() => TeletexDomainDefinedAttribute.fromString("DDA:x=\u001b")).toThrow(/switching/);
    });

    it("encodes supplementary Unicode as one UniversalString character", () => {
        const address = ORAddress.fromString("CN=😀");
        const extension = address.extension_attributes!.find(
            (attr) => attr.extension_attribute_type === universal_common_name["&id"],
        )!;
        expect(Array.from(extension.extension_attribute_value.set[0].value))
            .toEqual([0x00, 0x01, 0xf6, 0x00]);
        const element = new BERElement();
        element.fromBytes(_encode_ORAddress(address, $.BER).toBytes());
        expect(orAddressToAttributes(_decode_ORAddress(element)).common_names).toContain("😀");
    });

    it.each([["CN", 64], ["OU", 32], ["PD-S", 30]])(
        "bounds decoded MIXER Teletex for %s",
        (label, limit) => {
            const options = { rfc: 2156 as const };
            expect(() => ORAddress.fromString(`/${label}=*${"{233}".repeat(limit)}/`, options)).not.toThrow();
            expect(() => ORAddress.fromString(`/${label}=*${"{233}".repeat(limit + 1)}/`, options)).toThrow();
        },
    );

    it("stops consuming DDA components at the sequence limit", () => {
        let consumed = 0;
        function* components(): Generator<readonly [string, string], void, undefined> {
            while (true) {
                consumed++;
                yield ["DDA:x", "é"];
            }
        }
        expect(() => parseAddressComponents(components())).toThrow("no more than 4");
        expect(consumed).toBe(5);
        expect(() => ORAddress.fromString(`${Array(5).fill("DDA:x=é").join(";")};BROKEN`))
            .toThrow("no more than 4");
    });
});
