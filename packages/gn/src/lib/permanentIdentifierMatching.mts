import {
    ASN1Construction,
    ASN1TagClass,
    ASN1UniversalType,
    DERElement,
    ObjectIdentifier,
    isPrintableString,
    type ASN1Element,
    type OBJECT_IDENTIFIER,
} from "@wildboar/asn1";
import { _decodeSequence, _decodeUTF8String } from "@wildboar/asn1/functional";
import { compareName, prepString, type GetDistinguishedValueMatcher, type Name } from "@wildboar/dn";

/** Certificate names needed when a PermanentIdentifier omits a field. */
export type PermanentIdentifierContext = {
    /** Certificate issuer, in X.500 root-first RDN order. */
    issuer?: Name | undefined;
    /** Certificate subject, in X.500 root-first RDN order. */
    subject?: Name | undefined;
};

/** Certificate context for each operand of a GeneralName comparison. */
export type PermanentIdentifierComparisonOptions = {
    /** Context for the first GeneralName. */
    left?: PermanentIdentifierContext | undefined;
    /** Context for the second GeneralName. */
    right?: PermanentIdentifierContext | undefined;
};

type PermanentIdentifier = {
    identifierValue?: string;
    assigner?: OBJECT_IDENTIFIER;
};

const serialNumber = ObjectIdentifier.fromString("2.5.4.5");

/** @internal */
export const PERMANENT_IDENTIFIER_OID: string = "1.3.6.1.5.5.7.8.3";

/** Decode the non-extensible RFC 4043 SEQUENCE, rejecting malformed fields. */
function parsePermanentIdentifier(el: ASN1Element): PermanentIdentifier | undefined {
    if (
        el.tagClass !== ASN1TagClass.universal
        || el.tagNumber !== ASN1UniversalType.sequence
        || el.construction !== ASN1Construction.constructed
    ) {
        return undefined;
    }
    const fields = _decodeSequence(el);
    if (fields.length > 2) return undefined;
    const result: PermanentIdentifier = {};
    let i = 0;
    const identifier = fields[i];
    if (identifier?.tagClass === ASN1TagClass.universal
        && identifier.tagNumber === ASN1UniversalType.utf8String) {
        if (
            DERElement.isElement(identifier)
            && identifier.construction === ASN1Construction.constructed
        ) {
            return undefined;
        }
        result.identifierValue = _decodeUTF8String(identifier);
        i++;
    }
    const authority = fields[i];
    if (
        authority?.tagClass === ASN1TagClass.universal
        && authority.tagNumber === ASN1UniversalType.objectIdentifier
        && authority.construction === ASN1Construction.primitive
    ) {
        result.assigner = authority.objectIdentifier;
        i++;
    }
    return i === fields.length ? result : undefined;
}

/** Read the unique serialNumber in the deepest containing RDN. */
function subjectSerialNumber(subject: Name | undefined): { raw: string; prepared: string } | undefined {
    if (!subject) {
        return undefined;
    }
    for (let i = subject.rdnSequence.length - 1; i >= 0; i--) {
        const serials = subject.rdnSequence[i]!.filter((atav) => atav.type_.isEqualTo(serialNumber));
        if (serials.length === 0) continue;
        // Several serialNumbers in the same deepest RDN do not identify one value.
        if (serials.length !== 1) return undefined;
        const el = serials[0]!.value;
        if (
            el.tagClass !== ASN1TagClass.universal
            || el.tagNumber !== ASN1UniversalType.printableString
            || (DERElement.isElement(el) && el.construction === ASN1Construction.constructed)
        ) {
            return undefined;
        }
        const text = el.printableString;
        if (!isPrintableString(text)) return undefined;
        // Keep the raw value for mixed comparisons and prepare it for
        // caseIgnoreMatch when both identifiers come from subject DNs.
        const prepared = prepString(text, { caseFold: true, isPrintable: true });
        return prepared === undefined ? undefined : { raw: text, prepared };
    }
    return undefined;
}

/** @internal */
export function comparePermanentIdentifier(
    a: ASN1Element,
    b: ASN1Element,
    context?: PermanentIdentifierComparisonOptions,
    getMatcher?: GetDistinguishedValueMatcher,
): boolean {
    const left = parsePermanentIdentifier(a);
    const right = parsePermanentIdentifier(b);
    if (!left || !right) {
        return false;
    }
    if ((left.assigner === undefined) !== (right.assigner === undefined)) {
        return false;
    }

    if (left.assigner && right.assigner) {
        if (!left.assigner.isEqualTo(right.assigner)) {
            return false;
        }
    } else {
        const issuerA = context?.left?.issuer;
        const issuerB = context?.right?.issuer;
        if (
            !issuerA
            || !issuerB
            || compareName(issuerA, issuerB, getMatcher) !== true
        ) {
            return false;
        }
    }
    if (left.identifierValue !== undefined) {
        if (right.identifierValue !== undefined) {
            // RFC 4043 §2 cases 1–2 require the same Unicode code points;
            // do not case-fold or normalize explicit identifier values.
            return left.identifierValue === right.identifierValue;
        }
        // RFC 4043 does not specify mixed explicit/subject-serial matching.
        // Conservatively compare the raw serial exactly to the explicit value.
        return left.identifierValue === subjectSerialNumber(context?.right?.subject)?.raw;
    }
    const serialA = subjectSerialNumber(context?.left?.subject);
    if (!serialA) return false;
    if (right.identifierValue !== undefined) {
        // Apply the same exact mixed-form comparison in the reverse direction.
        return serialA.raw === right.identifierValue;
    }
    const serialB = subjectSerialNumber(context?.right?.subject);
    // RFC 4043 §2 cases 3–4 require caseIgnoreMatch for two subject serials.
    return serialB !== undefined && serialA.prepared === serialB.prepared;
}

/** Context-free keys are only safe when both fields are explicitly present. */
export function permanentIdentifierKey(el: ASN1Element): string | undefined {
    const value = parsePermanentIdentifier(el);
    if (value?.assigner === undefined || value.identifierValue === undefined) return undefined;
    return JSON.stringify([value.assigner.toString(), value.identifierValue]);
}
