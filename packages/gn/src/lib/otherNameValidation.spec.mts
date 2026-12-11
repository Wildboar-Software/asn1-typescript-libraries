import { BERElement, External, ObjectIdentifier } from "@wildboar/asn1";
import { BER, CER, DER, _encodeUTF8String } from "@wildboar/asn1/functional";
import { describe, expect, it } from "vitest";
import { compareGeneralName } from "./compareGeneralName.mjs";
import { _decode_GeneralName, _encode_GeneralName } from "./GeneralName.ta.mjs";
import { generalNameFromJSON, generalNameToJER, generalNameToJSON } from "./generalNameToJSON.mjs";
import { generalNameToKey } from "./generalNameToKey.mjs";
import { getGeneralNameEncodedLength } from "./getGeneralNameEncodedLength.mjs";

const oid = ObjectIdentifier.fromString("1.2.3");
const value = _encodeUTF8String("hi", DER);

function element(hex: string): BERElement {
    const el = new BERElement();
    el.fromBytes(Buffer.from(hex, "hex"));
    return el;
}

describe("otherName INSTANCE OF validation", () => {
    it("round-trips a valid value and preserves its encoded length", () => {
        const name = { otherName: new External(oid, undefined, undefined, value) };
        for (const codec of [BER, CER, DER]) {
            const encoded = _encode_GeneralName(name, codec);
            if (codec !== CER) {
                expect(getGeneralNameEncodedLength(name)).toBe(encoded.toBytes().length);
            }
            const decoded = _decode_GeneralName(element(Buffer.from(encoded.toBytes()).toString("hex")));
            expect(compareGeneralName(name, decoded)).toBe(true);
            expect(generalNameToKey(name)).toBe(generalNameToKey(decoded));
        }
        expect(compareGeneralName(name, generalNameFromJSON(generalNameToJSON(name)))).toBe(true);
    });

    it.each([
        new External(undefined, 1, undefined, value),
        new External(oid, 0, undefined, value),
        new External(oid, 1, undefined, value),
        new External(oid, undefined, "", value),
        new External(oid, undefined, "descriptor", value),
        new External(oid, undefined, undefined, undefined as never),
        new External(oid, undefined, undefined, Uint8Array.of(1, 2)),
        new External(oid, undefined, undefined, Uint8ClampedArray.of(1, 0)),
    ])("rejects EXTERNAL fields or encoding forms outside INSTANCE OF in validation APIs", (otherName) => {
        const name = { otherName };
        expect(() => getGeneralNameEncodedLength(name)).toThrow();
        expect(() => generalNameToJSON(name)).toThrow();
        expect(() => generalNameToJER(name)).toThrow();
        expect(() => generalNameToKey(name)).toThrow();
        expect(compareGeneralName(name, name)).toBe(false);
    });

    it.each([
        "a006a0040c026869", // Missing type-id
        "a00d06022a03020101a0040c026869", // Extra indirect reference
        "a00c06022a03a0040c0268690500", // Trailing component
        "a00806022a0380026869", // Primitive [0]
        "a00606022a03a000", // Empty explicit [0]
        "a00a06022a03a00405000500", // Two values inside [0]
        "a00806022a0381020102", // Octet-aligned EXTERNAL encoding
        "a00a26022a03a0040c026869", // Constructed OID
    ])("rejects malformed wire structure when decoding %s", (hex) => {
        const el = element(hex);
        expect(() => _decode_GeneralName(el)).toThrow();
        for (const codec of [BER, CER, DER]) {
            expect(_encode_GeneralName(el, codec)).toBe(el);
        }
        expect(() => getGeneralNameEncodedLength(el)).toThrow();
    });

    it.each([
        { "type-id": "", value: "#0c026869" },
        { "type-id": "1.2.3", value: "#0c0268690500" },
        { "type-id": "1.2.3", value: "#0c026869", indirectReference: 1 },
    ])("rejects malformed reversible otherName JSON", (otherName) => {
        expect(() => generalNameFromJSON({ otherName })).toThrow();
    });

    it("rejects malformed otherName disguised as an unrecognized JSON element", () => {
        expect(() => generalNameFromJSON({ _unrecognized: "#8001ff" })).toThrow();
    });
});
