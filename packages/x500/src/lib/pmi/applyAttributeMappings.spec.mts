import { ObjectIdentifier, type ASN1Element } from "@wildboar/asn1";
import { DER, _encodeUTF8String } from "@wildboar/asn1/functional";
import {
    Attribute,
    AttributeTypeAndValue,
    Attribute_valuesWithContext_Item,
    Context,
} from "@wildboar/pki-stub";
import {
    _decode_AttributeMappings,
    _encode_AttributeMappings,
} from "../modules/AttributeCertificateDefinitions/AttributeMappings.ta.mjs";
import { AttributeMappings_Item_typeValueMappings } from "../modules/AttributeCertificateDefinitions/AttributeMappings-Item-typeValueMappings.ta.mjs";
import { applyMappingsToAttributes } from "./applyAttributeMappings.mjs";

const sourceType = ObjectIdentifier.fromString("1.2.3.1");
const firstTargetType = ObjectIdentifier.fromString("1.2.3.2");
const secondTargetType = ObjectIdentifier.fromString("1.2.3.3");
const contextType = ObjectIdentifier.fromString("1.2.3.4");
const text = (value: string): ASN1Element => _encodeUTF8String(value, DER);
const indexValue = (_type: ObjectIdentifier, value: ASN1Element): string => (
    value.utf8String.toLowerCase()
);

describe("applyMappingsToAttributes", () => {
    it.each([
        ["remote to local", true],
        ["local to remote", false],
    ])("applies many-to-many value mappings from %s", (_direction, remoteToLocal) => {
        const source = (value: string) => new AttributeTypeAndValue(sourceType, text(value));
        const target = (type: ObjectIdentifier, value: string) => (
            new AttributeTypeAndValue(type, text(value))
        );
        const mapping = (from: AttributeTypeAndValue, to: AttributeTypeAndValue) => ({
            typeValueMappings: new AttributeMappings_Item_typeValueMappings(
                remoteToLocal ? to : from,
                remoteToLocal ? from : to,
            ),
        });
        const mappings = [
            mapping(source("Team"), target(firstTargetType, "alpha")),
            mapping(source("Team"), target(secondTargetType, "beta")),
            mapping(source("Other"), target(firstTargetType, "alpha")),
        ];
        // The ASN.1 SET OF permits distinct mappings sharing one side.
        const decodedMappings = _decode_AttributeMappings(_encode_AttributeMappings(mappings, DER));
        expect(decodedMappings).toHaveLength(3);

        const contexts = [new Context(contextType, [text("en")])];
        const extensions = [text("extension")];
        const contextualValue = new Attribute_valuesWithContext_Item(text("tEaM"), contexts, extensions);
        const attribute = new Attribute(
            sourceType,
            [text("team"), text("other"), text("unmapped")],
            [contextualValue],
        );
        const attributes = new Map([[sourceType.toString(), [attribute]]]);
        const output = [...applyMappingsToAttributes(
            attributes,
            decodedMappings,
            indexValue,
            () => undefined,
            remoteToLocal,
        )];

        const plain = output
            .filter((attr) => attr.values.length)
            .map((attr) => `${attr.type_.toString()}:${attr.values[0].utf8String}`)
            .sort();
        expect(plain).toEqual([
            `${firstTargetType}:alpha`,
            `${firstTargetType}:alpha`,
            `${secondTargetType}:beta`,
        ].sort());

        const contextual = output.filter((attr) => attr.valuesWithContext?.length);
        expect(contextual.map((attr) => (
            `${attr.type_.toString()}:${attr.valuesWithContext![0].value.utf8String}`
        )).sort()).toEqual([
            `${firstTargetType}:alpha`,
            `${secondTargetType}:beta`,
        ].sort());
        for (const attr of contextual) {
            expect(attr.valuesWithContext![0].contextList).toBe(contexts);
            expect(attr.valuesWithContext![0]._unrecognizedExtensionsList).toBe(extensions);
        }
        expect(attribute.values.map((el) => el.utf8String))
            .toEqual(["team", "other", "unmapped"]);
    });
});
