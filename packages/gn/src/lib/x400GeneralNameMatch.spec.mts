import { DER, _encodeUTF8String } from "@wildboar/asn1/functional";
import {
    BuiltInStandardAttributes,
    ExtensionAttribute,
    ORAddress,
    UniversalOrBMPString,
    _encode_ExtendedNetworkAddress,
    _encode_PostalCode,
    _encode_UniversalCommonName,
    common_name,
    extended_network_address,
    postal_code,
    universal_common_name,
} from "@wildboar/or-address";
import { PresentationAddress } from "@wildboar/presentation-address";
import { describe, expect, it } from "vitest";
import { compareGeneralName } from "./compareGeneralName.mjs";
import { generalNameFromJSON, generalNameToJSON } from "./generalNameToJSON.mjs";
import { generalNameToKey } from "./generalNameToKey.mjs";
import type { GeneralName } from "./GeneralName.ta.mjs";

describe("X.400 GeneralName comparison", () => {
    it("compares numeric and printable ADMDs after JSON round-trip", () => {
        const original: GeneralName = {
            x400Address: new ORAddress(new BuiltInStandardAttributes(
                { iso_3166_alpha2_code: "US" }, { printable: "123" },
            )),
        };
        const restored = generalNameFromJSON(generalNameToJSON(original));
        expect(compareGeneralName(original, restored)).toBe(true);
        expect(compareGeneralName(restored, original)).toBe(true);
        // The DER key is intentionally not a semantic O/R-address key.
        expect(generalNameToKey(original)).not.toBe(generalNameToKey(restored));
    });

    it("compares equivalent address components rather than DER bytes", () => {
        const address = (numeric: boolean, code: string): GeneralName => ({
            x400Address: new ORAddress(
                new BuiltInStandardAttributes(
                    numeric ? { x121_dcc_code: "310" } : { iso_3166_alpha2_code: "US" },
                    undefined, undefined, undefined, undefined, numeric ? "EXAMPLE" : "Example",
                ),
                undefined,
                [new ExtensionAttribute(postal_code["&id"]!, _encode_PostalCode(
                    numeric ? { numeric_code: code } : { printable_code: code }, DER,
                ))],
            ),
        });
        const a = address(true, "902 10");
        const b = address(false, "90210");
        expect(compareGeneralName(a, b)).toBe(true);
        expect(compareGeneralName(b, a)).toBe(true);
        expect(compareGeneralName(a, address(false, "10001"))).toBe(false);
    });

    it("keeps GeneralName equality symmetric for PSAP subsets", () => {
        const address = (addresses: number[]): GeneralName => ({
            x400Address: new ORAddress(new BuiltInStandardAttributes(), undefined, [
                new ExtensionAttribute(extended_network_address["&id"]!, _encode_ExtendedNetworkAddress({
                    psap_address: new PresentationAddress(
                        undefined, undefined, undefined, addresses.map((n) => Uint8Array.of(n)),
                    ),
                }, DER)),
            ]),
        });
        const one = address([1]);
        const two = address([1, 2]);
        expect(compareGeneralName(one, two)).toBe(false);
        expect(compareGeneralName(two, one)).toBe(false);
        expect(compareGeneralName(two, address([2, 1]))).toBe(true);
    });

    it("does not assume repertoire matching is transitive", () => {
        const printable = (text: string) => new ExtensionAttribute(
            common_name["&id"]!, common_name.encoderFor["&Type"]!(text, DER),
        );
        const universal = (text: string) => new ExtensionAttribute(
            universal_common_name["&id"]!,
            _encode_UniversalCommonName(new UniversalOrBMPString({ two_octets: text }), DER),
        );
        const name = (...extensions: ExtensionAttribute[]): GeneralName => ({
            x400Address: new ORAddress(new BuiltInStandardAttributes(), undefined, extensions),
        });
        const a = name(printable("Alpha"));
        const bridge = name(printable("Alpha"), universal("Beta"));
        const b = name(universal("Beta"));
        expect(compareGeneralName(a, bridge)).toBe(true);
        expect(compareGeneralName(bridge, b)).toBe(true);
        expect(compareGeneralName(a, b)).toBe(false);
    });

    it("does not match empty or unsupported addresses and propagates decoding errors", () => {
        const empty: GeneralName = { x400Address: new ORAddress(new BuiltInStandardAttributes()) };
        const unsupported: GeneralName = {
            x400Address: new ORAddress(new BuiltInStandardAttributes(), undefined, [
                new ExtensionAttribute(999, _encodeUTF8String("x", DER)),
            ]),
        };
        const malformed: GeneralName = {
            x400Address: new ORAddress(new BuiltInStandardAttributes(), undefined, [
                new ExtensionAttribute(postal_code["&id"]!, _encodeUTF8String("x", DER)),
            ]),
        };
        for (const name of [empty, unsupported]) {
            expect(compareGeneralName(name, name)).toBe(false);
        }
        expect(generalNameToKey(unsupported)).toBe(generalNameToKey(unsupported));
        expect(() => compareGeneralName(malformed, malformed)).toThrow();
    });
});
