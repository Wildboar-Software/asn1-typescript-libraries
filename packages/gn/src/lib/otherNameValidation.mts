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

/** Validate the IMPLICIT [0] INSTANCE OF wrapper before delegated decoding. */
export function validateOtherNameElement(el: ASN1Element): void {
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
        || value.sequence.length !== 1
    ) {
        throw new ASN1ConstructionError("otherName must contain a type-id and one explicit [0] value", el);
    }
    // Parse the OID as well, so malformed content cannot pass through as a raw
    // known alternative without being decoded.
    void typeId.objectIdentifier;
}
