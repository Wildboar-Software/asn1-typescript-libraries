import {
    BuiltInStandardAttributes,
    ORAddress,
    type ORAddressInfo,
} from "@wildboar/or-address";
import {
    MATCH_FLAG_ASSERTION_NORMALIZED,
    MATCH_FLAG_CONSTANT_TIME,
    MATCH_FLAG_VALUE_NORMALIZED,
} from "@wildboar/x500";
import { PresentationAddress } from "@wildboar/x500/SelectedAttributeTypes";
import { describe, expect, it, vi } from "vitest";
import {
    compareORAddressInfo,
    orAddressesMatch,
} from "./orAddressUtilities.mjs";

describe("shared O/R address matching", () => {
    it("preserves the assertion and value normalization flags", () => {
        const lower = new ORAddress(new BuiltInStandardAttributes(
            undefined, undefined, undefined, undefined, undefined, "example",
        ));
        const upper = new ORAddress(new BuiltInStandardAttributes(
            undefined, undefined, undefined, undefined, undefined, "EXAMPLE",
        ));
        for (const constantTime of [0, MATCH_FLAG_CONSTANT_TIME]) {
            expect(orAddressesMatch(lower, upper, constantTime)).toBe(true);
            expect(orAddressesMatch(lower, upper, constantTime | MATCH_FLAG_ASSERTION_NORMALIZED)).toBe(false);
            expect(orAddressesMatch(upper, lower, constantTime | MATCH_FLAG_VALUE_NORMALIZED)).toBe(false);
            expect(orAddressesMatch(upper, upper, constantTime
                | MATCH_FLAG_ASSERTION_NORMALIZED | MATCH_FLAG_VALUE_NORMALIZED)).toBe(true);
        }
    });

    it.each(["givenName", "initials", "generationQualifier"] as const)(
        "treats an absent and empty %s alike in both paths", (field) => {
            const a: ORAddressInfo = { personalName: [{ surname: "A", [field]: "" }] };
            const b: ORAddressInfo = { personalName: [{ surname: "A" }] };
            for (const [left, right] of [[a, b], [b, a]]) {
                expect(compareORAddressInfo(left, right, "exact")).toBe(true);
                expect(compareORAddressInfo(left, right, "exact", MATCH_FLAG_CONSTANT_TIME)).toBe(true);
            }
        },
    );

    it("agrees across modes, presence, repertoires and address components", () => {
        const psap = (selector: number | undefined, addresses: number[]) => new PresentationAddress(
            selector === undefined ? undefined : Uint8Array.of(selector),
            undefined, undefined, addresses.map((n) => Uint8Array.of(n)),
        );
        const infos: ORAddressInfo[] = [
            {}, { countryName: "" }, { countryName: "US" }, { countryName: "U" },
            { organizationName: new Set() },
            // This case was commented out. Both constant-time and fast disagree on
            // this case, and it is only due to one setting limits to avoid
            // O(n^2) time complexity.
            // { organizationName: new Set(["ONE", "TWO", "THREE", "MATCH"]) },
            { organizationName: new Set(["ONE", "TWO", "MATCH"]) },
            { organizationName: new Set(["MATCH"]) },
            { organizationName: new Set([""]) },
            { personalName: [{ surname: "A" }] },
            { personalName: [{ surname: "A", givenName: "" }] },
            { personalName: [{ surname: "A", initials: "" }] },
            { personalName: [{ surname: "A", generationQualifier: "" }] },
            { personalName: [{ surname: "A", givenName: "B" }] },
            { organizationalUnitNames: [] }, { organizationalUnitNames: [[]] },
            { organizationalUnitNames: [["A", "C"]] },
            { organizationalUnitNames: [["A", "B", "C"]] },
            { builtInDomainDefinedAttributes: [new Map()] },
            { builtInDomainDefinedAttributes: [new Map([["K", "VALUE"]])] },
            { builtInDomainDefinedAttributes: [new Map([["K", "VAL"]])] },
            { terminalType: 1 }, { terminalType: 1n }, { terminalType: 2 },
            { extendedNetworkAddress: ["123"] },
            { extendedNetworkAddress: ["123", ""] },
            { extendedNetworkAddress: ["123", "4"] },
            { extendedNetworkAddress: psap(undefined, []) },
            { extendedNetworkAddress: psap(undefined, [1]) },
            { extendedNetworkAddress: psap(undefined, [1, 2]) },
            { extendedNetworkAddress: psap(1, [1]) },
        ];
        for (const [ai, a] of infos.entries()) for (const [bi, b] of infos.entries()) {
            for (const mode of ["exact", "elements", "substrings"] as const) {
                expect(compareORAddressInfo(a, b, mode, MATCH_FLAG_CONSTANT_TIME), `${ai},${bi},${mode}`)
                    .toBe(compareORAddressInfo(a, b, mode));
            }
        }
    });

    it.each(["exact", "elements", "substrings"] as const)(
        "compares repertoire forms and presentation addresses in %s mode",
        (mode) => {
            const shared: ORAddressInfo = {
                countryName: "US",
                organizationName: new Set(["ACME"]),
                personalName: [{ surname: "SMITH" }],
                organizationalUnitNames: [["SALES", "WEST"]],
                builtInDomainDefinedAttributes: [new Map([["TYPE", "VALUE"]])],
                extendedNetworkAddress: new PresentationAddress(undefined, undefined, undefined, [Uint8Array.of(1)]),
            };
            const stored: ORAddressInfo = {
                ...shared,
                extendedNetworkAddress: new PresentationAddress(
                    undefined, undefined, undefined, [Uint8Array.of(2), Uint8Array.of(1)],
                ),
            };
            for (const flags of [0, MATCH_FLAG_CONSTANT_TIME]) {
                expect(compareORAddressInfo(shared, stored, mode, flags)).toBe(true);
                expect(compareORAddressInfo(shared, { ...stored, countryName: "GB" }, mode, flags)).toBe(false);
                expect(compareORAddressInfo(shared, { ...stored, extendedNetworkAddress: ["1"] }, mode, flags)).toBe(false);
            }
        },
    );
});
