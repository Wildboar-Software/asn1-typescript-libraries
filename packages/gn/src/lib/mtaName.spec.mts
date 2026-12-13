import { ASN1Construction, ASN1Element, ASN1TagClass, ASN1UniversalType, BERElement, External, ObjectIdentifier } from "@wildboar/asn1";
import {
    BER, _encodeIA5String, _encodeNumericString, _encodeOctetString, _encodePrintableString, _encodeSequence,
} from "@wildboar/asn1/functional";
import { _encode_AdministrationDomainName, _encode_CountryName } from "@wildboar/or-address";
import { describe, expect, it } from "vitest";
import { compareGeneralName } from "./compareGeneralName.mjs";
import { generalNameToKey } from "./generalNameToKey.mjs";
import { generalNameFromJSON, generalNameToJER, generalNameToJSON } from "./generalNameToJSON.mjs";
import type { GeneralName } from "./GeneralName.ta.mjs";

const type = ObjectIdentifier.fromString("2.6.5.6.0");

function name(
    country: string,
    numeric: boolean,
    admd: string,
    privateName?: string,
    mta = "MTA",
): GeneralName {
    const domain = _encodeSequence([
        _encode_CountryName(numeric
            ? { x121_dcc_code: country }
            : { iso_3166_alpha2_code: country }, BER
        ),
        _encode_AdministrationDomainName({ printable: admd }, BER),
        ...(privateName === undefined
            ? []
            : [_encodePrintableString(privateName, BER)]
        ),
    ], BER);
    domain.tagClass = ASN1TagClass.application;
    domain.tagNumber = 3;
    return {
        otherName: new External(
            type,
            undefined,
            undefined,
            _encodeSequence([
                domain,
                _encodeIA5String(mta, BER)
            ], BER)
        ),
    };
}

describe("mta-name otherName", () => {
    it("produces schema-based JER and reversible BER JSON", () => {
        const value = name("GB", false, "Example", "Private");
        expect(generalNameToJER(value)).toEqual({
            otherName: {
                "type-id": "2.6.5.6.0",
                value: {
                    domain: {
                        "country-name": { "iso-3166-alpha2-code": "GB" },
                        "administration-domain-name": { printable: "Example" },
                        "private-domain-identifier": { printable: "Private" },
                    },
                    "mta-name": "MTA",
                },
            },
        });
        const json = generalNameToJSON(value);
        expect(json).toEqual(generalNameToJER(value));
        expect(compareGeneralName(value, generalNameFromJSON(json))).toBe(true);
        expect(generalNameToJSON(generalNameFromJSON(json))).toEqual(json);
    });

    it("normalizes X.400 domain components while comparing MTA names exactly", () => {
        const a = name("GB", false, " Example  Domain ", " Private ");
        const b = name("234", true, "example domain", "private");
        expect(compareGeneralName(a, b)).toBe(true);
        expect(compareGeneralName(b, a)).toBe(true);
        expect(generalNameToKey(a)).toBe(generalNameToKey(b));
        const c = name("GB", false, "example domain", "private", "mta");
        expect(compareGeneralName(a, c)).toBe(false);
        expect(generalNameToKey(a)).not.toBe(generalNameToKey(c));
    });

    it("distinguishes an absent private domain and unrecognized country codes", () => {
        const a = name("999", true, "0");
        const b = name("GB", false, "0");
        const c = name("999", true, "0", "0");
        expect(compareGeneralName(a, b)).toBe(false);
        expect(compareGeneralName(a, c)).toBe(false);
        expect(generalNameToKey(a)).not.toBe(generalNameToKey(c));
    });

    it("preserves numeric choice names in JER", () => {
        const domain = _encodeSequence([
            _encode_CountryName({ x121_dcc_code: "234" }, BER),
            _encode_AdministrationDomainName({ numeric: "123" }, BER),
            _encodeNumericString("456", BER),
        ], BER);
        domain.tagClass = ASN1TagClass.application;
        domain.tagNumber = 3;
        const value: GeneralName = { otherName: new External(type, undefined, undefined,
            _encodeSequence([domain, _encodeIA5String("MTA", BER)], BER)) };
        expect(generalNameToJER(value)).toEqual({ otherName: {
            "type-id": "2.6.5.6.0",
            value: { domain: {
                "country-name": { "x121-dcc-code": "234" },
                "administration-domain-name": { numeric: "123" },
                "private-domain-identifier": { numeric: "456" },
            }, "mta-name": "MTA" },
        } });
        const printable = name("GB", false, "123", "456");
        expect(compareGeneralName(value, printable)).toBe(true);
        expect(generalNameToKey(value)).toBe(generalNameToKey(printable));
    });

    it("compares constructed and primitive MTAName strings by content", () => {
        const original = name("GB", false, "example");
        if (!("otherName" in original)) throw new Error("expected otherName");
        if (!ASN1Element.isElement(original.otherName.encoding)) throw new Error("expected element");
        const domain = original.otherName.encoding.sequence[0]!;
        const constructed = new BERElement(ASN1TagClass.universal, ASN1Construction.constructed, ASN1UniversalType.ia5String);
        constructed.sequence = [
            _encodeOctetString(Uint8Array.of(0x4d), BER),
            _encodeOctetString(Uint8Array.of(0x54, 0x41), BER),
        ];
        const b: GeneralName = { otherName: new External(type, undefined, undefined, _encodeSequence([domain, constructed], BER)) };
        expect(compareGeneralName(original, b)).toBe(true);
        expect(generalNameToKey(original)).toBe(generalNameToKey(b));
        const json = generalNameToJSON(b);
        expect("otherName" in json && typeof json.otherName.value).toBe("object");
        const restored = generalNameFromJSON(json);
        expect(compareGeneralName(b, restored)).toBe(true);
        expect(generalNameToJSON(restored)).toEqual(json);
    });

    it("rejects malformed structured JSON", () => {
        expect(() => generalNameFromJSON({ otherName: {
            "type-id": "2.6.5.6.0", value: {
                domain: {
                    "country-name": { "iso-3166-alpha2-code": "GB" },
                    "administration-domain-name": { numeric: "ABC" },
                },
                "mta-name": "MTA",
            },
        } })).toThrow(SyntaxError);
    });

    it("does not interpret malformed values as mta-name", () => {
        const value: GeneralName = { otherName: new External(type, undefined, undefined, _encodeSequence([], BER)) };
        expect(compareGeneralName(value, value)).toBe(false);
        expect(() => generalNameToKey(value)).toThrow(SyntaxError);
        expect(generalNameToJER(value)).toEqual({ otherName: {
            "type-id": "2.6.5.6.0", value: { _diagnosticBER: "#3000" },
        } });
    });
});
