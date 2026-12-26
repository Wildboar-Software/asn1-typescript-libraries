import {
    ASN1Construction,
    ASN1TagClass,
    DERElement,
    ObjectIdentifier,
    type ASN1Element,
} from "@wildboar/asn1";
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
import {
    AttributeMappings_Item_typeValueMappings,
} from "../modules/AttributeCertificateDefinitions/AttributeMappings-Item-typeValueMappings.ta.mjs";
import { applyMappingsToAttributes } from "./applyAttributeMappings.mjs";
import { vi } from "vitest";
import {
    AttributeMappings_Item_typeMappings,
    type AttributeMappings,
} from "@wildboar/x500/AttributeCertificateDefinitions";
import {
    compareElements,
    groupByOID,
    type EqualityMatcher,
} from "@wildboar/x500";
import type { AttributeType } from "../modules/InformationFramework/AttributeType.ta.mjs";
import { createEqualityMatcher } from "../types/matching.mjs";
import {
    commonName,
    localityName,
    telephoneNumber,
    pseudonym,
    organizationIdentifier,
    organizationName,
    dmdName,
} from "@wildboar/x500/SelectedAttributeTypes";

const sourceType = ObjectIdentifier.fromString("1.2.3.1");
const firstTargetType = ObjectIdentifier.fromString("1.2.3.2");
const secondTargetType = ObjectIdentifier.fromString("1.2.3.3");
const contextType = ObjectIdentifier.fromString("1.2.3.4");
const text = (value: string): ASN1Element => _encodeUTF8String(value, DER);
const indexValue = (_type: ObjectIdentifier, value: ASN1Element): string => (
    value.utf8String.toLowerCase()
);
const printableMatcher: EqualityMatcher = createEqualityMatcher(
    (el) => el.printableString,
    (assertion, value) => assertion === value.printableString,
);

const mappings1: AttributeMappings = [
    {
        typeMappings: new AttributeMappings_Item_typeMappings(
            commonName["&id"],
            localityName["&id"],
        ),
    },
    {
        typeValueMappings: new AttributeMappings_Item_typeValueMappings(
            new AttributeTypeAndValue(
                commonName["&id"],
                commonName.encoderFor["&Type"]!({ printableString: "St. Augustine" }, DER),
            ),
            new AttributeTypeAndValue(
                localityName["&id"],
                localityName.encoderFor["&Type"]!({ printableString: "Saint Augustine" }, DER),
            ),
        ),
    },
];

const mappings2: AttributeMappings = [
    ...mappings1,
    {
        typeValueMappings: new AttributeMappings_Item_typeValueMappings(
            new AttributeTypeAndValue(
                commonName["&id"],
                commonName.encoderFor["&Type"]!({ printableString: "St. Aug" }, DER),
            ),
            new AttributeTypeAndValue(
                localityName["&id"],
                localityName.encoderFor["&Type"]!({ printableString: "Saint Augustine" }, DER),
            ),
        ),
    },
];

const typeMappings: AttributeMappings = [
    {
        typeMappings: new AttributeMappings_Item_typeMappings(
            commonName["&id"],
            localityName["&id"],
        ),
    },
    {
        typeMappings: new AttributeMappings_Item_typeMappings(
            organizationIdentifier["&id"],
            pseudonym["&id"],
        ),
    },
];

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

