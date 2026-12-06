import type { INTEGER } from "@wildboar/asn1";
import type { UniversalOrBMPString } from "./modules/PkiPmiExternalDataTypes/UniversalOrBMPString.ta.mjs";

/** Validate a decoded UniversalOrBMPString using Unicode scalar counts. */
export function validateUniversalString(value: UniversalOrBMPString, max: INTEGER, field: string): void {
    const bmp = "two_octets" in value.character_encoding;
    let length = 0;
    for (const character of value.toString()) {
        const codePoint = character.codePointAt(0)!;
        if ((codePoint >= 0xd800 && codePoint <= 0xdfff) || (bmp && codePoint > 0xffff)) {
            throw new SyntaxError(`${field} contains an invalid Unicode scalar value`);
        }
        if (++length > max) {
            throw new RangeError(`${field} must be ${max} characters or less`);
        }
    }
    if (length === 0) {
        throw new RangeError(`${field} must not be empty`);
    }
}
