import { ASN1CharactersError, ASN1TagClass, type ASN1Element } from "@wildboar/asn1";

const NON_IA5: RegExp = /[^\x00-\x7F]/;

// TODO: Import from @wildboar/asn1 when new version is published
/** Whether every character belongs to the IA5 repertoire. */
export function isIA5String(value: string): boolean {
    return !NON_IA5.test(value);
}

/** Reject non-IA5 text during input parsing or comparison-key generation. */
export function requireIA5String(value: string, alternative: string): string {
    if (!isIA5String(value)) {
        throw new SyntaxError(`${alternative} must be an IA5String`);
    }
    return value;
}

/** Validate the actual content octets before the ASN.1 codec converts text. */
export function decodeIA5String(el: ASN1Element): string {
    const octets: Uint8Array = el.deconstruct("IA5String");
    for (const octet of octets) {
        if (octet > 0x7F) {
            throw new ASN1CharactersError("IA5String contains a non-IA5 octet", el);
        }
    }
    return el.ia5String;
}

/** Validate raw elements that use one of GeneralName's known IA5 tags. */
export function validateKnownIA5Element(el: ASN1Element): void {
    if (el.tagClass === ASN1TagClass.context
        && (el.tagNumber === 1 || el.tagNumber === 2 || el.tagNumber === 6)) {
        const octets: Uint8Array = el.deconstruct("IA5String");
        for (const octet of octets) {
            if (octet > 0x7F) {
                throw new ASN1CharactersError("IA5String contains a non-IA5 octet", el);
            }
        }
    }
}
