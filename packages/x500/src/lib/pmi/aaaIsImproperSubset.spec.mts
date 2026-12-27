import {
    ASN1Construction,
    ASN1TagClass,
    DERElement,
    ObjectIdentifier,
    type ASN1Element,
} from "@wildboar/asn1";
import { DER, _encodeInteger, _encodeUTF8String } from "@wildboar/asn1/functional";
import {
    Attribute,
    AttributeTypeAndValue,
    Attribute_valuesWithContext_Item,
    Context,
} from "@wildboar/pki-stub";
import { AllowedAttributeAssignments_Item } from "../modules/AttributeCertificateDefinitions/AllowedAttributeAssignments-Item.ta.mjs";
import type { Matcher } from "../types/matching.mjs";
import {
    aaaIsImproperSubset,
    checkAttributeAssignments,
    checkIfAllValuesAreAllowed,
    type AAASubsetFailureReason,
    type AAASubsetResult,
} from "./aaaIsImproperSubset.mjs";
import { type AllowedAttributeAssignments } from "../modules/AttributeCertificateDefinitions/AllowedAttributeAssignments.ta.mjs";
import { commonName } from "../modules/SelectedAttributeTypes/commonName.oa.mjs";
import { surname } from "../modules/SelectedAttributeTypes/surname.oa.mjs";
import { telephoneNumber } from "../modules/SelectedAttributeTypes/telephoneNumber.oa.mjs";
import { serialNumber } from "../modules/SelectedAttributeTypes/serialNumber.oa.mjs";
import { languageContext } from "../modules/SelectedAttributeTypes/languageContext.oa.mjs";
import { localeContext } from "../modules/SelectedAttributeTypes/localeContext.oa.mjs";
import { ldapAttributeOptionContext } from "../modules/SelectedAttributeTypes/ldapAttributeOptionContext.oa.mjs";
import { temporalContext } from "../modules/SelectedAttributeTypes/temporalContext.oa.mjs";
import { localityName } from "../modules/SelectedAttributeTypes/localityName.oa.mjs";
import { facsimileTelephoneNumber } from "../modules/SelectedAttributeTypes/facsimileTelephoneNumber.oa.mjs";
import { TimeSpecification } from "../modules/SelectedAttributeTypes/TimeSpecification.ta.mjs";
import { TimeSpecification_time_absolute } from "../modules/SelectedAttributeTypes/TimeSpecification-time-absolute.ta.mjs";
import { Period } from "../modules/SelectedAttributeTypes/Period.ta.mjs";
import { DayTime } from "../modules/SelectedAttributeTypes/DayTime.ta.mjs";
import { DayTimeBand } from "../modules/SelectedAttributeTypes/DayTimeBand.ta.mjs";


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

    it("uses the matcher for a small comparison and the indexer for a large one", () => {
        const matcher = vi.fn<Matcher>(() => true);
        const getMatcher = vi.fn(() => matcher);

        expect(checkIfAllValuesAreAllowed(
            new Attribute(nameType, [value("canonical")]),
            new Attribute(nameType, [value("alias")]),
            getMatcher,
        )).toBe(true);
        expect(checkIfAllValuesAreAllowed(
            new Attribute(nameType, [value("canonical"), value("other")]),
            new Attribute(nameType, [value("alias")]),
            getMatcher,
        )).toBe(true);
        expect(checkIfAllValuesAreAllowed(
            new Attribute(nameType, [value("one"), value("two")]),
            new Attribute(nameType, [value("uno"), value("dos")]),
            getMatcher,
        )).toBe(true);
        expect(matcher).toHaveBeenCalled();

        matcher.mockClear();
        const allowed = new Attribute(
            nameType,
            Array.from({ length: 5 }, (_, i) => value(`allowed-${i}`)),
        );
        const presented = new Attribute(
            nameType,
            Array.from({ length: 5 }, (_, i) => value(`presented-${i}`)),
        );
        expect(checkIfAllValuesAreAllowed(allowed, presented, getMatcher)).toBe(false);
        expect(matcher).not.toHaveBeenCalled();
    });

    it("does not let padded presented values switch onto a looser indexer path", () => {
        const allowed = new Attribute(nameType, [value("readOnly"), value("viewer")]);
        const matcher = vi.fn<Matcher>((assertion, stored) => (
            !Array.isArray(assertion)
            && stored instanceof AttributeTypeAndValue
            && assertion.utf8String.toLowerCase() === stored.value.utf8String.toLowerCase()
        ));
        const padded = new Attribute(nameType, [
            value("READONLY"),
            ...Array.from({ length: 9 }, () => value("viewer")),
        ]);

        expect(checkIfAllValuesAreAllowed(
            allowed,
            new Attribute(nameType, [value("READONLY")]),
            () => matcher,
        )).toBe(true);
        expect(matcher).toHaveBeenCalled();

        matcher.mockClear();
        expect(checkIfAllValuesAreAllowed(allowed, padded, () => matcher)).toBe(false);
        expect(matcher).not.toHaveBeenCalled();
    });

    it("does not case-fold values when no indexer is supplied", () => {
        const allowed = new Attribute(nameType, [value("readOnly"), value("viewer")]);
        expect(checkIfAllValuesAreAllowed(
            allowed,
            new Attribute(nameType, [value("READONLY"), value("viewer")]),
        )).toBe(false);
        expect(checkIfAllValuesAreAllowed(
            allowed,
            new Attribute(nameType, [value("readOnly"), value("viewer")]),
        )).toBe(true);
    });

    it("uses a supplied indexer for many-to-many comparisons", () => {
        const allowed = new Attribute(nameType, [value("readOnly"), value("viewer")]);
        const presented = new Attribute(nameType, [value("READONLY"), value("VIEWER")]);
        const indexer = (_type: ObjectIdentifier, el: ASN1Element): string => (
            el.utf8String.toLowerCase()
        );
        expect(checkIfAllValuesAreAllowed(allowed, presented)).toBe(false);
        expect(checkIfAllValuesAreAllowed(allowed, presented, undefined, indexer)).toBe(true);
    });

    it("uses supplied index keys without bypassing context restrictions", () => {
        const allowed = new Attribute(nameType, [value("Viewer")], [withContext("ReadOnly", "en")]);
        const indexer = (_type: ObjectIdentifier, el: ASN1Element): string => el.utf8String.toLowerCase();
        const presented = new Attribute(nameType, [value("VIEWER")], [withContext("READONLY", "en")]);

        expect(checkIfAllValuesAreAllowed(allowed, presented, undefined, indexer)).toBe(true);
        expect(checkIfAllValuesAreAllowed(
            allowed,
            new Attribute(nameType, [value("READONLY")]),
            undefined,
            indexer,
        )).toBe(false);
        expect(checkIfAllValuesAreAllowed(
            allowed,
            new Attribute(nameType, [], [withContext("READONLY", "fr")]),
            undefined,
            indexer,
        )).toBe(false);
        expect(checkIfAllValuesAreAllowed(
            allowed,
            new Attribute(nameType, [], [withContext("VIEWER", "fr")]),
            undefined,
            indexer,
        )).toBe(true);
    });

    it("ignores unindexable allowed values and rejects unindexable presented values", () => {
        const indexer = (_type: ObjectIdentifier, el: ASN1Element): string => {
            if (el.utf8String === "bad") {
                throw new Error("unindexable");
            }
            return el.utf8String;
        };
        const allowed = new Attribute(nameType, [value("bad"), value("good")]);

        expect(checkIfAllValuesAreAllowed(
            allowed, new Attribute(nameType, [value("good")]), undefined, indexer,
        )).toBe(true);
        expect(checkIfAllValuesAreAllowed(
            allowed, new Attribute(nameType, [value("bad")]), undefined, indexer,
        )).toBe(false);
    });

    it("lets a supplied matcher decide whether values of different attribute types are allowed", () => {
        const allowed = new Attribute(surname["&id"], [value("Alice")]);
        const presented = new Attribute(commonName["&id"], [value("Alice")]);
        const matcher = vi.fn<Matcher>((assertion, stored) => (
            !Array.isArray(assertion)
            && stored instanceof AttributeTypeAndValue
            && stored.type_.isEqualTo(surname["&id"])
            && assertion.utf8String === stored.value.utf8String
        ));

        expect(checkIfAllValuesAreAllowed(allowed, presented)).toBe(false);
        expect(checkIfAllValuesAreAllowed(allowed, presented, () => matcher)).toBe(true);
        expect(matcher).toHaveBeenCalled();
    });

    it("treats an empty presented value set as allowed", () => {
        expect(checkIfAllValuesAreAllowed(
            new Attribute(nameType, []),
            new Attribute(nameType, []),
        )).toBe(true);
        expect(checkIfAllValuesAreAllowed(
            new Attribute(nameType, [value("Alice")]),
            new Attribute(nameType, []),
        )).toBe(true);
        expect(checkIfAllValuesAreAllowed(
            new Attribute(nameType, []),
            new Attribute(nameType, [value("Alice")]),
        )).toBe(false);
    });
});

