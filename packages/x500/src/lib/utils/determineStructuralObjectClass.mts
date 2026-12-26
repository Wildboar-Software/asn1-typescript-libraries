import { ObjectIdentifier, type DotDelimitedOidString, type OBJECT_IDENTIFIER } from "@wildboar/asn1";
import { top } from "../modules/InformationFramework/top.oa.mjs";
import {
    ObjectClassKind,
    ObjectClassKind_structural,
    ObjectClassKind_abstract,
} from "../modules/InformationFramework/ObjectClassKind.ta.mjs";

type GetAncestorClasses = (
    objectClass: OBJECT_IDENTIFIER,
) => OBJECT_IDENTIFIER[] | IterableIterator<OBJECT_IDENTIFIER>;

type GetKind = (
    objectClass: OBJECT_IDENTIFIER,
) => ObjectClassKind | undefined | null;

type GetObjectClassDepth = (
    objectClass: OBJECT_IDENTIFIER,
) => number | undefined | null;

function isValidObjectClassDepth (depth: number | undefined | null): depth is number {
    return (
        (typeof depth === "number")
        && Number.isInteger(depth)
        && (depth >= 0)
    );
}

/**
 * Depth-based structural object class selection.
 *
 * Structural object classes on a valid chain have unique depths. The deepest
 * one is the entry's structural object class, provided every structural
 * ancestor other than `top` is present and no extra structural class sits
 * off that chain.
 */
function determineStructuralObjectClassByDepth (
    objectClasses: IterableIterator<OBJECT_IDENTIFIER>,
    getAncestorClasses: GetAncestorClasses,
    getKind: GetKind,
    getObjectClassDepth: GetObjectClassDepth,
): OBJECT_IDENTIFIER | undefined {
    let structuralByDepth: (OBJECT_IDENTIFIER | undefined)[] = [];
    const structuralOids: Set<DotDelimitedOidString> = new Set();
    let deepest: OBJECT_IDENTIFIER | undefined;
    let deepestDepth: number = -1;
    let structuralCount: number = 0;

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
        if (kind !== ObjectClassKind_structural) {
            continue;
        }
        const depth = getObjectClassDepth(objectClass);
        if (!isValidObjectClassDepth(depth)) {
            return undefined;
        }
        if (structuralByDepth.length === 0) {
            // Depth D means D ancestors sit between this class and `top`.
            structuralByDepth = new Array(depth + 1);
        } else if (depth >= structuralByDepth.length) {
            structuralByDepth.length = depth + 1;
        }
        if (structuralByDepth[depth]) {
            // Structural object classes on one chain have unique depths.
            return undefined;
        }
        structuralByDepth[depth] = objectClass;
        structuralOids.add(objectClass.toString());
        structuralCount++;
        if (depth > deepestDepth) {
            deepest = objectClass;
            deepestDepth = depth;
        }
    }

    if (!deepest) {
        return undefined;
    }

    let structuralAncestorCount: number = 0;
    for (const ancestor of getAncestorClasses(deepest)) {
        if (ancestor.isEqualTo(top["&id"])) {
            continue;
        }
        const kind = getKind(ancestor);
        if (typeof kind !== "number") {
            return undefined;
        }
        if (kind !== ObjectClassKind_structural) {
            continue;
        }
        if (!structuralOids.has(ancestor.toString())) {
            return undefined;
        }
        structuralAncestorCount++;
    }
    // Every supplied structural class must be the deepest class or one of
    // its structural ancestors. Otherwise the entry has more than one chain.
    if (structuralCount !== (structuralAncestorCount + 1)) {
        return undefined;
    }
    return deepest;
}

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
 * @param {Function} getAncestorClasses A function that can retrieve all of an
 *  object class' ancestor superclasses by its object identifier. Intermediate
 *  structural superclasses may be omitted from `objectClasses`.
 * @param {Function} getKind A function that can retrieve the object class kind
 *  by its object identifier
 * @param {Function} [getObjectClassDepth] Optional function that returns how
 *  many ancestor object classes sit between the given class and `top`. `0`
 *  means the class inherits directly from `top`. When supplied, this function
 *  uses a single pass to find the deepest structural object class and then
 *  requires every structural ancestor of that class, other than `top`, to be
 *  present in `objectClasses`.
 * @returns {OBJECT_IDENTIFIER | undefined} The object identifier of the
 *  structural object class of the entry, or `undefined` if the object class
 *  combination is invalid
 * 
 * @function
 */
export
function determineStructuralObjectClass (
    objectClasses: IterableIterator<OBJECT_IDENTIFIER>,
    getAncestorClasses: GetAncestorClasses,
    getKind: GetKind,
    getObjectClassDepth?: GetObjectClassDepth,
): OBJECT_IDENTIFIER | undefined {
    if (getObjectClassDepth) {
        return determineStructuralObjectClassByDepth(
            objectClasses,
            getAncestorClasses,
            getKind,
            getObjectClassDepth,
        );
    }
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
        let ancestorClasses;
        switch (kind) {
        case (ObjectClassKind_structural):
            const OC: DotDelimitedOidString = objectClass.toString();
            structural.set(OC, objectClass);
            ancestorClasses = getAncestorClasses(objectClass);
            for (const ancestor of ancestorClasses) {
                parents.add(ancestor.toString());
            }
            break;
        case (ObjectClassKind_abstract):
            ancestorClasses = getAncestorClasses(objectClass);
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
