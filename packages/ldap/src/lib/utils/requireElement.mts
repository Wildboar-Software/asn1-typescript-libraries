import {
    ASN1ConstructionError,
    type ASN1Construction,
    type ASN1Element,
    type ASN1TagClass,
} from "@wildboar/asn1";

/**
 * Check a positional component's tag before decoding it.
 *
 * Pass `construction` when the type has a fixed BER form (SEQUENCE, INTEGER,
 * OBJECT IDENTIFIER). Omit it for restricted character strings, which BER may
 * encode as primitive or constructed.
 */
export function requireElement(
    el: ASN1Element,
    tagClass: ASN1TagClass,
    tagNumber: number,
    construction: ASN1Construction | undefined,
    name: string,
): void {
    if (
        el.tagClass !== tagClass
        || el.tagNumber !== tagNumber
        || (construction !== undefined && el.construction !== construction)
    ) {
        throw new ASN1ConstructionError(`Invalid ${name} tag or construction.`, el);
    }
}