function isSubset(
    superset: AllowedAttributeAssignments,
    subset: AllowedAttributeAssignments,
): boolean {
    return aaaIsImproperSubset(superset, subset).isSubset;
}

function temporalAssignments(
    domain: { dNSName: string },
    spec: TimeSpecification,
): AllowedAttributeAssignments {
    return [
        new AllowedAttributeAssignments_Item([{
            attributeTypeandValues: new Attribute(
                serialNumber["&id"],
                [],
                [
                    new Attribute_valuesWithContext_Item(
                        serialNumber.encoderFor["&Type"]!("12345678901", DER),
                        [
                            new Context(
                                temporalContext["&id"],
                                [temporalContext.encoderFor["&Type"]!(spec, DER)],
                            ),
                        ],
                    ),
                ],
            ),
        }], domain),
    ];
}

function expectFailure(
    result: AAASubsetResult,
    reason: AAASubsetFailureReason,
    holderDomain: AllowedAttributeAssignments_Item["holderDomain"],
): void {
    expect(result).toMatchObject({
        isSubset: false,
        reason,
        holderDomain,
    });
}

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

        expect(isSubset([first], subset)).toBe(false);
        expect(isSubset([second], subset)).toBe(false);
        expect(isSubset([first, second], subset)).toBe(true);
        expect(isSubset([second, first], subset)).toBe(true);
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
            expect(isSubset(superset, subset("en"))).toBe(true);
            expect(isSubset(superset, subset("fr"))).toBe(true);
            expect(isSubset(superset, subset("de"))).toBe(false);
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

        expect(isSubset([unrestricted, contextual], subset)).toBe(true);
        expect(isSubset([contextual, unrestricted], subset)).toBe(true);
    });

    it("returns true for identical sets", () => {
        const superset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item(
                [],
                {
                    dNSName: "example.com",
                },
            ),
        ];
        const subset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item(
                [],
                {
                    dNSName: "example.com",
                },
            ),
        ];
        const result = aaaIsImproperSubset(superset, subset);
        expect(result.isSubset).toBe(true);
    });

    it("returns true for sets for which the superset's holder domain is a prefix", () => {
        const superset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item(
                [],
                {
                    dNSName: "example.com",
                },
            ),
        ];
        const subset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item(
                [],
                {
                    dNSName: "boofus.example.com",
                },
            ),
        ];
        const result = aaaIsImproperSubset(superset, subset);
        expect(result.isSubset).toBe(true);
    });

    it("returns false for sets for which the subsets's holder domain is a prefix", () => {
        const superset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item(
                [],
                {
                    dNSName: "example.com",
                },
            ),
        ];
        const subset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item(
                [],
                {
                    dNSName: "com",
                },
            ),
        ];
        const result = aaaIsImproperSubset(superset, subset);
        expectFailure(result, "noAssignmentsAuthorized", { dNSName: "com" });
    });

    it("returns false for sets that don't even use the same name forms for holder domains", () => {
        const superset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item(
                [],
                {
                    dNSName: "example.com",
                },
            ),
        ];
        const subset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item(
                [],
                {
                    directoryName: {
                        rdnSequence: [],
                    },
                },
            ),
        ];
        const result = aaaIsImproperSubset(superset, subset);
        expectFailure(result, "holderDomainNotCovered", {
            directoryName: {
                rdnSequence: [],
            },
        });
    });

    it("correctly evaluates attribute type-only sets with same holder domains", () => {
        const superset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item(
                [
                    {
                        attributeType: commonName["&id"],
                    },
                    {
                        attributeType: surname["&id"],
                    },
                ],
                {
                    dNSName: "example.com",
                },
            ),
        ];
        const subset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item(
                [
                    {
                        attributeType: surname["&id"],
                    },
                ],
                {
                    dNSName: "example.com",
                },
            ),
        ];
        const result1 = aaaIsImproperSubset(superset, subset);
        expect(result1.isSubset).toBe(true);

        superset[0].attributes.pop();
        const result2 = aaaIsImproperSubset(superset, subset);
        expectFailure(result2, "forbiddenAttributeType", { dNSName: "example.com" });
        if (!result2.isSubset && result2.reason === "forbiddenAttributeType") {
            expect(result2.attributeType.isEqualTo(surname["&id"])).toBe(true);
        }
    });

    it("correctly evaluates attribute value sets with same holder domains", () => {
        const superset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item(
                [
                    {
                        attributeTypeandValues: new Attribute(
                            commonName["&id"],
                            [
                                commonName.encoderFor["&Type"]!({ printableString: "John Doe" }, DER),
                            ],
                        ),
                    },
                    {
                        attributeTypeandValues: new Attribute(
                            surname["&id"],
                            [
                                surname.encoderFor["&Type"]!({ printableString: "Doe" }, DER),
                            ],
                        ),
                    },
                ],
                {
                    dNSName: "example.com",
                },
            ),
        ];
        const subset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item(
                [
                    {
                        attributeTypeandValues: new Attribute(
                            commonName["&id"],
                            [
                                commonName.encoderFor["&Type"]!({ printableString: "John Doe" }, DER),
                            ],
                        ),
                    },
                ],
                {
                    dNSName: "example.com",
                },
            ),
        ];
        const result1 = aaaIsImproperSubset(superset, subset);
        expect(result1.isSubset).toBe(true);

        superset[0].attributes.pop();
        const result2 = aaaIsImproperSubset(superset, subset);
        expect(result2.isSubset).toBe(true);

        superset[0].attributes.pop();
        const result3 = aaaIsImproperSubset(superset, subset);
        expect(result3.isSubset).toBe(false);
    });

    it("correctly evaluates sets with attribute values with contexts and with same holder domains", () => {
        const superset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item(
                [
                    {
                        attributeTypeandValues: new Attribute(
                            commonName["&id"],
                            [],
                            [
                                new Attribute_valuesWithContext_Item(
                                    commonName.encoderFor["&Type"]!({ printableString: "John Doe" }, DER),
                                    [
                                        new Context(
                                            languageContext["&id"],
                                            [ languageContext.encoderFor["&Type"]!("en", DER) ],
                                        ),
                                    ],
                                ),
                            ],
                        ),
                    },
                    {
                        attributeTypeandValues: new Attribute(
                            surname["&id"],
                            [],
                            [
                                new Attribute_valuesWithContext_Item(
                                    surname.encoderFor["&Type"]!({ printableString: "Doe" }, DER),
                                    [
                                        new Context(
                                            languageContext["&id"],
                                            [ languageContext.encoderFor["&Type"]!("fr", DER) ],
                                        ),
                                    ],
                                ),
                            ],
                        ),
                    },
                    {
                        attributeTypeandValues: new Attribute(
                            surname["&id"],
                            [],
                            [
                                new Attribute_valuesWithContext_Item(
                                    surname.encoderFor["&Type"]!({ printableString: "Doe" }, DER),
                                    [
                                        new Context(
                                            languageContext["&id"],
                                            [ languageContext.encoderFor["&Type"]!("en", DER) ],
                                        ),
                                    ],
                                ),
                            ],
                        ),
                    },
                ],
                {
                    dNSName: "example.com",
                },
            ),
        ];
        const subset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item(
                [
                    {
                        attributeTypeandValues: new Attribute(
                            surname["&id"],
                            [],
                            [
                                new Attribute_valuesWithContext_Item(
                                    surname.encoderFor["&Type"]!({ printableString: "Doe" }, DER),
                                    [
                                        new Context(
                                            languageContext["&id"],
                                            [ languageContext.encoderFor["&Type"]!("en", DER) ],
                                        ),
                                    ],
                                ),
                            ],
                        ),
                    },
                ],
                {
                    dNSName: "example.com",
                },
            ),
        ];
        const result1 = aaaIsImproperSubset(superset, subset);
        expect(result1.isSubset).toBe(true);

        superset[0].attributes.pop();
        const result2 = aaaIsImproperSubset(superset, subset);
        expect(result2.isSubset).toBe(false);

        superset[0].attributes.pop();
        const result3 = aaaIsImproperSubset(superset, subset);
        expect(result3.isSubset).toBe(false);
    });

    it("correctly combines multiple allowed attribute assignments in vertices beneath the holder domain", () => {
        const now = new Date();
        const superset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item(
                [
                    {
                        attributeType: commonName["&id"],
                    },
                    {
                        attributeTypeandValues: new Attribute(
                            surname["&id"],
                            [],
                            [
                                new Attribute_valuesWithContext_Item(
                                    surname.encoderFor["&Type"]!({ printableString: "Doe" }, DER),
                                    [
                                        new Context(
                                            languageContext["&id"],
                                            [ languageContext.encoderFor["&Type"]!("fr", DER) ],
                                        ),
                                    ],
                                ),
                            ],
                        ),
                    },
                    {
                        attributeTypeandValues: new Attribute(
                            surname["&id"],
                            [],
                            [
                                new Attribute_valuesWithContext_Item(
                                    surname.encoderFor["&Type"]!({ printableString: "Doe" }, DER),
                                    [
                                        new Context(
                                            languageContext["&id"],
                                            [ languageContext.encoderFor["&Type"]!("en", DER) ],
                                        ),
                                    ],
                                ),
                            ],
                        ),
                    },
                ],
                {
                    registeredID: ObjectIdentifier.fromString("1.2.3"),
                },
            ),
            new AllowedAttributeAssignments_Item(
                [
                    {
                        attributeTypeandValues: new Attribute(
                            telephoneNumber["&id"],
                            [],
                            [
                                new Attribute_valuesWithContext_Item(
                                    telephoneNumber.encoderFor["&Type"]!("+1 234 567 8901", DER),
                                    [
                                        new Context(
                                            localeContext["&id"],
                                            [ localeContext.encoderFor["&Type"]!({
                                                localeID1: ObjectIdentifier.fromString("1.2.3.4.5.6.7.8"),
                                            }, DER) ],
                                        ),
                                    ],
                                ),
                            ],
                        ),
                    },
                ],
                {
                    registeredID: ObjectIdentifier.fromString("1.2.3.4.5"),
                },
            ),
            new AllowedAttributeAssignments_Item(
                [
                    {
                        attributeTypeandValues: new Attribute(
                            serialNumber["&id"],
                            [],
                            [
                                new Attribute_valuesWithContext_Item(
                                    serialNumber.encoderFor["&Type"]!("12345678901", DER),
                                    [
                                        new Context(
                                            languageContext["&id"],
                                            [
                                                languageContext.encoderFor["&Type"]!("en", DER),
                                                languageContext.encoderFor["&Type"]!("de", DER),
                                                languageContext.encoderFor["&Type"]!("fr", DER),
                                            ],
                                        ),
                                        new Context(
                                            temporalContext["&id"],
                                            [ temporalContext.encoderFor["&Type"]!(new TimeSpecification(
                                                {
                                                    absolute: new TimeSpecification_time_absolute(now),
                                                },
                                                false,
                                            ), DER) ],
                                        ),
                                    ],
                                ),
                            ],
                        ),
                    },
                ],
                {
                    registeredID: ObjectIdentifier.fromString("1.2.3.4.5.6.7"),
                },
            ),
            new AllowedAttributeAssignments_Item(
                [
                    {
                        attributeTypeandValues: new Attribute(
                            serialNumber["&id"],
                            [serialNumber.encoderFor["&Type"]!("555", DER)],
                        ),
                    },
                ],
                {
                    registeredID: ObjectIdentifier.fromString("1.2.3.4.5.6"),
                },
            ),
            // This value should not apply because it is for a totally different holder domain.
            new AllowedAttributeAssignments_Item(
                [
                    {
                        attributeTypeandValues: new Attribute(
                            serialNumber["&id"],
                            [serialNumber.encoderFor["&Type"]!("444", DER)],
                        ),
                    },
                ],
                {
                    registeredID: ObjectIdentifier.fromString("2.2.3.4.5.6.7"),
                },
            ),
        ];
        const subset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item(
                [],
                {
                    registeredID: ObjectIdentifier.fromString("1.2.3.4.5.6.7.8"),
                },
            ),
        ];

        {
            const result = aaaIsImproperSubset(superset, subset);
            expect(result.isSubset).toBe(true);
        }

        {
            subset[0].attributes.push({
                attributeType: commonName["&id"],
            });
            const result = aaaIsImproperSubset(superset, subset);
            expect(result.isSubset).toBe(true);
        }

        {
            subset[0].attributes.push({
                attributeType: localityName["&id"],
            });
            const result = aaaIsImproperSubset(superset, subset);
            expect(result.isSubset).toBe(false);
            subset[0].attributes.pop();
        }

        {
            subset[0].attributes.push({
                attributeTypeandValues: new Attribute(
                    serialNumber["&id"],
                    [serialNumber.encoderFor["&Type"]!("555", DER)],
                ),
            });
            const result = aaaIsImproperSubset(superset, subset);
            expect(result.isSubset).toBe(true);
            // subset[0].attributes.pop();
        }

        {
            // This should not cause the result to change.
            subset.push(new AllowedAttributeAssignments_Item(
                [],
                {
                    registeredID: ObjectIdentifier.fromString("1.2.3.4.5.6.7.8"),
                },
            ));
            const result = aaaIsImproperSubset(superset, subset);
            expect(result.isSubset).toBe(true);
        }

        {
            // This should cause failure.
            subset.push(new AllowedAttributeAssignments_Item(
                [
                    {
                        attributeType: facsimileTelephoneNumber["&id"],
                    }
                ],
                {
                    registeredID: ObjectIdentifier.fromString("1.2.3.4.5.6.7.8"),
                },
            ));
            const result = aaaIsImproperSubset(superset, subset);
            expect(result.isSubset).toBe(false);
            subset.pop();
        }

        { // This should be allowed: explicitly allowed value.
            subset[0].attributes.push(
                {
                    attributeTypeandValues: new Attribute(
                        telephoneNumber["&id"],
                        [],
                        [
                            new Attribute_valuesWithContext_Item(
                                telephoneNumber.encoderFor["&Type"]!("+1 234 567 8901", DER),
                                [
                                    new Context(
                                        localeContext["&id"],
                                        [ localeContext.encoderFor["&Type"]!({
                                            localeID1: ObjectIdentifier.fromString("1.2.3.4.5.6.7.8"),
                                        }, DER) ],
                                    ),
                                ],
                            ),
                        ],
                    ),
                },
            );
            const result = aaaIsImproperSubset(superset, subset);
            expect(result.isSubset).toBe(true);
            // subset[0].attributes.pop();
        }

        { // This should be forbidden: explicitly allowed value, but extra contexts
            subset[0].attributes.push(
                {
                    attributeTypeandValues: new Attribute(
                        telephoneNumber["&id"],
                        [],
                        [
                            new Attribute_valuesWithContext_Item(
                                telephoneNumber.encoderFor["&Type"]!("+1 234 567 8901", DER),
                                [
                                    new Context(
                                        localeContext["&id"],
                                        [ localeContext.encoderFor["&Type"]!({
                                            localeID1: ObjectIdentifier.fromString("1.2.3.4.5.6.7.8"),
                                        }, DER) ],
                                    ),
                                    new Context(
                                        localeContext["&id"],
                                        [ localeContext.encoderFor["&Type"]!({
                                            localeID1: ObjectIdentifier.fromString("1.2.3.4.5.6.7.9"),
                                        }, DER) ],
                                    ),
                                ],
                            ),
                        ],
                    ),
                },
            );
            const result = aaaIsImproperSubset(superset, subset);
            expect(result.isSubset).toBe(false);
            subset[0].attributes.pop();
        }

        {
            const langContextList = [
                languageContext.encoderFor["&Type"]!("en", DER),
                languageContext.encoderFor["&Type"]!("de", DER),
                languageContext.encoderFor["&Type"]!("fr", DER),
            ];

            subset[0].attributes.push(
                {
                    attributeTypeandValues: new Attribute(
                        serialNumber["&id"],
                        [],
                        [
                            new Attribute_valuesWithContext_Item(
                                serialNumber.encoderFor["&Type"]!("12345678901", DER),
                                [
                                    new Context(
                                        languageContext["&id"],
                                        langContextList,
                                    ),
                                    new Context(
                                        temporalContext["&id"],
                                        [ temporalContext.encoderFor["&Type"]!(new TimeSpecification(
                                            {
                                                absolute: new TimeSpecification_time_absolute(now),
                                            },
                                            false,
                                        ), DER) ],
                                    ),
                                ],
                            ),
                        ],
                    ),
                },
            );

            {
                const result = aaaIsImproperSubset(superset, subset);
                expect(result.isSubset).toBe(true);
            }

            const lang1 = langContextList.shift();
            {
                const result = aaaIsImproperSubset(superset, subset);
                expect(result.isSubset).toBe(false);
            }

            langContextList.push(lang1!);
            {
                const result = aaaIsImproperSubset(superset, subset);
                expect(result.isSubset).toBe(true);
            }
            
            // subset[0].attributes.pop();
        }
    });

    it("reports an invalid holder domain instead of returning undefined", () => {
        const malformed = { dNSName: "not a domain" };
        const valid = { dNSName: "example.com" };
        const empty = new AllowedAttributeAssignments_Item([], valid);

        expectFailure(
            aaaIsImproperSubset(
                [new AllowedAttributeAssignments_Item([], malformed)],
                [empty],
            ),
            "invalidHolderDomain",
            malformed,
        );
        expectFailure(
            aaaIsImproperSubset(
                [empty],
                [new AllowedAttributeAssignments_Item([], { rfc822Name: "user@example.com" })],
            ),
            "invalidHolderDomain",
            { rfc822Name: "user@example.com" },
        );
    });

    it("reports forbidden attribute values when the type is allowed but a value is not", () => {
        const domain = { dNSName: "example.com" };
        const superset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item(
                [{
                    attributeTypeandValues: new Attribute(
                        commonName["&id"],
                        [commonName.encoderFor["&Type"]!({ printableString: "Alice" }, DER)],
                    ),
                }],
                domain,
            ),
        ];
        const subset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item(
                [{
                    attributeTypeandValues: new Attribute(
                        commonName["&id"],
                        [commonName.encoderFor["&Type"]!({ printableString: "Bob" }, DER)],
                    ),
                }],
                domain,
            ),
        ];
        const result = aaaIsImproperSubset(superset, subset);
        expectFailure(result, "forbiddenAttributeValues", domain);
        if (!result.isSubset && result.reason === "forbiddenAttributeValues") {
            expect(result.attributeType.isEqualTo(commonName["&id"])).toBe(true);
        }
    });

    it("uses the matcher for a small value comparison and the indexer for a large one", () => {
        const domain = { dNSName: "example.com" };
        const matcher = vi.fn<Matcher>((assertion, stored) => (
            !Array.isArray(assertion)
            && stored instanceof AttributeTypeAndValue
            && assertion.utf8String === "alias"
            && stored.value.utf8String === "canonical"
        ));
        const oneToOneSuperset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item([{
                attributeTypeandValues: new Attribute(valueType, [value("canonical")]),
            }], domain),
        ];
        const oneToOneSubset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item([{
                attributeTypeandValues: new Attribute(valueType, [value("alias")]),
            }], domain),
        ];
        expect(aaaIsImproperSubset(oneToOneSuperset, oneToOneSubset).isSubset).toBe(false);
        expect(aaaIsImproperSubset(oneToOneSuperset, oneToOneSubset, () => matcher).isSubset).toBe(true);
        expect(matcher).toHaveBeenCalledOnce();
        expect(checkAttributeAssignments(
            oneToOneSuperset[0].attributes,
            [new Attribute(valueType, [value("alias")])],
            () => matcher,
        )).toBe(true);

        matcher.mockClear();
        const manySuperset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item([{
                attributeTypeandValues: new Attribute(valueType, [value("canonical"), value("other")]),
            }], domain),
        ];
        expect(aaaIsImproperSubset(manySuperset, oneToOneSubset, () => matcher).isSubset).toBe(true);
        expect(matcher).toHaveBeenCalled();

        matcher.mockClear();
        const largeSuperset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item([{
                attributeTypeandValues: new Attribute(
                    valueType,
                    Array.from({ length: 5 }, (_, i) => value(`canonical-${i}`)),
                ),
            }], domain),
        ];
        const largeSubset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item([{
                attributeTypeandValues: new Attribute(
                    valueType,
                    Array.from({ length: 5 }, () => value("alias")),
                ),
            }], domain),
        ];
        expect(aaaIsImproperSubset(largeSuperset, largeSubset, () => matcher).isSubset).toBe(false);
        expect(matcher).not.toHaveBeenCalled();

        const indexer = (_type: ObjectIdentifier, el: ASN1Element): string => el.utf8String.toLowerCase();
        const caseSuperset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item([{
                attributeTypeandValues: new Attribute(valueType, [value("ReadOnly"), value("Viewer")]),
            }], domain),
        ];
        const caseSubset: AllowedAttributeAssignments = [
            new AllowedAttributeAssignments_Item([{
                attributeTypeandValues: new Attribute(valueType, [value("READONLY"), value("VIEWER")]),
            }], domain),
        ];
        expect(aaaIsImproperSubset(caseSuperset, caseSubset).isSubset).toBe(false);
        expect(aaaIsImproperSubset(caseSuperset, caseSubset, undefined, indexer).isSubset).toBe(true);
        expect(checkAttributeAssignments(
            caseSuperset[0].attributes,
            [new Attribute(valueType, [value("READONLY"), value("VIEWER")])],
        )).toBe(false);
        expect(checkAttributeAssignments(
            caseSuperset[0].attributes,
            [new Attribute(valueType, [value("READONLY"), value("VIEWER")])],
            undefined,
            indexer,
        )).toBe(true);
    });

    it("treats absolute temporalContext times as equal after UTC adjustment", () => {
        const domain = { dNSName: "example.com" };
        const utc = temporalAssignments(domain, new TimeSpecification(
            {
                absolute: new TimeSpecification_time_absolute(
                    new Date("2026-12-25T10:00:00.000Z"),
                    new Date("2026-12-25T17:00:00.000Z"),
                ),
            },
            false,
            0,
        ));
        const plusFive = temporalAssignments(domain, new TimeSpecification(
            {
                absolute: new TimeSpecification_time_absolute(
                    new Date("2026-12-25T15:00:00.000Z"),
                    new Date("2026-12-25T22:00:00.000Z"),
                ),
            },
            false,
            5,
        ));
        expect(aaaIsImproperSubset(utc, plusFive).isSubset).toBe(true);
        expect(aaaIsImproperSubset(plusFive, utc).isSubset).toBe(true);
    });

    it("does not treat an absent temporalContext timeZone as UTC", () => {
        const domain = { dNSName: "example.com" };
        const hours = new Period([
            new DayTimeBand(new DayTime(9), new DayTime(17)),
        ]);
        const local = temporalAssignments(domain, new TimeSpecification(
            { periodic: [hours] },
            false,
        ));
        const utc = temporalAssignments(domain, new TimeSpecification(
            { periodic: [hours] },
            false,
            0,
        ));
        expect(aaaIsImproperSubset(local, local).isSubset).toBe(true);
        expect(aaaIsImproperSubset(utc, utc).isSubset).toBe(true);
        expectFailure(aaaIsImproperSubset(local, utc), "forbiddenAttributeValues", domain);
        expectFailure(aaaIsImproperSubset(utc, local), "forbiddenAttributeValues", domain);
    });

    it("treats duplicate equivalent Periods as the same temporalContext SET", () => {
        const domain = { dNSName: "example.com" };
        const hours = new Period([
            new DayTimeBand(new DayTime(9), new DayTime(17)),
        ]);
        const once = temporalAssignments(domain, new TimeSpecification(
            { periodic: [hours] },
            false,
            0,
        ));
        const twice = temporalAssignments(domain, new TimeSpecification(
            { periodic: [hours, hours] },
            false,
            0,
        ));
        expect(aaaIsImproperSubset(once, twice).isSubset).toBe(true);
        expect(aaaIsImproperSubset(twice, once).isSubset).toBe(true);
    });

    it("rejects a temporalContext whose unrecognized extensions differ", () => {
        const domain = { dNSName: "example.com" };
        const hours = new Period([
            new DayTimeBand(new DayTime(9), new DayTime(17)),
        ]);
        const extension = (payload: number): DERElement => new DERElement(
            ASN1TagClass.context,
            ASN1Construction.primitive,
            0,
            Uint8Array.of(payload),
        );
        const allowed = temporalAssignments(domain, new TimeSpecification(
            { periodic: [hours] },
            false,
            0,
            [extension(1)],
        ));
        const presented = temporalAssignments(domain, new TimeSpecification(
            { periodic: [hours] },
            false,
            0,
            [extension(2)],
        ));
        expect(aaaIsImproperSubset(allowed, allowed).isSubset).toBe(true);
        expectFailure(
            aaaIsImproperSubset(allowed, presented),
            "forbiddenAttributeValues",
            domain,
        );
    });

    it("returns false instead of throwing on a malformed attribute value", () => {
        const malformed = new DERElement(
            ASN1TagClass.universal,
            ASN1Construction.primitive,
            1,
            Uint8Array.of(0x00, 0x00),
        );
        expect(checkIfAllValuesAreAllowed(
            new Attribute(nameType, [value("Alice")]),
            new Attribute(nameType, [malformed]),
        )).toBe(false);
    });

    it("returns false instead of throwing on a malformed languageContext value", () => {
        const allowed = new Attribute(nameType, [], [
            new Attribute_valuesWithContext_Item(
                value("Alice"),
                [new Context(
                    languageContext["&id"],
                    [languageContext.encoderFor["&Type"]!("en", DER)],
                )],
            ),
        ]);
        const presented = new Attribute(nameType, [], [
            new Attribute_valuesWithContext_Item(
                value("Alice"),
                [new Context(
                    languageContext["&id"],
                    [_encodeInteger(123, DER)],
                )],
            ),
        ]);
        expect(checkIfAllValuesAreAllowed(allowed, presented)).toBe(false);
    });

    it("returns false instead of throwing on an out-of-range temporalContext timeZone", () => {
        const allowed = new Attribute(serialNumber["&id"], [], [
            new Attribute_valuesWithContext_Item(
                serialNumber.encoderFor["&Type"]!("12345678901", DER),
                [new Context(
                    temporalContext["&id"],
                    [temporalContext.encoderFor["&Type"]!(new TimeSpecification(
                        { absolute: new TimeSpecification_time_absolute(new Date("2026-12-25T10:00:00.000Z")) },
                        false,
                        0,
                    ), DER)],
                )],
            ),
        ]);
        const presented = new Attribute(serialNumber["&id"], [], [
            new Attribute_valuesWithContext_Item(
                serialNumber.encoderFor["&Type"]!("12345678901", DER),
                [new Context(
                    temporalContext["&id"],
                    [temporalContext.encoderFor["&Type"]!(new TimeSpecification(
                        { absolute: new TimeSpecification_time_absolute(new Date("2026-12-25T10:00:00.000Z")) },
                        false,
                        1e15,
                    ), DER)],
                )],
            ),
        ]);
        expect(checkIfAllValuesAreAllowed(allowed, presented)).toBe(false);
    });

    it("reports an invalid holder domain for a malformed directoryName", () => {
        const malformed = new DERElement(
            ASN1TagClass.universal,
            ASN1Construction.primitive,
            1,
            Uint8Array.of(0x00, 0x00),
        );
        const holderDomain = {
            directoryName: {
                rdnSequence: [[
                    new AttributeTypeAndValue(commonName["&id"], malformed),
                ]],
            },
        };
        expectFailure(
            aaaIsImproperSubset(
                [new AllowedAttributeAssignments_Item([], { dNSName: "example.com" })],
                [new AllowedAttributeAssignments_Item([], holderDomain)],
            ),
            "invalidHolderDomain",
            holderDomain,
        );
    });

    it("keeps a type-wide grant when another allowance names specific values of the same type", () => {
        const guest = new Attribute(commonName["&id"], [value("Guest")]);
        const parent = new AllowedAttributeAssignments_Item(
            [{ attributeTypeandValues: guest }],
            { dNSName: "example.com" },
        );
        const child = new AllowedAttributeAssignments_Item(
            [{ attributeType: commonName["&id"] }],
            { dNSName: "eng.example.com" },
        );
        const childTypeWide = [new AllowedAttributeAssignments_Item(
            [{ attributeType: commonName["&id"] }],
            { dNSName: "eng.example.com" },
        )];
        const childOtherValue = [new AllowedAttributeAssignments_Item(
            [{ attributeTypeandValues: new Attribute(commonName["&id"], [value("Alice")]) }],
            { dNSName: "eng.example.com" },
        )];

        expect(aaaIsImproperSubset([parent, child], childTypeWide).isSubset).toBe(true);
        expect(aaaIsImproperSubset([child, parent], childTypeWide).isSubset).toBe(true);
        expect(aaaIsImproperSubset([parent, child], childOtherValue).isSubset).toBe(true);
        expect(aaaIsImproperSubset(
            [
                new AllowedAttributeAssignments_Item(
                    [{ attributeType: commonName["&id"] }],
                    { dNSName: "example.com" },
                ),
                new AllowedAttributeAssignments_Item(
                    [{ attributeTypeandValues: guest }],
                    { dNSName: "eng.example.com" },
                ),
            ],
            childTypeWide,
        ).isSubset).toBe(true);
        expect(aaaIsImproperSubset(
            [new AllowedAttributeAssignments_Item(
                [
                    { attributeTypeandValues: guest },
                    { attributeType: commonName["&id"] },
                ],
                { dNSName: "eng.example.com" },
            )],
            childTypeWide,
        ).isSubset).toBe(true);
        expect(checkAttributeAssignments(
            [
                { attributeTypeandValues: guest },
                { attributeType: commonName["&id"] },
            ],
            [new Attribute(commonName["&id"], [value("Alice")])],
        )).toBe(true);
    });

    it("still restricts a type to listed values when no type-wide grant exists", () => {
        const domain = { dNSName: "example.com" };
        const guestOnly = [new AllowedAttributeAssignments_Item(
            [{ attributeTypeandValues: new Attribute(commonName["&id"], [value("Guest")]) }],
            domain,
        )];
        expectFailure(
            aaaIsImproperSubset(
                guestOnly,
                [new AllowedAttributeAssignments_Item(
                    [{ attributeType: commonName["&id"] }],
                    domain,
                )],
            ),
            "forbiddenAttributeType",
            domain,
        );
        expectFailure(
            aaaIsImproperSubset(
                guestOnly,
                [new AllowedAttributeAssignments_Item(
                    [{ attributeTypeandValues: new Attribute(commonName["&id"], [value("Alice")]) }],
                    domain,
                )],
            ),
            "forbiddenAttributeValues",
            domain,
        );
    });

    it("treats an empty attribute assignment as a subset of itself", () => {
        const item = new AllowedAttributeAssignments_Item(
            [{ attributeTypeandValues: new Attribute(commonName["&id"], []) }],
            { dNSName: "example.com" },
        );
        expect(aaaIsImproperSubset([item], [item]).isSubset).toBe(true);
    });

    it("does not treat ldapAttributeOptionContext lists as equal when a semicolon is inside one option", () => {
        const encodeOptions = (options: string[]) => (
            ldapAttributeOptionContext.encoderFor["&Type"]!(options, DER)
        );
        const assignments = (options: string[]) => [
            new AllowedAttributeAssignments_Item([{
                attributeTypeandValues: new Attribute(commonName["&id"], [], [
                    new Attribute_valuesWithContext_Item(
                        value("Alice"),
                        [new Context(ldapAttributeOptionContext["&id"], [encodeOptions(options)])],
                    ),
                ]),
            }], { dNSName: "example.com" }),
        ];
        const allowed = assignments(["lang-en", "binary"]);
        expect(aaaIsImproperSubset(allowed, assignments(["BINARY", "lang-en"])).isSubset).toBe(true);
        expectFailure(
            aaaIsImproperSubset(allowed, assignments(["binary;lang-en"])),
            "forbiddenAttributeValues",
            { dNSName: "example.com" },
        );
    });

});
