import { DER } from "@wildboar/asn1/functional";
import {
    DualStringSyntax,
    _encode_DualStringSyntax,
} from "../../modules/AttributeCertificateDefinitions/DualStringSyntax.ta.mjs";
import dualStringMatch, { dualStringMatchTyped } from "./dualStringMatch.mjs";
import { onStoredValue } from "./onStoredValue.spec.mjs";

describe("dualStringMatch", () => {
    it("accepts supplementary characters while preserving case sensitivity", () => {
        const encode = (operation: string) => _encode_DualStringSyntax(
            new DualStringSyntax({ uTF8String: operation }, { uTF8String: "file\u{20000}" }),
            DER,
        );
        const matcher = onStoredValue(dualStringMatch);
        expect(matcher(encode("read\u{10400}"), encode("read\u{10400}"))).toBe(true);
        expect(matcher(encode("read\u{10400}"), encode("read\u{10428}"))).toBe(false);
    });

    it("still returns undefined for an unpaired surrogate in a stored value", () => {
        expect(dualStringMatchTyped(
            { operation: "read", object: "file" },
            { operation: "read\uD800", object: "file" },
        )).toBeUndefined();
    });

    it.each(["\u0378", "\u{1F600}", "\uE000", "\uFDD0", "\u{10FFFF}"])(
        "rejects a prohibited code point in a stored value: %s",
        (invalid) => {
            expect(dualStringMatchTyped(
                { operation: "read", object: "file" },
                { operation: `read${invalid}`, object: "file" },
            )).toBeUndefined();
        },
    );
});
