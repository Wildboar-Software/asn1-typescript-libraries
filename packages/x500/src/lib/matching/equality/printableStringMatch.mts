import {
    ASN1Construction,
    ASN1TagClass,
    ASN1UniversalType,
    BERElement,
    CERElement,
    DERElement,
    isPrintableCharacter,
} from "@wildboar/asn1";
import type { DirectoryStringInput } from "../readValue.mjs";

function codeAt(contents: Uint8Array | string, index: number): number {
    return typeof contents === "string" ? contents.charCodeAt(index) : contents[index];
}

/**
 * Compare an already-prepared assertion with a printable value without
 * decoding the value. A string value must be known to be printable ASCII by its
 * caller. `undefined` means that the ordinary path must handle it.
 */
export function matchPreparedPrintableValue(
    assertion: string,
    value: DirectoryStringInput,
    caseFold: boolean,
    valuePrintable: boolean,
): boolean | undefined {
    let contents: Uint8Array | string;
    if (typeof value === "string") {
        if (!valuePrintable) return undefined;
        contents = value;
    } else {
        if (
            value === null
            || !("tagClass" in value)
            || value.tagClass !== ASN1TagClass.universal
            || !(
                value.tagNumber === ASN1UniversalType.printableString
                || value.tagNumber === ASN1UniversalType.visibleString
                || value.tagNumber === ASN1UniversalType.objectDescriptor
            )
            || !(
                BERElement.isElement(value)
                || CERElement.isElement(value)
                || DERElement.isElement(value)
            )
        ) {
            return undefined;
        }
        try {
            if (value.construction === ASN1Construction.primitive) {
                contents = value.value;
            } else {
                if (DERElement.isElement(value)) return undefined;
                // X.690 8.23.3 and 8.7.3.2: fragments have OCTET STRING tags.
                contents = value.deconstruct("character string");
            }
        } catch {
            return undefined;
        }
        // Validate all bytes before returning a mismatch: a malformed stored
        // value is UNDEFINED, not FALSE.
        for (let i = 0; i < contents.length; i++) {
            const byte = contents[i];
            if (value.tagNumber === ASN1UniversalType.printableString
                ? !isPrintableCharacter(byte)
                : byte < 0x20 || byte > 0x7e) return undefined;
        }
    }
    if (contents.length === 0) return undefined;

    const space = 0x20;
    let start = 0;
    let end = contents.length;
    while (start < end && codeAt(contents, start) === space) start++;
    if (start === end) return assertion === " ";
    while (end > start && codeAt(contents, end - 1) === space) end--;

    let ai = 0;
    while (start < end) {
        let byte = codeAt(contents, start++);
        if (caseFold && byte >= 0x41 && byte <= 0x5a) byte += 0x20;
        if (byte !== assertion.charCodeAt(ai++)) return false;
        if (byte === space) {
            while (start < end && codeAt(contents, start) === space) start++;
        }
    }
    return ai === assertion.length;
}
