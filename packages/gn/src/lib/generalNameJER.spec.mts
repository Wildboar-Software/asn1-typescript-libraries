import { External, ObjectIdentifier, type ASN1Element } from "@wildboar/asn1";
import {
    BER, _encodeIA5String, _encodeNull, _encodeObjectIdentifier, _encodeOctetString,
    _encodeSequence, _encodeUTF8String,
} from "@wildboar/asn1/functional";
import { describe, expect, it } from "vitest";
import { EDIPartyName } from "./EDIPartyName.ta.mjs";
import { compareGeneralName } from "./compareGeneralName.mjs";
import { generalNameFromJER, generalNameToJER, type GeneralNameJER } from "./generalNameToJSON.mjs";
import type { GeneralName } from "./GeneralName.ta.mjs";
import { generalNameFromJER as publicFromJER } from "../index.js";

const base64 = { octetStringEncoding: "base64" } as const;
const oid = (value: string) => ObjectIdentifier.fromString(value);
const other = (type: string, value: ASN1Element): GeneralName => ({
    otherName: new External(oid(type), undefined, undefined, value),
});

describe("GeneralName JER octet encodings", () => {
    it("defaults to hex and round-trips IP octets with either option", () => {
        const value: GeneralName = { iPAddress: Uint8Array.of(0, 1, 2, 255) };
        expect(generalNameToJER(value)).toEqual({ iPAddress: "000102ff" });
        expect(generalNameToJER(value, base64)).toEqual({ iPAddress: "AAEC/w==" });
        expect(generalNameFromJER({ iPAddress: "000102ff" })).toEqual(value);
        expect(generalNameFromJER({ iPAddress: "AAEC/w==" }, base64)).toEqual(value);
        expect(publicFromJER({ iPAddress: "AAEC/w==" }, base64)).toEqual(value);
    });

    it("round-trips octets across base64 padding boundaries", () => {
        for (const length of [0, 1, 2, 3, 4, 255, 256]) {
            const bytes = Uint8Array.from({ length }, (_, i) => i);
            const jer = generalNameToJER({ iPAddress: bytes }, base64);
            expect(jer).toEqual({ iPAddress: Buffer.from(bytes).toString("base64") });
            expect(generalNameFromJER(jer, base64)).toEqual({ iPAddress: bytes });
        }
        const slice = Uint8Array.of(9, 1, 2, 3, 9).subarray(1, 4);
        expect(generalNameToJER({ iPAddress: slice }, base64)).toEqual({ iPAddress: "AQID" });
    });

    it("round-trips TeletexString as octets, not decoded text", () => {
        const value: GeneralName = { ediPartyName: new EDIPartyName(
            { uTF8String: "issuer" }, { teletexString: Uint8Array.of(0xc4, 0x41) },
        ) };
        expect(generalNameToJER(value, base64)).toEqual({ ediPartyName: {
            nameAssigner: { uTF8String: "issuer" }, partyName: { teletexString: "xEE=" },
        } });
        const result = generalNameFromJER(generalNameToJER(value, base64), base64);
        expect("ediPartyName" in result && result.ediPartyName.partyName).toEqual({ teletexString: Uint8Array.of(0xc4, 0x41) });
    });

    it("encodes and decodes supported structured otherName octets", () => {
        const hardware = other("1.3.6.1.5.5.7.8.4", _encodeSequence([
            _encodeObjectIdentifier(oid("1.2.3"), BER), _encodeOctetString(Uint8Array.of(0, 1, 255), BER),
        ], BER));
        const sim = other("1.3.6.1.5.5.7.8.6", _encodeSequence([
            _encodeSequence([_encodeObjectIdentifier(oid("2.16.840.1.101.3.4.2.1"), BER), _encodeNull(null, BER)], BER),
            _encodeOctetString(Uint8Array.of(1), BER), _encodeOctetString(Uint8Array.of(2, 3), BER),
        ], BER));
        const mac = other("1.3.6.1.5.5.7.8.12", _encodeOctetString(Uint8Array.of(0, 1, 2, 3, 4, 5), BER));
        expect(generalNameToJER(hardware, base64)).toEqual({ otherName: {
            "type-id": "1.3.6.1.5.5.7.8.4", value: { hwType: "1.2.3", hwSerialNum: "AAH/" },
        } });
        expect(generalNameToJER(sim, base64)).toEqual({ otherName: {
            "type-id": "1.3.6.1.5.5.7.8.6", value: {
                hashAlg: { algorithm: "2.16.840.1.101.3.4.2.1", parameters: null },
                authorityRandom: "AQ==", pEPSI: "AgM=",
            },
        } });
        expect(generalNameToJER(mac, base64)).toEqual({ otherName: {
            "type-id": "1.3.6.1.5.5.7.8.12", value: "AAECAwQF",
        } });
        for (const value of [hardware, sim, mac]) {
            for (const options of [undefined, base64]) {
                expect(compareGeneralName(value, generalNameFromJER(generalNameToJER(value, options), options))).toBe(true);
            }
        }
    });

    it("round-trips supported non-octet alternatives", () => {
        const values: GeneralName[] = [
            { dNSName: "example.com" }, { rfc822Name: "a@example.com" },
            { uniformResourceIdentifier: "https://example.com/" }, { registeredID: oid("1.2.3") },
            other("1.3.6.1.5.5.7.8.5", _encodeUTF8String("user@example.com", BER)),
            other("1.3.6.1.5.5.7.8.7", _encodeIA5String("_ldap.example.com", BER)),
            other("1.3.6.1.5.5.7.8.3", _encodeSequence([
                _encodeUTF8String("serial", BER), _encodeObjectIdentifier(oid("1.2.3"), BER),
            ], BER)),
        ];
        for (const value of values) {
            expect(compareGeneralName(value, generalNameFromJER(generalNameToJER(value, base64), base64))).toBe(true);
        }
        const mta: GeneralNameJER = { otherName: { "type-id": "2.6.5.6.0", value: {
            domain: {
                "country-name": { "iso-3166-alpha2-code": "GB" },
                "administration-domain-name": { printable: "example" },
            },
            "mta-name": "MTA",
        } } };
        expect(generalNameToJER(generalNameFromJER(mta, base64), base64)).toEqual(mta);
    });

    it.each(["AQ", "AQ===", "A Q==", "AB==", "-_==", "a"])("rejects invalid or noncanonical base64 %j", (value) => {
        expect(() => generalNameFromJER({ iPAddress: value }, base64)).toThrow(SyntaxError);
    });

    it.each(["1", "00 11", "zz", "#00"])("rejects invalid hexadecimal %j", (value) => {
        expect(() => generalNameFromJER({ iPAddress: value })).toThrow(SyntaxError);
    });

    it("rejects diagnostic, ambiguous and unsupported values", () => {
        const values: unknown[] = [
            { directoryName: { rdnSequence: [] } },
            { x400Address: { "built-in-standard-attributes": {} } },
            { _unrecognized: "#8901ff" },
            { otherName: { "type-id": "1.2.3", value: { _diagnosticBER: "#0500" } } },
            { otherName: { "type-id": "1.3.6.1.5.5.7.8.12", value: { _diagnosticBER: "#0500" } } },
            { dNSName: "a", iPAddress: "00" },
        ];
        for (const value of values) {
            expect(() => generalNameFromJER(value as GeneralNameJER)).toThrow(SyntaxError);
        }
    });
});
