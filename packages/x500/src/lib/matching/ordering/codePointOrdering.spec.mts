import { ASN1Construction, ASN1TagClass, ASN1UniversalType, DERElement, ObjectIdentifier } from "@wildboar/asn1";
import { compareCodePoints } from "@wildboar/dn";
import { AttributeTypeAndValue } from "../../modules/InformationFramework/AttributeTypeAndValue.ta.mjs";
import { ctCompareCodePoints } from "../constantTime.mjs";
import { MATCH_FLAG_CONSTANT_TIME } from "../../types/matching.mjs";
import caseExactOrderingMatch, { caseExactOrderingMatchTyped } from "./caseExactOrderingMatch.mjs";
import caseIgnoreOrderingMatch, { caseIgnoreOrderingMatchTyped } from "./caseIgnoreOrderingMatch.mjs";

function utf8 (s: string): DERElement {
    return new DERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.utf8String, s);
}

describe("code-point ordering", () => {
    it("keeps constant-time comparison consistent with the public helper", () => {
        const parts = ["", "a", "\uD7FF", "\uD800", "\uDC00", "\uE000", "\uFF01", "\u{10000}", "\u{10001}", "\u{10FFFF}"];
        const strings = parts.flatMap((first) => parts.map((second) => first + second));
        for (const a of strings) {
            for (const b of strings) {
                expect(ctCompareCodePoints(a, b), `${JSON.stringify(a)} vs ${JSON.stringify(b)}`)
                    .toBe(compareCodePoints(a, b));
            }
        }
    });

    it.each([0, MATCH_FLAG_CONSTANT_TIME])("orders prepared BMP and supplementary values with flags %s", (flags) => {
        // Both code points survive Unicode 3.2 string preparation unchanged.
        const bmp = "\uFD3F";
        const supplementary = "\u{20000}";
        const type = ObjectIdentifier.fromString("2.5.4.3");
        for (const [typed, matcher] of [
            [caseExactOrderingMatchTyped, caseExactOrderingMatch],
            [caseIgnoreOrderingMatchTyped, caseIgnoreOrderingMatch],
        ] as const) {
            expect(typed(supplementary, utf8(bmp), undefined, flags)).toBe(1);
            expect(typed(bmp, utf8(supplementary), undefined, flags)).toBe(-1);
            expect(typed(supplementary, utf8(supplementary), undefined, flags)).toBe(0);
            expect(matcher(utf8(supplementary), new AttributeTypeAndValue(type, utf8(bmp)), undefined, flags)).toBe(true);
            expect(matcher(utf8(bmp), new AttributeTypeAndValue(type, utf8(supplementary)), undefined, flags)).toBe(false);
        }
    });
});
