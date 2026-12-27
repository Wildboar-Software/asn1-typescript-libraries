import { ObjectIdentifier } from "@wildboar/asn1";
import { DER } from "@wildboar/asn1/functional";
import { compareCodePoints } from "@wildboar/dn";
import { AttributeTypeAndValue } from "@wildboar/x500/InformationFramework";
import { MATCH_FLAG_CONSTANT_TIME } from "@wildboar/x500";
import { _encode_MSString } from "../../modules/MSMatchingRules/MSString.ta.mjs";
import { ctCompareCodePoints } from "../constantTime.mjs";
import mSStringOrderingMatch from "./mSStringOrderingMatch.mjs";

describe("X.400 code-point ordering", () => {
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

    it.each([0, MATCH_FLAG_CONSTANT_TIME])("orders BMP and UniversalString values with flags %s", (flags) => {
        const bmp = _encode_MSString({ bmp: "\uFD3F" }, DER);
        const supplementary = _encode_MSString({ universal: "\u{20000}" }, DER);
        const type = ObjectIdentifier.fromString("2.5.4.3");
        expect(mSStringOrderingMatch(supplementary, new AttributeTypeAndValue(type, bmp), undefined, flags)).toBe(true);
        expect(mSStringOrderingMatch(bmp, new AttributeTypeAndValue(type, supplementary), undefined, flags)).toBe(false);
    });
});