describe("applyMappingsToAttributes", () => {
    it("handles empty mapping gracefully", () => {
        const attributesMap = new Map();
        const remoteToLocalResult = applyMappingsToAttributes(
            attributesMap,
            [],
            () => "",
            () => undefined,
            true,
        );
        expect(remoteToLocalResult.next().done).to.be.true;
        const localToRemoteResult = applyMappingsToAttributes(
            attributesMap,
            [],
            () => "",
            () => undefined,
            false,
        );
        expect(localToRemoteResult.next().done).to.be.true;
    });

    it("handles empty attribute arrays gracefully", () => {
        const attributesMap = new Map([
            [ commonName["&id"].toString(), [] ],
            [ localityName["&id"].toString(), [] ],
        ]);
        const remoteToLocalResult = applyMappingsToAttributes(
            attributesMap,
            mappings1,
            () => "",
            () => undefined,
            true,
        );
        expect(remoteToLocalResult.next().done).to.be.true;
        const localToRemoteResult = applyMappingsToAttributes(
            attributesMap,
            mappings1,
            () => "",
            () => undefined,
            false,
        );
        expect(localToRemoteResult.next().done).to.be.true;
    });

    it("handles empty attributes gracefully", () => {
        const attributes: Attribute[] = [
            new Attribute(
                commonName["&id"],
                [],
            ),
            new Attribute(
                telephoneNumber["&id"],
                [],
            ),
        ];
        const attributesMap = groupByOID(attributes, (a) => a.type_);
        const remoteToLocalResult = applyMappingsToAttributes(
            attributesMap,
            mappings1,
            () => "",
            () => undefined,
            true,
        );
        expect(remoteToLocalResult.next().done).to.be.true;
        const localToRemoteResult = applyMappingsToAttributes(
            attributesMap,
            mappings1,
            () => "",
            () => undefined,
            false,
        );
        // commonName gets translated to localityName, despite no values
        expect(localToRemoteResult.next().done).to.be.false;
        expect(localToRemoteResult.next().done).to.be.true;
    });

    it("handles empty attribute values with context gracefully", () => {
        const attributes: Attribute[] = [
            new Attribute(
                commonName["&id"],
                [commonName.encoderFor["&Type"]!({ printableString: "St. Augustine" }, DER)],
                [],
            ),
            new Attribute(
                telephoneNumber["&id"],
                [telephoneNumber.encoderFor["&Type"]!("+1 234 456 7890", DER)],
                [],
            ),
        ];
        const attributesMap = groupByOID(attributes, (a) => a.type_);
        const remoteToLocalResult = applyMappingsToAttributes(
            attributesMap,
            mappings1,
            () => "",
            () => undefined,
            true,
        );
        expect(remoteToLocalResult.next().done).to.be.true;
        const localToRemoteResult = applyMappingsToAttributes(
            attributesMap,
            mappings1,
            () => "",
            () => undefined,
            false,
        );
        // commonName gets mapped to localityName, despite no values
        expect(localToRemoteResult.next().done).to.be.false;
        // ...then, commonName "St. Augustine" gets mapped to localityName "Saint Augustine"
        expect(localToRemoteResult.next().done).to.be.false;
        expect(localToRemoteResult.next().done).to.be.true;
    });

    it("handles value indexing errors gracefully", () => {
        const attributes: Attribute[] = [
            new Attribute(
                commonName["&id"],
                [commonName.encoderFor["&Type"]!({ printableString: "St. Augustine" }, DER)],
                [],
            ),
            new Attribute(
                telephoneNumber["&id"],
                [telephoneNumber.encoderFor["&Type"]!("+1 234 456 7890", DER)],
                [],
            ),
        ];
        const attributesMap = groupByOID(attributes, (a) => a.type_);

        // This indexer should fail
        const indexer = (_: AttributeType, v: ASN1Element) => v.external.toString();
        const getEqualityMatcher = (): EqualityMatcher => createEqualityMatcher(
            (el) => el,
            (assertion, value) => compareElements(assertion, value),
        );
        const obj = { indexer } as const;
        const spiedIndexer = vi.spyOn(obj, "indexer");
        // We need multiple value mappings for the same mapped attribute type to
        // trigger usage of the attribute value indexing function, which is why
        // we use mappings2 in this test.
        const remoteToLocalResult = applyMappingsToAttributes(
            attributesMap,
            mappings2,
            spiedIndexer,
            getEqualityMatcher,
            true,
        );
        // There no localityName to map to commonName and all attribute value mappings fail.
        expect(remoteToLocalResult.next().done).to.be.true;
        const localToRemoteResult = applyMappingsToAttributes(
            attributesMap,
            mappings2,
            spiedIndexer,
            getEqualityMatcher,
            false,
        );
        // There is one mapping from the local commonName to localityName
        expect(localToRemoteResult.next().done).to.be.false;
        // ...all subsequent attribute value comparisons fail.
        expect(localToRemoteResult.next().done).to.be.true;
        // We want to make sure that this code path is actually taken.
        expect(spiedIndexer).toHaveBeenCalled();
    });

    it("skips a malformed valuesWithContext value and continues mapping later values", () => {
        const malformed = new DERElement(
            ASN1TagClass.universal,
            ASN1Construction.primitive,
            1,
            Uint8Array.of(0x00, 0x00),
        );
        const contexts = [new Context(contextType, [text("en")])];
        const attributes: Attribute[] = [
            new Attribute(
                sourceType,
                [malformed, text("team")],
                [
                    new Attribute_valuesWithContext_Item(malformed, contexts),
                    new Attribute_valuesWithContext_Item(text("other"), contexts),
                ],
            ),
            new Attribute(
                sourceType,
                [text("other")],
            ),
        ];
        const attributesMap = new Map([[sourceType.toString(), attributes]]);
        const indexer = (_type: AttributeType, value: ASN1Element): string => {
            if (value.tagNumber === 1) {
                return value.boolean ? "true" : "false";
            }
            return value.utf8String.toLowerCase();
        };
        const mapping = (from: string, toType: ObjectIdentifier, to: string) => ({
            typeValueMappings: new AttributeMappings_Item_typeValueMappings(
                new AttributeTypeAndValue(toType, text(to)),
                new AttributeTypeAndValue(sourceType, text(from)),
            ),
        });
        const mappings: AttributeMappings = [
            mapping("team", firstTargetType, "alpha"),
            mapping("other", secondTargetType, "beta"),
        ];

        const output = [...applyMappingsToAttributes(
            attributesMap,
            mappings,
            indexer,
            () => undefined,
            true,
        )];

        expect(output.map((attr) => (
            `${attr.type_.toString()}:${attr.values[0]?.utf8String ?? attr.valuesWithContext?.[0]?.value.utf8String}`
        )).sort()).toEqual([
            `${firstTargetType}:alpha`,
            `${secondTargetType}:beta`,
            `${secondTargetType}:beta`,
        ].sort());
        const contextual = output.filter((attr) => attr.valuesWithContext?.length);
        expect(contextual).toHaveLength(1);
        expect(contextual[0].valuesWithContext![0].contextList).toBe(contexts);
    });

    it("handles value matching errors gracefully", () => {
        const attributes: Attribute[] = [
            new Attribute(
                commonName["&id"],
                [commonName.encoderFor["&Type"]!({ printableString: "St. Augustine" }, DER)],
                [],
            ),
            new Attribute(
                telephoneNumber["&id"],
                [telephoneNumber.encoderFor["&Type"]!("+1 234 456 7890", DER)],
                [],
            ),
        ];
        const attributesMap = groupByOID(attributes, (a) => a.type_);

        const indexer = (_: AttributeType, v: ASN1Element) => v.printableString;
        // This equality matcher should fail.
        const getEqualityMatcher = (): EqualityMatcher => createEqualityMatcher(
            (el) => el.external,
            () => true,
        );
        const obj = { getEqualityMatcher } as const;
        const spiedMatcher = vi.spyOn(obj, "getEqualityMatcher");
        const remoteToLocalResult = applyMappingsToAttributes(
            attributesMap,
            mappings1,
            indexer,
            spiedMatcher,
            true,
        );
        // There no localityName to map to commonName and all attribute value mappings fail.
        expect(remoteToLocalResult.next().done).to.be.true;
        const localToRemoteResult = applyMappingsToAttributes(
            attributesMap,
            mappings1,
            indexer,
            spiedMatcher,
            false,
        );
        // There is one mapping of the localityName type to commonName
        expect(localToRemoteResult.next().done).to.be.false;
        expect(localToRemoteResult.next().done).to.be.true;
        // We want to make sure that this code path is actually taken.
        expect(spiedMatcher).toHaveBeenCalled();
    });

    it("maps types correctly", () => {
        const attributes: Attribute[] = [
            new Attribute(
                commonName["&id"],
                [commonName.encoderFor["&Type"]!({ printableString: "St. Augustine" }, DER)],
                [],
            ),
            new Attribute( // This should have no impact on this test.
                telephoneNumber["&id"],
                [telephoneNumber.encoderFor["&Type"]!("+1 234 456 7890", DER)],
                [],
            ),
            new Attribute(
                pseudonym["&id"],
                [pseudonym.encoderFor["&Type"]!({ printableString: "NYSE:AAPL" }, DER)],
                [],
            ),
        ];
        const attributesMap = groupByOID(attributes, (a) => a.type_);
        const indexer = (_: AttributeType, v: ASN1Element) => v.printableString;
        const getEqualityMatcher = (): EqualityMatcher => printableMatcher;

        const remoteToLocalResult = applyMappingsToAttributes(
            attributesMap,
            typeMappings,
            indexer,
            getEqualityMatcher,
            true,
        );
        const remoteToLocalResults = Array.from(remoteToLocalResult);
        expect(remoteToLocalResults).to.have.length(1);
        expect(remoteToLocalResults[0].type_.toString()).to.equal(organizationIdentifier["&id"].toString());
        expect(remoteToLocalResults[0].values).to.have.length(1);
        expect(remoteToLocalResults[0].values[0].printableString).to.equal("NYSE:AAPL");

        const localToRemoteResult = applyMappingsToAttributes(
            attributesMap,
            typeMappings,
            indexer,
            getEqualityMatcher,
            false,
        );
        const localToRemoteResults = Array.from(localToRemoteResult);
        expect(localToRemoteResults).to.have.length(1);
        expect(localToRemoteResults[0].type_.toString()).to.equal(localityName["&id"].toString());
        expect(localToRemoteResults[0].values).to.have.length(1);
        expect(localToRemoteResults[0].values[0].printableString).to.equal("St. Augustine");
    });

    it("maps individual values correctly", () => {
        const attributes: Attribute[] = [
            new Attribute(
                commonName["&id"],
                [commonName.encoderFor["&Type"]!({ printableString: "St. Augustine" }, DER)],
                [],
            ),
            new Attribute( // This should have no impact on this test.
                telephoneNumber["&id"],
                [telephoneNumber.encoderFor["&Type"]!("+1 234 456 7890", DER)],
                [],
            ),
            new Attribute(
                pseudonym["&id"],
                [pseudonym.encoderFor["&Type"]!({ printableString: "Apple" }, DER)],
                [],
            ),
        ];
        const attributesMap = groupByOID(attributes, (a) => a.type_);
        const indexer = (_: AttributeType, v: ASN1Element) => v.printableString;
        const getEqualityMatcher = (): EqualityMatcher => printableMatcher;
        const valueMappings: AttributeMappings = [
            {
                typeValueMappings: new AttributeMappings_Item_typeValueMappings(
                    new AttributeTypeAndValue(
                        commonName["&id"],
                        commonName.encoderFor["&Type"]!({ printableString: "St. Augustine" }, DER),
                    ),
                    new AttributeTypeAndValue(
                        localityName["&id"],
                        localityName.encoderFor["&Type"]!({ printableString: "Saint Augustine" }, DER),
                    ),
                ),
            },
            { // Totally unused one just to make sure it works.
                typeValueMappings: new AttributeMappings_Item_typeValueMappings(
                    new AttributeTypeAndValue(
                        organizationName["&id"],
                        organizationName.encoderFor["&Type"]!({ printableString: "Apple, Inc." }, DER),
                    ),
                    new AttributeTypeAndValue(
                        dmdName["&id"],
                        dmdName.encoderFor["&Type"]!({ printableString: "APPLE DMD" }, DER),
                    ),
                ),
            },
            {
                typeValueMappings: new AttributeMappings_Item_typeValueMappings(
                    new AttributeTypeAndValue(
                        organizationIdentifier["&id"],
                        organizationIdentifier.encoderFor["&Type"]!({ printableString: "NYSE:AAPL" }, DER),
                    ),
                    new AttributeTypeAndValue(
                        pseudonym["&id"],
                        pseudonym.encoderFor["&Type"]!({ printableString: "Apple" }, DER),
                    ),
                ),
            },
        ];

        const remoteToLocalResult = applyMappingsToAttributes(
            attributesMap,
            valueMappings,
            indexer,
            getEqualityMatcher,
            true,
        );
        const remoteToLocalResults = Array.from(remoteToLocalResult);
        expect(remoteToLocalResults).to.have.length(1);
        expect(remoteToLocalResults[0].type_.toString()).to.equal(organizationIdentifier["&id"].toString());
        expect(remoteToLocalResults[0].values).to.have.length(1);
        expect(remoteToLocalResults[0].values[0].printableString).to.equal("NYSE:AAPL");

        const localToRemoteResult = applyMappingsToAttributes(
            attributesMap,
            valueMappings,
            indexer,
            getEqualityMatcher,
            false,
        );
        const localToRemoteResults = Array.from(localToRemoteResult);
        expect(localToRemoteResults).to.have.length(1);
        expect(localToRemoteResults[0].type_.toString()).to.equal(localityName["&id"].toString());
        expect(localToRemoteResults[0].values).to.have.length(1);
        expect(localToRemoteResults[0].values[0].printableString).to.equal("Saint Augustine");
    });

    it("maps multiple values correctly", () => {
        const attributes: Attribute[] = [
            new Attribute(
                commonName["&id"],
                [commonName.encoderFor["&Type"]!({ printableString: "St. Augustine" }, DER)],
                [],
            ),
            new Attribute( // This should have no impact on this test.
                telephoneNumber["&id"],
                [telephoneNumber.encoderFor["&Type"]!("+1 234 456 7890", DER)],
                [],
            ),
            new Attribute(
                pseudonym["&id"],
                [pseudonym.encoderFor["&Type"]!({ printableString: "Apple" }, DER)],
                [],
            ),
        ];
        const attributesMap = groupByOID(attributes, (a) => a.type_);
        const indexer = (_: AttributeType, v: ASN1Element) => v.printableString;
        const getEqualityMatcher = (): EqualityMatcher => printableMatcher;
        const valueMappings: AttributeMappings = [
            {
                typeValueMappings: new AttributeMappings_Item_typeValueMappings(
                    new AttributeTypeAndValue(
                        commonName["&id"],
                        commonName.encoderFor["&Type"]!({ printableString: "St. Augustine" }, DER),
                    ),
                    new AttributeTypeAndValue(
                        localityName["&id"],
                        localityName.encoderFor["&Type"]!({ printableString: "Saint Augustine" }, DER),
                    ),
                ),
            },
            { // Totally unused one just to make sure it works.
                typeValueMappings: new AttributeMappings_Item_typeValueMappings(
                    new AttributeTypeAndValue(
                        organizationName["&id"],
                        organizationName.encoderFor["&Type"]!({ printableString: "Apple, Inc." }, DER),
                    ),
                    new AttributeTypeAndValue(
                        dmdName["&id"],
                        dmdName.encoderFor["&Type"]!({ printableString: "APPLE DMD" }, DER),
                    ),
                ),
            },
            {
                typeValueMappings: new AttributeMappings_Item_typeValueMappings(
                    new AttributeTypeAndValue(
                        organizationIdentifier["&id"],
                        organizationIdentifier.encoderFor["&Type"]!({ printableString: "NYSE:AAPL" }, DER),
                    ),
                    new AttributeTypeAndValue(
                        pseudonym["&id"],
                        pseudonym.encoderFor["&Type"]!({ printableString: "Apple" }, DER),
                    ),
                ),
            },
            {
                typeValueMappings: new AttributeMappings_Item_typeValueMappings(
                    new AttributeTypeAndValue(
                        commonName["&id"],
                        commonName.encoderFor["&Type"]!({ printableString: "St. Augustine 2" }, DER),
                    ),
                    new AttributeTypeAndValue(
                        localityName["&id"],
                        localityName.encoderFor["&Type"]!({ printableString: "Saint Augustine 2" }, DER),
                    ),
                ),
            },
            { // Totally unused one just to make sure it works.
                typeValueMappings: new AttributeMappings_Item_typeValueMappings(
                    new AttributeTypeAndValue(
                        organizationName["&id"],
                        organizationName.encoderFor["&Type"]!({ printableString: "Apple, Inc. 2" }, DER),
                    ),
                    new AttributeTypeAndValue(
                        dmdName["&id"],
                        dmdName.encoderFor["&Type"]!({ printableString: "APPLE DMD 2" }, DER),
                    ),
                ),
            },
            {
                typeValueMappings: new AttributeMappings_Item_typeValueMappings(
                    new AttributeTypeAndValue(
                        organizationIdentifier["&id"],
                        organizationIdentifier.encoderFor["&Type"]!({ printableString: "NYSE:AAPL 2" }, DER),
                    ),
                    new AttributeTypeAndValue(
                        pseudonym["&id"],
                        pseudonym.encoderFor["&Type"]!({ printableString: "Apple 2" }, DER),
                    ),
                ),
            },
        ];

        const remoteToLocalResult = applyMappingsToAttributes(
            attributesMap,
            valueMappings,
            indexer,
            getEqualityMatcher,
            true,
        );
        const remoteToLocalResults = Array.from(remoteToLocalResult);
        expect(remoteToLocalResults).to.have.length(1);
        expect(remoteToLocalResults[0].type_.toString()).to.equal(organizationIdentifier["&id"].toString());
        expect(remoteToLocalResults[0].values).to.have.length(1);
        expect(remoteToLocalResults[0].values[0].printableString).to.equal("NYSE:AAPL");

        const localToRemoteResult = applyMappingsToAttributes(
            attributesMap,
            valueMappings,
            indexer,
            getEqualityMatcher,
            false,
        );
        const localToRemoteResults = Array.from(localToRemoteResult);
        expect(localToRemoteResults).to.have.length(1);
        expect(localToRemoteResults[0].type_.toString()).to.equal(localityName["&id"].toString());
        expect(localToRemoteResults[0].values).to.have.length(1);
        expect(localToRemoteResults[0].values[0].printableString).to.equal("Saint Augustine");
    });

});
