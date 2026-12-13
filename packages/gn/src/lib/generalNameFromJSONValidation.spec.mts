import { describe, expect, it } from "vitest";
import { EDIPartyName } from "./EDIPartyName.ta.mjs";
import { generalNameFromJSON, generalNameToJSON, type GeneralNameJSON } from "./generalNameToJSON.mjs";

function parse(value: unknown) {
    return generalNameFromJSON(value as GeneralNameJSON);
}

describe("GeneralName JSON shape validation", () => {
    it.each([
        null, [], {}, { dNSName: "example.com", rfc822Name: "a@example.com" },
        { dNSName: "example.com", unknown: 1 },
        Object.assign(Object.create({ dNSName: "example.com" }), { unknown: 1 }),
        { directoryName: { rdnSequence: [], ignored: true } },
        { _unrecognized: "#8901ff0500" },
        { otherName: Object.assign(Object.create({ value: "#0500" }), { "type-id": "1.2.3", ignored: 1 }) },
    ])("rejects ambiguous or invalid choices %#", (value) => {
        expect(() => parse(value)).toThrow(SyntaxError);
    });

    it.each([
        { partyName: { printableString: "a", uTF8String: "b" } },
        { partyName: { printableString: "a", unknown: "b" } },
        { partyName: { printableString: "a" }, nameAssigner: null },
        { partyName: { printableString: "a" }, nameAssigner: false },
        { partyName: { printableString: "a" }, nameAssigner: undefined },
        { partyName: { printableString: "a" }, extra: 1 },
        Object.create({ partyName: { printableString: "a" } }),
    ])("rejects invalid EDI choices or optionals %#", (value) => {
        expect(() => parse({ ediPartyName: value })).toThrow(SyntaxError);
    });

    it("still accepts EDI values with or without the optional assigner", () => {
        for (const value of [
            new EDIPartyName(undefined, { printableString: "Acme" }),
            new EDIPartyName({ uTF8String: "Issuer" }, { printableString: "Acme" }),
        ]) {
            const json = generalNameToJSON({ ediPartyName: value });
            expect(generalNameToJSON(generalNameFromJSON(json))).toEqual(json);
        }
    });

    it.each([
        { "extension-attributes": {} },
        { "extension-attributes": null },
        { "built-in-domain-defined-attributes": {} },
        { "built-in-domain-defined-attributes": null },
        { "built-in-domain-defined-attributes": [{ type: "a", value: "b", extra: 1 }] },
        { "built-in-domain-defined-attributes": [{ type: "a" }] },
        { "built-in-standard-attributes": { "country-name": null } },
        { "built-in-standard-attributes": { "country-name": "" } },
        { "built-in-standard-attributes": { "personal-name": false } },
        { "built-in-standard-attributes": { "personal-name": { surname: "Smith", extra: true } } },
        { "built-in-standard-attributes": { "organizational-unit-names": "sales" } },
        { "built-in-standard-attributes": { "organizational-unit-names": [3] } },
        { "built-in-standard-attributes": { ignored: true } },
        { ignored: true },
    ])("rejects lossy X.400 JSON shapes %#", (overrides) => {
        const input = { x400Address: { "built-in-standard-attributes": {}, ...overrides } };
        expect(() => parse(input)).toThrow(SyntaxError);
    });

    it("accepts valid O/R-address JSON, including undefined optional fields", () => {
        const input = { x400Address: {
            "built-in-standard-attributes": { "country-name": "US", "network-address": undefined },
            "built-in-domain-defined-attributes": [{ type: "X", value: "Y" }],
            "extension-attributes": undefined,
        } };
        expect(generalNameToJSON(parse(input))).toMatchObject({ x400Address: {
            "built-in-domain-defined-attributes": [{ type: "X", value: "Y" }],
        } });
    });

    it("preserves explicitly supplied empty O/R-address arrays", () => {
        const input = { x400Address: {
            "built-in-standard-attributes": {},
            "built-in-domain-defined-attributes": [],
            "extension-attributes": [],
        } };
        expect(generalNameToJSON(parse(input))).toMatchObject(input);
    });
});
