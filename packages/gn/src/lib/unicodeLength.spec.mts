import { ASN1CharactersError } from "@wildboar/asn1";
import { BER, DER, _encodeUTF8String } from "@wildboar/asn1/functional";
import { describe, expect, it } from "vitest";
import { EDIPartyName, _encode_EDIPartyName } from "./EDIPartyName.ta.mjs";
import { utf8ByteLength } from "./encodedLength.mjs";
import { _encode_GeneralName } from "./GeneralName.ta.mjs";
import { getGeneralNameEncodedLength } from "./getGeneralNameEncodedLength.mjs";

describe("Unicode encoded lengths", () => {
    it.each([
        "", "a", "é", "漢", "😀", "\ud800", "\udc00", "\ud800A", "\ud800é", "\ud800漢",
        "\ud800\ud800\udc00", "\udc00\ud800\udc00",
    ])("matches the UTF-8 encoder for %j", (text) => {
        expect(utf8ByteLength(text)).toBe(_encodeUTF8String(text, DER).value.length);
    });

    it("matches UTF-8 encoding across surrogate boundaries", () => {
        const units = [0x41, 0x7ff, 0x800, 0xd800, 0xdbff, 0xdc00, 0xdfff];
        for (const a of units) for (const b of units) for (const c of units) {
            const text = String.fromCharCode(a, b, c);
            expect(utf8ByteLength(text)).toBe(_encodeUTF8String(text, DER).value.length);
        }
    });

    it("counts one supplementary UniversalString character as four octets", () => {
        const edi = new EDIPartyName(undefined, { universalString: "😀" });
        const encoded = _encode_EDIPartyName(edi, DER);
        expect(Buffer.from(encoded.toBytes()).toString("hex")).toBe("3008a1061c040001f600");
        expect(edi.getEncodedLength()).toBe(10);
        expect(getGeneralNameEncodedLength({ ediPartyName: edi })).toBe(10);
    });

    it.each([29, 30, 31, 32, 33, 62, 63, 64])(
        "matches nested UniversalString lengths around boundaries: %s characters", (count) => {
            const edi = new EDIPartyName({ universalString: "😀" }, { universalString: "😀".repeat(count) });
            expect(edi.getEncodedLength()).toBe(_encode_EDIPartyName(edi, DER).toBytes().length);
            const gn = { ediPartyName: edi };
            expect(getGeneralNameEncodedLength(gn)).toBe(_encode_GeneralName(gn, BER).toBytes().length);
        },
    );

    it.each([118, 120, 122, 124, 126])(
        "matches nested UTF-8 replacement lengths around boundaries: %s ASCII characters", (count) => {
            const edi = new EDIPartyName(undefined, { uTF8String: `${"a".repeat(count)}\ud800漢` });
            expect(edi.getEncodedLength()).toBe(_encode_EDIPartyName(edi, DER).toBytes().length);
            const gn = { ediPartyName: edi };
            expect(getGeneralNameEncodedLength(gn)).toBe(_encode_GeneralName(gn, DER).toBytes().length);
        },
    );

    it.each(["A", "漢", "A漢"])("retains the BMPString byte-length calculation for %s", (text) => {
        const edi = new EDIPartyName(undefined, { bmpString: text });
        expect(edi.getEncodedLength()).toBe(_encode_EDIPartyName(edi, DER).toBytes().length);
    });

    it.each(["\ud800", "\udc00", "\ud800A"])("rejects invalid UniversalString %j like the encoder", (text) => {
        const edi = new EDIPartyName(undefined, { universalString: text });
        expect(() => _encode_EDIPartyName(edi, DER)).toThrow(ASN1CharactersError);
        expect(() => edi.getEncodedLength()).toThrow(ASN1CharactersError);
    });
});
