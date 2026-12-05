import { describe, expect, it } from "vitest";
import { BERElement } from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    UnformattedPostalAddress,
    _decode_UnformattedPostalAddress,
    _encode_UnformattedPostalAddress,
} from "./UnformattedPostalAddress.ta.mjs";

describe("UnformattedPostalAddress.fromString", () => {
    it("parses printable lines and preserves them through ASN.1", () => {
        const address = UnformattedPostalAddress.fromString("PD-A1=One;PD-A2=Two")!;
        expect(address.printable_address).toEqual(["One", "Two"]);
        expect(address.toLines()).toEqual(["One", "Two"]);
        expect(address.toString()).toBe("PD-A1=One;PD-A2=Two");

        const element = new BERElement();
        element.fromBytes(_encode_UnformattedPostalAddress(address, $.BER).toBytes());
        expect(_decode_UnformattedPostalAddress(element).toLines()).toEqual(["One", "Two"]);
    });

    it("accepts numbered lines in any order and ignores label case", () => {
        const address = UnformattedPostalAddress.fromString("pd-a3=Three;Pd-A1=One;PD-a2=Two")!;
        expect(address.toLines()).toEqual(["One", "Two", "Three"]);
    });

    it("accepts six lines", () => {
        const input = Array.from({ length: 6 }, (_, i) => `PD-A${i + 1}=${i + 1}`).join(";");
        expect(UnformattedPostalAddress.fromString(input)?.toLines()).toEqual(["1", "2", "3", "4", "5", "6"]);
    });

    it("unescapes semicolons and round-trips Teletex lines", () => {
        const address = UnformattedPostalAddress.fromString("PD-A1=Office;; Floor;PD-A2=Cafe\u0301")!;
        expect(address.printable_address).toBeUndefined();
        expect(address.toLines()).toEqual(["Office; Floor", "Cafe\u0301"]);
        expect(address.toString()).toBe("PD-A1=Office;; Floor;PD-A2=Cafe\u0301");

        const element = new BERElement();
        element.fromBytes(_encode_UnformattedPostalAddress(address, $.BER).toBytes());
        expect(_decode_UnformattedPostalAddress(element).toLines()).toEqual(["Office; Floor", "Cafe\u0301"]);
        expect(UnformattedPostalAddress.fromString(address.toString())?.toLines()).toEqual(address.toLines());
    });

    it("unescapes slashes in slash-delimited addresses", () => {
        const address = UnformattedPostalAddress.fromString(" /PD-A1=First//Floor/PD-A2=Town/")!;
        expect(address.toLines()).toEqual(["First/Floor", "Town"]);
    });

    it.each([
        "",
        "PD-A1",
        "PD-A1=",
        "PD-A2=Two",
        "PD-A1=One;PD-A3=Three",
        "PD-A1=One;pd-a1=Other",
        "PD-A1=One;C=US",
        "PD-A1=One;PD-A7=Seven",
        "PD-A0=Zero",
        "PD-A01=One",
        "PD-A1extra=One",
        "PD-A1=One\nTwo",
        "PD-A1=One\r\nTwo",
    ])("rejects invalid input: %s", (input) => {
        expect(UnformattedPostalAddress.fromString(input)).toBeNull();
    });

    it("enforces printable line and Teletex address size limits", () => {
        expect(UnformattedPostalAddress.fromString(`PD-A1=${"x".repeat(30)}`)).not.toBeNull();
        expect(UnformattedPostalAddress.fromString(`PD-A1=${"x".repeat(31)}`)).toBeNull();
        expect(UnformattedPostalAddress.fromString(`PD-A1=${"@".repeat(180)}`)).not.toBeNull();
        expect(UnformattedPostalAddress.fromString(`PD-A1=${"@".repeat(181)}`)).toBeNull();
        expect(UnformattedPostalAddress.fromString(`PD-A1=${"@".repeat(178)};PD-A2=x`)).toBeNull();
    });

    it("rejects text unsupported by the Teletex encoder", () => {
        expect(() => UnformattedPostalAddress.fromString("PD-A1=😀")).toThrow(/cannot be represented/);
    });
});
