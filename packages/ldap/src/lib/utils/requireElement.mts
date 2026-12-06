import {
    ASN1ConstructionError,
    type ASN1Construction,
    type ASN1Element,
    type ASN1TagClass,
} from "@wildboar/asn1";

/** Check a positional component's tag and construction before decoding it. */
export function requireElement(
    el: ASN1Element,
    tagClass: ASN1TagClass,
    tagNumber: number,
    construction: ASN1Construction,
    name: string,
): void {
    if (el.tagClass !== tagClass || el.tagNumber !== tagNumber || el.construction !== construction) {
        throw new ASN1ConstructionError(`Invalid ${name} tag or construction.`, el);
    }
}
