import { ObjectIdentifier, type DotDelimitedOidString, type OBJECT_IDENTIFIER } from "@wildboar/asn1";
import { top } from "../modules/InformationFramework/top.oa.mjs";
import {
    ObjectClassKind,
    ObjectClassKind_structural,
    ObjectClassKind_abstract,
} from "../modules/InformationFramework/ObjectClassKind.ta.mjs";

/**
 * @summary Determine the structural object class among a set of object classes
 * @description
 * 
 * NOTE: There may only be one structural object class chain in an entry.
 * 
 * If non-sense object classes are provided, the return value of this function
 * is undefined behavior.
 *
 * The abstract object class `top` is ignored if it appears in `objectClasses`.
 * Every entry has `top`, whether or not it is listed in the `objectClass`
 * attribute.
 *
 * @param {IterableIterator<OBJECT_IDENTIFIER>} objectClasses The object classes
 *  the entry has
 * @param {Function} getAncestorClasses A function that can retrieve all of an
 *  object class' ancestor superclasses by its object identifier. Intermediate
 *  structural superclasses may be omitted from `objectClasses`.
 * @param {Function} getKind A function that can retrieve the object class kind
 *  by its object identifier
 * @returns {OBJECT_IDENTIFIER | undefined} The object identifier of the
 *  structural object class of the entry, or `undefined` if the object class
 *  combination is invalid
 * 
 * @function
 */
export
function determineStructuralObjectClass (
    objectClasses: IterableIterator<OBJECT_IDENTIFIER>,
    getAncestorClasses: (objectClass: OBJECT_IDENTIFIER) => OBJECT_IDENTIFIER[] | IterableIterator<OBJECT_IDENTIFIER>,
    getKind: (objectClass: OBJECT_IDENTIFIER) => ObjectClassKind | undefined | null,
): OBJECT_IDENTIFIER | undefined {
    const structural: Map<DotDelimitedOidString, OBJECT_IDENTIFIER> = new Map();
    const parents: Set<DotDelimitedOidString> = new Set();
    for (const objectClass of objectClasses) {
        if (objectClass.isEqualTo(top["&id"])) {
            // `top` is abstract and is implied even when omitted.
            continue;
        }
        const kind = getKind(objectClass);
        if (typeof kind !== "number") {
            // We treat an unrecognized object class as invalid ALWAYS.
            return undefined;
        }
        const ancestorClasses = getAncestorClasses(objectClass);
        switch (kind) {
        case (ObjectClassKind_structural):
            const OC: DotDelimitedOidString = objectClass.toString();
            structural.set(OC, objectClass);
            for (const ancestor of ancestorClasses) {
                parents.add(ancestor.toString());
            }
            break;
        case (ObjectClassKind_abstract):
            for (const ancestor of ancestorClasses) {
                parents.add(ancestor.toString());
            }
            break;
        }
    }
    // The structural object class of the entry is the structural object class
    // that is not the parent of any other. There must be exactly one.
    let soc: OBJECT_IDENTIFIER | undefined;
    for (const [ocs, oc] of structural.entries()) {
        if (!parents.has(ocs)) {
            if (soc) {
                return undefined;
            }
            soc = oc;
        }
    }
    return soc;
}

export default determineStructuralObjectClass;
