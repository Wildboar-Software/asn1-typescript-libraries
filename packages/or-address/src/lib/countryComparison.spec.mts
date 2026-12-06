import { describe, expect, it } from "vitest";
import { BERElement } from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    BuiltInStandardAttributes,
    ORAddress,
    _decode_ORAddress,
    _encode_ORAddress,
} from "./modules/PkiPmiExternalDataTypes/index.mjs";

describe("country comparison", () => {
    it.each([
        ["both absent", undefined, undefined, true],
        ["ISO versus absent", { iso_3166_alpha2_code: "US" }, undefined, false],
        ["unmapped DCC versus absent", { x121_dcc_code: "901" }, undefined, false],
        ["same unmapped DCC", { x121_dcc_code: "901" }, { x121_dcc_code: "901" }, true],
        ["different unmapped DCCs", { x121_dcc_code: "901" }, { x121_dcc_code: "902" }, false],
        ["unmapped DCC versus ISO", { x121_dcc_code: "901" }, { iso_3166_alpha2_code: "US" }, false],
        ["unmapped versus mapped DCC", { x121_dcc_code: "901" }, { x121_dcc_code: "310" }, false],
        ["same ISO code", { iso_3166_alpha2_code: "US" }, { iso_3166_alpha2_code: "US" }, true],
        ["different ISO codes", { iso_3166_alpha2_code: "US" }, { iso_3166_alpha2_code: "GB" }, false],
        ["mapped DCC versus ISO", { x121_dcc_code: "310" }, { iso_3166_alpha2_code: "US" }, true],
        ["different DCCs for one country", { x121_dcc_code: "310" }, { x121_dcc_code: "311" }, true],
        ["DCCs for different countries", { x121_dcc_code: "310" }, { x121_dcc_code: "234" }, false],
    ] as const)("%s", (_description, left, right, expected) => {
        const a = new BuiltInStandardAttributes(left);
        const b = new BuiltInStandardAttributes(right);
        expect(a.isEqualCountry(b)).toBe(expected);
        expect(b.isEqualCountry(a)).toBe(expected);
        expect(new ORAddress(a).isEqualCountry(new ORAddress(b))).toBe(expected);
        expect(new ORAddress(b).isEqualCountry(new ORAddress(a))).toBe(expected);
    });

    it("preserves the existing country accessor results", () => {
        const unknown = new BuiltInStandardAttributes({ x121_dcc_code: "901" });
        const absent = new BuiltInStandardAttributes();
        expect(unknown.getISO3166Country()).toBeNull();
        expect(absent.getISO3166Country()).toBeUndefined();
        expect(new ORAddress(unknown).getISO3166Country()).toBeUndefined();
        expect(new ORAddress(absent).getISO3166Country()).toBeUndefined();
    });

    it("compares unmapped DCCs correctly after ASN.1 round-trip", () => {
        const address = ORAddress.fromString("C=901");
        const element = new BERElement();
        element.fromBytes(_encode_ORAddress(address, $.BER).toBytes());
        const decoded = _decode_ORAddress(element);
        expect(decoded.isEqualCountry(ORAddress.fromString("C=901"))).toBe(true);
        expect(decoded.isEqualCountry(ORAddress.fromString("C=902"))).toBe(false);
        expect(decoded.isEqualCountry(new ORAddress(new BuiltInStandardAttributes()))).toBe(false);
    });
});
