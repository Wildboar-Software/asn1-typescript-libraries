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

    it("ignores top without looking up its kind or ancestors", () => {
        const lookedUpKinds: string[] = [];
        const lookedUpAncestors: string[] = [];
        const objectClasses: OBJECT_IDENTIFIER[] = [
            top["&id"],
            person["&id"],
            organizationalPerson["&id"],
        ];
        const getKind = (objectClass: OBJECT_IDENTIFIER) => {
            lookedUpKinds.push(objectClass.toString());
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
        );
        expect(structuralObjectClass.toString()).toBe(organizationalPerson["&id"].toString());
        expect(lookedUpKinds).toEqual([
            person["&id"].toString(),
            organizationalPerson["&id"].toString(),
        ]);
        expect(lookedUpAncestors).toEqual([
            person["&id"].toString(),
            organizationalPerson["&id"].toString(),
        ]);
    });

    it("returns the same structural object class whether or not top is supplied", () => {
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
            default:
                return [].values();
            }
        };
        const withTop = determineStructuralObjectClass(
            [top["&id"], person["&id"], organizationalPerson["&id"]].values(),
            getAncestorClasses,
            getKind,
        );
        const withoutTop = determineStructuralObjectClass(
            [person["&id"], organizationalPerson["&id"]].values(),
            getAncestorClasses,
            getKind,
        );
        expect(withTop.toString()).toBe(organizationalPerson["&id"].toString());
        expect(withoutTop.toString()).toBe(organizationalPerson["&id"].toString());
    });

    it("still determines the structural object class when top is unrecognized", () => {
        const objectClasses: OBJECT_IDENTIFIER[] = [
            top["&id"],
            person["&id"],
        ];
        const getKind = (objectClass: OBJECT_IDENTIFIER) => {
            if (objectClass.isEqualTo(person["&id"])) {
                return ObjectClassKind_structural;
            }
            return undefined;
        };
        const getAncestorClasses = (objectClass: OBJECT_IDENTIFIER) => {
            if (objectClass.isEqualTo(person["&id"])) {
                return [top["&id"]].values();
            }
            return [].values();
        };
        const structuralObjectClass = determineStructuralObjectClass(
            objectClasses.values(),
            getAncestorClasses,
            getKind,
        );
        expect(structuralObjectClass.toString()).toBe(person["&id"].toString());
    });
});
