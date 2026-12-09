import {
    ASN1Construction,
    ASN1ConstructionError,
    ASN1Element,
    ASN1TagClass,
    ASN1UniversalType,
    ObjectIdentifier,
    type External,
    type OBJECT_IDENTIFIER,
} from "@wildboar/asn1";

type ValidOtherName = External & {
    directReference: OBJECT_IDENTIFIER;
    encoding: ASN1Element;
};

/** Whether an EXTERNAL has exactly the fields allowed by INSTANCE OF. */
export function isValidOtherName(value: External): value is ValidOtherName {
    return value != null
        && ObjectIdentifier.isOID(value.directReference)
        && value.indirectReference === undefined
        && value.dataValueDescriptor === undefined
        && ASN1Element.isElement(value.encoding);
}

export function requireOtherName(value: External): ValidOtherName {
    if (!isValidOtherName(value)) {
        throw new ASN1ConstructionError("otherName must have a type-id and one open value");
    }
    return value;
}

/** Validate and extract the IMPLICIT [0] INSTANCE OF components. */
export function validateOtherNameElement(el: ASN1Element): [OBJECT_IDENTIFIER, ASN1Element] {
    if (el.construction !== ASN1Construction.constructed) {
        throw new ASN1ConstructionError("otherName must be constructed", el);
    }
    const components = el.sequence;
    const [typeId, value] = components;
    if (
        components.length !== 2
        || typeId?.tagClass !== ASN1TagClass.universal
        || typeId.tagNumber !== ASN1UniversalType.objectIdentifier
        || typeId.construction !== ASN1Construction.primitive
        || value?.tagClass !== ASN1TagClass.context
        || value.tagNumber !== 0
        || value.construction !== ASN1Construction.constructed
    ) {
        throw new ASN1ConstructionError("otherName must contain a type-id and one explicit [0] value", el);
    }
    const children = value.sequence;
    if (children.length !== 1) {
        throw new ASN1ConstructionError("otherName must contain one explicit [0] value", el);
    }
    return [typeId.objectIdentifier, children[0]!];
}
