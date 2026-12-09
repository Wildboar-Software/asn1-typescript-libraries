import { ASN1TagClass, BERElement, CERElement, DERElement, External, ObjectIdentifier } from "@wildboar/asn1";
import { describe, expect, it } from "vitest";
import { compareGeneralName } from "./compareGeneralName.mjs";
import { _decode_GeneralName, _encode_GeneralName } from "./GeneralName.ta.mjs";
import { generalNameToKey } from "./generalNameToKey.mjs";
import { BER, CER, DER, _encodeAny, _encodeOctetString, _encodeObjectIdentifier, _encodeSequence, _encode_explicit } from "@wildboar/asn1/functional";

function decode(hex: string, type: typeof BERElement | typeof CERElement | typeof DERElement) {
    const encoded = new type();
    const bytes = Buffer.from(hex, "hex");
    expect(encoded.fromBytes(bytes)).toBe(bytes.length);
    return _decode_GeneralName(encoded);
}

describe("otherName decoding across encoding rules", () => {
    it.each([
        "a00e06022a03a0082406040168040169",
        "a08006022a03a0802480040168040169000000000000",
        "a08006022a03a080248024800401680000040169000000000000",
    ])("preserves BER constructed string semantics for %s", (constructedHex) => {
        const primitive = decode("a00a06022a03a00404026869", BERElement);
        const constructed = decode(constructedHex, BERElement);
        expect("otherName" in constructed && constructed.otherName.encoding).toBeInstanceOf(BERElement);
        expect(compareGeneralName(primitive, constructed)).toBe(true);
        expect(generalNameToKey(primitive)).toBe(generalNameToKey(constructed));

        const roundTrip = _decode_GeneralName(_encode_GeneralName(constructed, BER));
        expect(compareGeneralName(primitive, roundTrip)).toBe(true);
        expect(generalNameToKey(primitive)).toBe(generalNameToKey(roundTrip));
    });

    it("decodes CER otherName wrappers with either a CER or BER reader", () => {
        const cer = "a08006022a03a0800c02686900000000";
        const canonical = decode("a00a06022a03a0040c026869", DERElement);
        for (const reader of [BERElement, CERElement]) {
            const decoded = decode(cer, reader);
            expect(compareGeneralName(decoded, canonical)).toBe(true);
            expect(generalNameToKey(decoded)).toBe(generalNameToKey(canonical));
        }
    });

    it("compares a fragmented CER open value with the equivalent primitive value", () => {
        const oid = ObjectIdentifier.fromString("1.2.3");
        const bytes = new Uint8Array(1001).fill(0x61);
        const primitive = { otherName: new External(oid, undefined, undefined, _encodeOctetString(bytes, BER)) };
        const open = _encodeOctetString(bytes, CER);
        const wrapper = _encode_explicit(ASN1TagClass.context, 0, () => _encodeAny, CER)(open, CER);
        const outer = _encodeSequence([_encodeObjectIdentifier(oid, CER), wrapper], CER);
        outer.tagClass = ASN1TagClass.context;
        outer.tagNumber = 0;
        const decoded = decode(Buffer.from(outer.toBytes()).toString("hex"), CERElement);
        expect("otherName" in decoded && decoded.otherName.encoding).toBeInstanceOf(CERElement);
        expect(compareGeneralName(primitive, decoded)).toBe(true);
        expect(generalNameToKey(primitive)).toBe(generalNameToKey(decoded));
    });

    it("does not conflate different open-value contents", () => {
        const a = decode("a00a06022a03a00404026869", BERElement);
        const b = decode("a00a06022a03a0040402686f", BERElement);
        expect(compareGeneralName(a, b)).toBe(false);
        expect(generalNameToKey(a)).not.toBe(generalNameToKey(b));
    });

    it("keeps DER open elements as DER and preserves non-string values", () => {
        const name = decode("a00906022a03a00302012a", DERElement);
        expect("otherName" in name && name.otherName.encoding).toBeInstanceOf(DERElement);
        expect(compareGeneralName(name, _decode_GeneralName(_encode_GeneralName(name, DER)))).toBe(true);
    });
});
