import { describe, expect, it } from "vitest";
import { BERElement } from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import { orAddressToAttributes } from "./attrs.mjs";
import { orAddressFromString } from "./parse.mjs";
import {
    BuiltInStandardAttributes,
    ExtendedNetworkAddress_e163_4_address,
    ExtensionAttribute,
    ORAddress,
    extended_network_address,
    _decode_ORAddress,
    _encode_ORAddress,
} from "./modules/PkiPmiExternalDataTypes/index.mjs";

describe("ISDN address attributes", () => {
    it.each([
        ["ISDN=123x4", undefined],
        ["/NET-NUM=123/NET-SUB=4/", { rfc: 2156 as const }],
    ])("exposes the declared subaddress property for %s", (input, options) => {
        const address = orAddressFromString(input, options);
        for (const attrs of [address.toAttributes(), orAddressToAttributes(address)]) {
            expect(attrs.isdn_addresses).toEqual([{ number: "123", subaddress: "4" }]);
            expect(attrs.isdn_addresses[0].subaddress).toBe("4");
            expect(attrs.isdn_addresses[0]).not.toHaveProperty("sub-address");
        }

        const element = new BERElement();
        element.fromBytes(_encode_ORAddress(address, $.BER).toBytes());
        expect(_decode_ORAddress(element).toAttributes().isdn_addresses)
            .toEqual([{ number: "123", subaddress: "4" }]);
    });

    it("keeps the subaddress optional when it is absent", () => {
        const attrs = orAddressFromString("ISDN=123").toAttributes();
        expect(attrs.isdn_addresses[0].subaddress).toBeUndefined();
        expect(attrs.isdn_addresses[0]).not.toHaveProperty("sub-address");
        expect(JSON.parse(JSON.stringify(attrs.isdn_addresses))).toEqual([{ number: "123" }]);
    });

    it("preserves a zero subaddress", () => {
        const ext = extended_network_address;
        const address = new ORAddress(new BuiltInStandardAttributes(), undefined, [
            new ExtensionAttribute(ext["&id"], ext.encoderFor["&Type"]!({
                e163_4_address: new ExtendedNetworkAddress_e163_4_address("123", "0"),
            }, $.DER)),
        ]);
        expect(address.toAttributes().isdn_addresses).toEqual([{ number: "123", subaddress: "0" }]);
    });

    it("keeps PSAP and absent network addresses separate from ISDN", () => {
        const psap = '"1234"/"1234"/"1234"/URL+0001+https://example.com';
        const attrs = orAddressFromString(
            `/NET-PSAP=${psap.replaceAll("/", "$/")}/C=US/`,
            { rfc: 2156 },
        ).toAttributes();
        expect(attrs.isdn_addresses).toEqual([]);
        expect(attrs.psap_addresses).toHaveLength(1);
        expect(orAddressFromString("C=US").toAttributes().isdn_addresses).toEqual([]);
    });
});
