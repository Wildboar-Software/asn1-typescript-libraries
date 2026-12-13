import { describe, expect, it } from "vitest";
import { ORAddress } from "./modules/PkiPmiExternalDataTypes/ORAddress.ta.mjs";
import type { ORAddressJSON } from "./types.mjs";

function parse(json: unknown): ORAddress {
    return ORAddress.fromJSON(json as ORAddressJSON);
}

describe("ORAddress.fromJSON", () => {
    it("round-trips built-in, personal and domain-defined attributes", () => {
        const input: ORAddressJSON = {
            "built-in-standard-attributes": {
                "country-name": "US",
                "administration-domain-name": "123",
                "personal-name": { surname: "Smith", "given-name": "Alice" },
                "organizational-unit-names": ["Sales"],
            },
            "built-in-domain-defined-attributes": [{ type: "X", value: "Y" }],
        };
        const value = ORAddress.fromJSON(input);
        expect(value.toJSON()).toMatchObject(input);
        expect(ORAddress.fromJSON(value.toJSON()).toJSON()).toEqual(value.toJSON());
    });

    it("retains explicitly empty arrays and accepts omitted optional properties", () => {
        const empty: ORAddressJSON = {
            "built-in-standard-attributes": {},
            "built-in-domain-defined-attributes": [],
            "extension-attributes": [],
        };
        expect(ORAddress.fromJSON(empty).toJSON()).toMatchObject(empty);
        expect(ORAddress.fromJSON({ "built-in-standard-attributes": {} }).toJSON())
            .toMatchObject({ "built-in-standard-attributes": {} });
    });

    it("ignores inherited fields when reconstructing components", () => {
        const builtIn = Object.assign(Object.create({ "organization-name": "inherited" }), {
            "country-name": "US",
        });
        expect(parse({ "built-in-standard-attributes": builtIn }).built_in_standard_attributes.organization_name)
            .toBeUndefined();
    });

    it.each([
        null, [], {}, { "built-in-standard-attributes": null },
        { "built-in-standard-attributes": {}, extra: true },
        { "built-in-standard-attributes": {}, "extension-attributes": {} },
        { "built-in-standard-attributes": {}, "extension-attributes": null },
        { "built-in-standard-attributes": {}, "extension-attributes": [{ "extension-attribute-type": "1", "extension-attribute-value": null }] },
        { "built-in-standard-attributes": {}, "built-in-domain-defined-attributes": {} },
        { "built-in-standard-attributes": {}, "built-in-domain-defined-attributes": null },
        { "built-in-standard-attributes": {}, "built-in-domain-defined-attributes": [{ type: "a", value: "b", extra: true }] },
        { "built-in-standard-attributes": { "country-name": null } },
        { "built-in-standard-attributes": { "country-name": "" } },
        { "built-in-standard-attributes": { "personal-name": false } },
        { "built-in-standard-attributes": { "personal-name": { surname: "Smith", extra: true } } },
        { "built-in-standard-attributes": { "organizational-unit-names": "sales" } },
        { "built-in-standard-attributes": { "organizational-unit-names": [3] } },
        { "built-in-standard-attributes": { ignored: true } },
    ])("rejects invalid or unsupported JSON %#", (value) => {
        expect(() => parse(value)).toThrow(SyntaxError);
    });
});
