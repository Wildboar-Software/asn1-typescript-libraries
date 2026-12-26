import { ObjectIdentifier, type OBJECT_IDENTIFIER } from "@wildboar/asn1";
import { top } from "../modules/InformationFramework/top.oa.mjs";
import {
    ObjectClassKind_structural,
    ObjectClassKind_abstract,
    ObjectClassKind_auxiliary,
} from "../modules/InformationFramework/ObjectClassKind.ta.mjs";
import { determineStructuralObjectClass } from "./determineStructuralObjectClass.mjs";
import { person } from "../modules/SelectedObjectClasses/person.oa.mjs";
import { organizationalPerson } from "../modules/SelectedObjectClasses/organizationalPerson.oa.mjs";
import { strongAuthenticationUser } from "../modules/SelectedObjectClasses/strongAuthenticationUser.oa.mjs";
import { parent } from "../modules/InformationFramework/parent.oa.mjs";

const id_oc_organism = ObjectIdentifier.fromString("2.5.400.100");
const id_oc_inetOrgPerson = ObjectIdentifier.fromString("2.16.840.1.113730.3.2.2");

describe("determineStructuralObjectClass", () => {
    it("returns the structural object class of an entry in the simplest case", () => {
        const objectClasses: OBJECT_IDENTIFIER[] = [
            top["&id"],
            person["&id"],
            organizationalPerson["&id"],
        ];
        const getKind = (objectClass: OBJECT_IDENTIFIER) => ObjectClassKind_structural;
        const getAncestorClasses = (objectClass: OBJECT_IDENTIFIER) => {
            switch (objectClass.toString()) {
            case person["&id"].toString():
                return [top["&id"]].values();
            case organizationalPerson["&id"].toString():
                return [top["&id"], person["&id"]].values();
            default:
                return [].values();
            }
        };
        const structuralObjectClass1 = determineStructuralObjectClass(objectClasses.values(), getAncestorClasses, getKind);
        expect(structuralObjectClass1.toString()).toBe(organizationalPerson["&id"].toString());

        objectClasses.pop();
        const structuralObjectClass2 = determineStructuralObjectClass(objectClasses.values(), getAncestorClasses, getKind);
        expect(structuralObjectClass2.toString()).toBe(person["&id"].toString());
    });

    it("returns the structural object class of an entry with an auxiliary object classes", () => {
        const objectClasses: OBJECT_IDENTIFIER[] = [
            top["&id"],
            person["&id"],
            strongAuthenticationUser["&id"],
            parent["&id"],
            organizationalPerson["&id"],
        ];
        const getKind = (objectClass: OBJECT_IDENTIFIER) => {
            if (objectClass.isEqualTo(strongAuthenticationUser["&id"])) {
                return ObjectClassKind_auxiliary;
            }
            if (
                objectClass.isEqualTo(top["&id"])
                || objectClass.isEqualTo(parent["&id"])
            ) {
                return ObjectClassKind_abstract;
            }
            return ObjectClassKind_structural;
        };
        const getAncestorClasses = (objectClass: OBJECT_IDENTIFIER) => {
            switch (objectClass.toString()) {
            case strongAuthenticationUser["&id"].toString():
                return [].values();
            case person["&id"].toString():
                return [top["&id"]].values();
            case organizationalPerson["&id"].toString():
                return [top["&id"], person["&id"]].values();
            case parent["&id"].toString():
                return [].values();
            default:
                return [].values();
            }
        };
        const structuralObjectClass1 = determineStructuralObjectClass(objectClasses.values(), getAncestorClasses, getKind);
        expect(structuralObjectClass1.toString()).toBe(organizationalPerson["&id"].toString());

        objectClasses.pop();
        const structuralObjectClass2 = determineStructuralObjectClass(objectClasses.values(), getAncestorClasses, getKind);
        expect(structuralObjectClass2.toString()).toBe(person["&id"].toString());
    });

    it("returns the structural object class of an entry with an abstract object classes in its structural chain", () => {
        const objectClasses: OBJECT_IDENTIFIER[] = [
            top["&id"],
            id_oc_organism,
            person["&id"],
            strongAuthenticationUser["&id"],
            parent["&id"],
            organizationalPerson["&id"],
        ];
        const getKind = (objectClass: OBJECT_IDENTIFIER) => {
            if (objectClass.isEqualTo(strongAuthenticationUser["&id"])) {
                return ObjectClassKind_auxiliary;
            }
            if (
                objectClass.isEqualTo(top["&id"])
                || objectClass.isEqualTo(parent["&id"])
                || objectClass.isEqualTo(id_oc_organism)
            ) {
                return ObjectClassKind_abstract;
            }
            return ObjectClassKind_structural;
        };
        const getAncestorClasses = (objectClass: OBJECT_IDENTIFIER) => {
            switch (objectClass.toString()) {
            case strongAuthenticationUser["&id"].toString():
                return [top["&id"]].values();
            case person["&id"].toString():
                return [top["&id"], id_oc_organism].values();
            case organizationalPerson["&id"].toString():
                return [top["&id"], id_oc_organism, person["&id"]].values();
            case parent["&id"].toString():
                return [top["&id"]].values();
            case "2.5.400.100":
                return [top["&id"]].values();
            default:
                return [].values();
            }
        };
        const structuralObjectClass1 = determineStructuralObjectClass(objectClasses.values(), getAncestorClasses, getKind);
        expect(structuralObjectClass1.toString()).toBe(organizationalPerson["&id"].toString());

        objectClasses.pop();
        const structuralObjectClass2 = determineStructuralObjectClass(objectClasses.values(), getAncestorClasses, getKind);
        expect(structuralObjectClass2.toString()).toBe(person["&id"].toString());
    });

    it("returns the most specific structural object class when an intermediate structural class is omitted", () => {
        const objectClasses: OBJECT_IDENTIFIER[] = [
            top["&id"],
            person["&id"],
            id_oc_inetOrgPerson,
        ];
        const getKind = (objectClass: OBJECT_IDENTIFIER) => {
            if (objectClass.isEqualTo(top["&id"])) {
                return ObjectClassKind_abstract;
            }
            return ObjectClassKind_structural;
        };
        const getAncestorClasses = (objectClass: OBJECT_IDENTIFIER) => {
            switch (objectClass.toString()) {
            case person["&id"].toString():
                return [top["&id"]].values();
            case organizationalPerson["&id"].toString():
                return [top["&id"], person["&id"]].values();
            case id_oc_inetOrgPerson.toString():
                return [top["&id"], person["&id"], organizationalPerson["&id"]].values();
            default:
                return [].values();
            }
        };
        const structuralObjectClass = determineStructuralObjectClass(objectClasses.values(), getAncestorClasses, getKind);
        expect(structuralObjectClass.toString()).toBe(id_oc_inetOrgPerson.toString());
    });

    describe("with getObjectClassDepth", () => {
        const depths = new Map<string, number>([
            [person["&id"].toString(), 0],
            [organizationalPerson["&id"].toString(), 1],
            [id_oc_inetOrgPerson.toString(), 2],
            [id_oc_organism.toString(), 0],
        ]);
        const getObjectClassDepth = (objectClass: OBJECT_IDENTIFIER) => depths.get(objectClass.toString());

        it("returns the deepest structural object class in a single ancestor lookup", () => {
            const lookedUpAncestors: string[] = [];
            const objectClasses: OBJECT_IDENTIFIER[] = [
                top["&id"],
                person["&id"],
                organizationalPerson["&id"],
            ];
            const getKind = (objectClass: OBJECT_IDENTIFIER) => {
                if (objectClass.isEqualTo(top["&id"])) {
                    return ObjectClassKind_abstract;
                }
                return ObjectClassKind_structural;
            };
            const getAncestorClasses = (objectClass: OBJECT_IDENTIFIER) => {
                lookedUpAncestors.push(objectClass.toString());
                switch (objectClass.toString()) {
                case person["&id"].toString():
                    return [top["&id"]].values();
                case organizationalPerson["&id"].toString():
                    return [top["&id"], person["&id"]].values();
                default:
                    return [].values();
                }
            };
            const structuralObjectClass = determineStructuralObjectClass(
                objectClasses.values(),
                getAncestorClasses,
                getKind,
                getObjectClassDepth,
            );
            expect(structuralObjectClass.toString()).toBe(organizationalPerson["&id"].toString());
            expect(lookedUpAncestors).toEqual([organizationalPerson["&id"].toString()]);
        });

        it("ignores auxiliary and abstract object classes when choosing the deepest structural class", () => {
            const objectClasses: OBJECT_IDENTIFIER[] = [
                top["&id"],
                person["&id"],
                strongAuthenticationUser["&id"],
                parent["&id"],
                organizationalPerson["&id"],
            ];
            const getKind = (objectClass: OBJECT_IDENTIFIER) => {
                if (objectClass.isEqualTo(strongAuthenticationUser["&id"])) {
                    return ObjectClassKind_auxiliary;
                }
                if (
                    objectClass.isEqualTo(top["&id"])
                    || objectClass.isEqualTo(parent["&id"])
                ) {
                    return ObjectClassKind_abstract;
                }
                return ObjectClassKind_structural;
            };
            const getAncestorClasses = (objectClass: OBJECT_IDENTIFIER) => {
                switch (objectClass.toString()) {
                case organizationalPerson["&id"].toString():
                    return [top["&id"], person["&id"]].values();
                default:
                    return [].values();
                }
            };
            const structuralObjectClass = determineStructuralObjectClass(
                objectClasses.values(),
                getAncestorClasses,
                getKind,
                getObjectClassDepth,
            );
            expect(structuralObjectClass.toString()).toBe(organizationalPerson["&id"].toString());
        });

        it("accepts an abstract class in the structural chain", () => {
            const objectClasses: OBJECT_IDENTIFIER[] = [
                top["&id"],
                id_oc_organism,
                person["&id"],
                organizationalPerson["&id"],
            ];
            const getKind = (objectClass: OBJECT_IDENTIFIER) => {
                if (
                    objectClass.isEqualTo(top["&id"])
                    || objectClass.isEqualTo(id_oc_organism)
                ) {
                    return ObjectClassKind_abstract;
                }
                return ObjectClassKind_structural;
            };
            const getAncestorClasses = (objectClass: OBJECT_IDENTIFIER) => {
                switch (objectClass.toString()) {
                case organizationalPerson["&id"].toString():
                    return [top["&id"], id_oc_organism, person["&id"]].values();
                default:
                    return [].values();
                }
            };
            const depthsWithOrganism = new Map<string, number>([
                [id_oc_organism.toString(), 0],
                [person["&id"].toString(), 1],
                [organizationalPerson["&id"].toString(), 2],
            ]);
            const structuralObjectClass = determineStructuralObjectClass(
                objectClasses.values(),
                getAncestorClasses,
                getKind,
                (objectClass) => depthsWithOrganism.get(objectClass.toString()),
            );
            expect(structuralObjectClass.toString()).toBe(organizationalPerson["&id"].toString());
        });

        it("returns undefined when a structural ancestor other than top is missing", () => {
            const objectClasses: OBJECT_IDENTIFIER[] = [
                top["&id"],
                person["&id"],
                id_oc_inetOrgPerson,
            ];
            const getKind = () => ObjectClassKind_structural;
            const getAncestorClasses = (objectClass: OBJECT_IDENTIFIER) => {
                if (objectClass.isEqualTo(id_oc_inetOrgPerson)) {
                    return [top["&id"], person["&id"], organizationalPerson["&id"]].values();
                }
                return [top["&id"]].values();
            };
            const structuralObjectClass = determineStructuralObjectClass(
                objectClasses.values(),
                getAncestorClasses,
                getKind,
                getObjectClassDepth,
            );
            expect(structuralObjectClass).toBeUndefined();
        });

        it("returns undefined when two structural object classes share a depth", () => {
            const id_oc_device = ObjectIdentifier.fromString("2.5.6.14");
            const objectClasses: OBJECT_IDENTIFIER[] = [
                person["&id"],
                id_oc_device,
            ];
            const getKind = () => ObjectClassKind_structural;
            const getAncestorClasses = () => [top["&id"]].values();
            const structuralObjectClass = determineStructuralObjectClass(
                objectClasses.values(),
                getAncestorClasses,
                getKind,
                (objectClass) => {
                    if (
                        objectClass.isEqualTo(person["&id"])
                        || objectClass.isEqualTo(id_oc_device)
                    ) {
                        return 0;
                    }
                    return undefined;
                },
            );
            expect(structuralObjectClass).toBeUndefined();
        });

        it("returns undefined when a structural object class is outside the deepest chain", () => {
            const id_oc_device = ObjectIdentifier.fromString("2.5.6.14");
            const objectClasses: OBJECT_IDENTIFIER[] = [
                person["&id"],
                organizationalPerson["&id"],
                id_oc_device,
            ];
            const getKind = () => ObjectClassKind_structural;
            const getAncestorClasses = (objectClass: OBJECT_IDENTIFIER) => {
                if (objectClass.isEqualTo(id_oc_device)) {
                    return [top["&id"]].values();
                }
                return [top["&id"], person["&id"]].values();
            };
            const structuralObjectClass = determineStructuralObjectClass(
                objectClasses.values(),
                getAncestorClasses,
                getKind,
                (objectClass) => {
                    if (objectClass.isEqualTo(person["&id"])) {
                        return 0;
                    }
                    if (objectClass.isEqualTo(organizationalPerson["&id"])) {
                        return 1;
                    }
                    if (objectClass.isEqualTo(id_oc_device)) {
                        return 2;
                    }
                    return undefined;
                },
            );
            expect(structuralObjectClass).toBeUndefined();
        });
    });
});
