import { ObjectIdentifier, type ASN1Element } from "@wildboar/asn1";
import { DER, _encodeUTF8String } from "@wildboar/asn1/functional";
import {
    Attribute,
    AttributeTypeAndValue,
    Attribute_valuesWithContext_Item,
    Context,
} from "@wildboar/pki-stub";
import { AllowedAttributeAssignments_Item } from "../modules/AttributeCertificateDefinitions/AllowedAttributeAssignments-Item.ta.mjs";
import type { Matcher } from "../types/matching.mjs";
import { aaaIsImproperSubset, checkIfAllValuesAreAllowed } from "./aaaIsImproperSubset.mjs";

const nameType = ObjectIdentifier.fromString("2.5.4.3");
const organizationType = ObjectIdentifier.fromString("2.5.4.10");
const valueType = ObjectIdentifier.fromString("1.2.3.4");
const contextType = ObjectIdentifier.fromString("1.2.3.5");
const value = (s: string): ASN1Element => _encodeUTF8String(s, DER);

function withContext(text: string, contextValue: string): Attribute_valuesWithContext_Item {
    return new Attribute_valuesWithContext_Item(
        value(text),
        [new Context(contextType, [value(contextValue)])],
    );
}

describe("checkIfAllValuesAreAllowed", () => {
    it("accepts a value approved by the supplied equality matcher", () => {
        const allowed = new Attribute(nameType, [value("canonical")]);
        const presented = new Attribute(nameType, [value("alias")]);
        const matcher = vi.fn<Matcher>((assertion, stored) => (
            !Array.isArray(assertion)
            && stored instanceof AttributeTypeAndValue
            && assertion.utf8String === "alias"
            && stored.value.utf8String === "canonical"
        ));

        expect(checkIfAllValuesAreAllowed(allowed, presented)).toBe(false);
        expect(checkIfAllValuesAreAllowed(allowed, presented, () => matcher)).toBe(true);
        expect(matcher).toHaveBeenCalledOnce();
    });

    it("uses the matcher result for values with matching contexts", () => {
        const allowed = new Attribute(nameType, [], [withContext("canonical", "en")]);
        const presented = new Attribute(nameType, [], [withContext("alias", "en")]);
        const matcher = vi.fn<Matcher>(() => true);

        expect(checkIfAllValuesAreAllowed(allowed, presented)).toBe(false);
        expect(checkIfAllValuesAreAllowed(allowed, presented, () => matcher)).toBe(true);
        expect(checkIfAllValuesAreAllowed(
            allowed,
            new Attribute(nameType, [], [withContext("alias", "fr")]),
            () => matcher,
        )).toBe(false);
    });

    it.each([false, undefined])("does not accept a matcher result of %s", (result) => {
        const allowed = new Attribute(nameType, [value("same")]);
        const presented = new Attribute(nameType, [value("same")]);
        expect(checkIfAllValuesAreAllowed(allowed, presented, () => () => result)).toBe(false);
    });

    it("still uses indexing when no matcher is available", () => {
        const allowed = new Attribute(nameType, [value("one")]);
        const getMatcher = vi.fn(() => undefined);
        expect(checkIfAllValuesAreAllowed(allowed, new Attribute(nameType, [value("one")]), getMatcher)).toBe(true);
        expect(checkIfAllValuesAreAllowed(allowed, new Attribute(nameType, [value("two")]), getMatcher)).toBe(false);
        expect(getMatcher).toHaveBeenCalledTimes(2);
    });
});

describe("aaaIsImproperSubset", () => {
    it("combines allowances for the same holder domain without mutating them", () => {
        const domain = { dNSName: "example.com" };
        const first = new AllowedAttributeAssignments_Item([
            { attributeType: nameType },
            { attributeTypeandValues: new Attribute(valueType, [value("alpha")]) },
        ], domain);
        const second = new AllowedAttributeAssignments_Item([
            { attributeType: organizationType },
            { attributeTypeandValues: new Attribute(valueType, [value("beta")]) },
        ], { dNSName: "EXAMPLE.COM" });
        const subset = [new AllowedAttributeAssignments_Item([
            { attributeType: nameType },
            { attributeType: organizationType },
            { attributeTypeandValues: new Attribute(valueType, [value("alpha"), value("beta")]) },
        ], { dNSName: "sub.example.com" })];

        expect(aaaIsImproperSubset([first], subset)).toBe(false);
        expect(aaaIsImproperSubset([second], subset)).toBe(false);
        expect(aaaIsImproperSubset([first, second], subset)).toBe(true);
        expect(aaaIsImproperSubset([second, first], subset)).toBe(true);
        expect(first.attributes).toHaveLength(2);
        expect(second.attributes).toHaveLength(2);
    });

    it("retains alternative context lists for the same allowed value", () => {
        const domain = { dNSName: "example.com" };
        const allowance = (contextValue: string) => new AllowedAttributeAssignments_Item([
            { attributeTypeandValues: new Attribute(valueType, [], [withContext("alpha", contextValue)]) },
        ], domain);
        const first = allowance("en");
        const second = allowance("fr");
        const subset = (contextValue: string) => [new AllowedAttributeAssignments_Item([
            { attributeTypeandValues: new Attribute(valueType, [], [withContext("alpha", contextValue)]) },
        ], { dNSName: "sub.example.com" })];

        for (const superset of [[first, second], [second, first]]) {
            expect(aaaIsImproperSubset(superset, subset("en"))).toBe(true);
            expect(aaaIsImproperSubset(superset, subset("fr"))).toBe(true);
            expect(aaaIsImproperSubset(superset, subset("de"))).toBe(false);
        }
    });

    it("keeps context-free allowances unrestricted", () => {
        const domain = { dNSName: "example.com" };
        const unrestricted = new AllowedAttributeAssignments_Item([
            { attributeTypeandValues: new Attribute(valueType, [value("alpha")]) },
        ], domain);
        const contextual = new AllowedAttributeAssignments_Item([
            { attributeTypeandValues: new Attribute(valueType, [], [withContext("alpha", "en")]) },
        ], domain);
        const subset = [new AllowedAttributeAssignments_Item([
            { attributeTypeandValues: new Attribute(valueType, [], [withContext("alpha", "fr")]) },
        ], domain)];

        expect(aaaIsImproperSubset([unrestricted, contextual], subset)).toBe(true);
        expect(aaaIsImproperSubset([contextual, unrestricted], subset)).toBe(true);
    });
});
