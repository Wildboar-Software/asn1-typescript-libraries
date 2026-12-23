import {
    ASN1Construction,
    ASN1ConstructionError,
    ASN1TagClass,
    ASN1UniversalType,
    type ASN1Element,
} from "@wildboar/asn1";
import { requireElement } from "./requireElement.mjs";

/**
 * Check that `el` has the tags and construction of an RFC 4517 Fax value.
 *
 * The outer choice is `g3-facsimile [3] EXPLICIT G3FacsimileBodyPart`. Inner
 * `G3FacsimileParameters` SET tags follow X.420 implicit tagging. BIT STRING
 * contents are not decoded.
 */
export function validateFax(el: ASN1Element): void {
    requireElement(
        el,
        ASN1TagClass.context,
        3,
        ASN1Construction.constructed,
        "Fax",
    );
    const body = el.inner;
    requireElement(
        body,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "G3FacsimileBodyPart",
    );
    const components = body.sequence;
    if (components.length !== 2) {
        throw new ASN1ConstructionError("Invalid G3FacsimileBodyPart.", body);
    }
    const [ parameters, data ] = components;
    requireElement(
        parameters,
        ASN1TagClass.universal,
        ASN1UniversalType.set,
        ASN1Construction.constructed,
        "G3FacsimileParameters",
    );
    requireElement(
        data,
        ASN1TagClass.universal,
        ASN1UniversalType.sequence,
        ASN1Construction.constructed,
        "G3FacsimileData",
    );
    for (const component of parameters.set) {
        if (component.tagClass !== ASN1TagClass.context) {
            throw new ASN1ConstructionError(
                "Invalid G3FacsimileParameters component.",
                component,
            );
        }
        if (component.tagNumber === 0) {
            if (component.construction !== ASN1Construction.primitive) {
                throw new ASN1ConstructionError(
                    "Invalid number-of-pages tag or construction.",
                    component,
                );
            }
        } else if (component.tagNumber !== 1) {
            throw new ASN1ConstructionError(
                "Invalid G3FacsimileParameters component.",
                component,
            );
        }
    }
    for (const item of data.sequence) {
        if (
            item.tagClass !== ASN1TagClass.universal
            || item.tagNumber !== ASN1UniversalType.bitString
        ) {
            throw new ASN1ConstructionError("Invalid G3FacsimileData component.", item);
        }
    }
}
