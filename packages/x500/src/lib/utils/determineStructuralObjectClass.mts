import { ObjectIdentifier, type DotDelimitedOidString, type OBJECT_IDENTIFIER } from "@wildboar/asn1";
import { top } from "../modules/InformationFramework/top.oa.mjs";
import {
    ObjectClassKind,
    ObjectClassKind_structural,
    ObjectClassKind_abstract,
} from "../modules/InformationFramework/ObjectClassKind.ta.mjs";
import type { DotDelimitedOidBrand } from "packages/dn/src/lib/brands.mjs";

/**
 * @summary Determine the structural object class among a set of object classes
 * @description
 * 
 * NOTE: There may only be one structural object class chain in an entry.
 * 
 * If non-sense object classes are provided, the return value of this function
 * is undefined behavior.
 *
 * @param {IterableIterator<OBJECT_IDENTIFIER>} objectClasses The object classes
 *  the entry has
 * @param {Function} getKind A function that can retrieve the object class kind
 *  by its object identifier
 * @param {Function} getSuperclasses A function that can retrieve an object
 *  class' direct (not-transitive) superclasses by its object identifier
 * @returns {OBJECT_IDENTIFIER} The object identifier of the structural object
 *  class of the entry
 * 
 * @function
 */
export
function determineStructuralObjectClass (
    objectClasses: IterableIterator<OBJECT_IDENTIFIER>,
    getKind: (objectClass: OBJECT_IDENTIFIER) => ObjectClassKind | undefined | null,
    getSuperclasses: (objectClass: OBJECT_IDENTIFIER) => OBJECT_IDENTIFIER[] | IterableIterator<OBJECT_IDENTIFIER>,
): OBJECT_IDENTIFIER {
    const structural: Map<DotDelimitedOidString, OBJECT_IDENTIFIER> = new Map();
    const parents: Set<DotDelimitedOidString> = new Set();
    for (const objectClass of objectClasses) {
        const kind = getKind(objectClass);
        if (typeof kind !== "number") {
            // We treat an unrecognized object class as invalid ALWAYS.
            return top["&id"];
        }
        const superclasses = getSuperclasses(objectClass);
        switch (kind) {
        case (ObjectClassKind_structural):
            const OC: DotDelimitedOidString = objectClass.toString();
            structural.set(OC, objectClass);
            for (const sup of superclasses) {
                parents.add(sup.toString());
            }
            break;
        case (ObjectClassKind_abstract):
            for (const sup of superclasses) {
                parents.add(sup.toString());
            }
            break;
        }
    }
    // The structural object class of the entry is the structural object class
    // that is not the parent of any other.
    let soc: OBJECT_IDENTIFIER | undefined;
    for (const [ocs, oc] of structural.entries()) {
        if (!parents.has(ocs)) {
            soc = oc;
            break;
        }
    }
    return soc ?? top["&id"];
}

export default determineStructuralObjectClass;
