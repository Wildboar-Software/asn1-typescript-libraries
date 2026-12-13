import {
    ASN1Construction, ASN1TagClass, ASN1UniversalType, BERElement,
    External, ObjectIdentifier, type ASN1Element,
} from "@wildboar/asn1";
import {
    BER, _encodeIA5String, _encodeInteger, _encodeNull, _encodeObjectIdentifier,
    _encodeOctetString, _encodeSequence,
} from "@wildboar/asn1/functional";
import { describe, expect, it } from "vitest";
import { compareGeneralName } from "./compareGeneralName.mjs";
import type { GeneralName } from "./GeneralName.ta.mjs";
import { generalNameToKey } from "./generalNameToKey.mjs";

const hardware = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.4");
const simType = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.6");
const macType = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.12");
const sha256 = ObjectIdentifier.fromString("2.16.840.1.101.3.4.2.1");
const sha1 = ObjectIdentifier.fromString("1.3.14.3.2.26");
const unknown = ObjectIdentifier.fromString("1.2.3");

function name(type: ObjectIdentifier, value: ASN1Element): GeneralName {
    return { otherName: new External(type, undefined, undefined, value) };
}

function fragmented(bytes: Uint8Array): ASN1Element {
    const result = new BERElement(ASN1TagClass.universal, ASN1Construction.constructed, ASN1UniversalType.octetString);
    result.sequence = [_encodeOctetString(bytes.subarray(0, 1), BER), _encodeOctetString(bytes.subarray(1), BER)];
    return result;
}

function expectMatch(a: GeneralName, b: GeneralName, equal: boolean): void {
    expect(compareGeneralName(a, b)).toBe(equal);
    expect(compareGeneralName(b, a)).toBe(equal);
    expect(generalNameToKey(a) === generalNameToKey(b)).toBe(equal);
}

function hw(type: ObjectIdentifier, serial: ASN1Element): GeneralName {
    return name(hardware, _encodeSequence([_encodeObjectIdentifier(type, BER), serial], BER));
}

function sim(
    algorithm: ObjectIdentifier,
    parameters: ASN1Element | undefined,
    random: ASN1Element,
    pepsi: ASN1Element,
): GeneralName {
    return name(simType, _encodeSequence([
        _encodeSequence([_encodeObjectIdentifier(algorithm, BER), ...(parameters ? [parameters] : [])], BER),
        random,
        pepsi,
    ], BER));
}

describe("structured otherName comparison", () => {
    it("compares HardwareModuleName OIDs and serial octets, not sequence encodings", () => {
        const serial = Uint8Array.of(0, 1, 255);
        const a = hw(unknown, _encodeOctetString(serial, BER));
        expectMatch(a, hw(unknown, fragmented(serial)), true);
        expectMatch(a, hw(sha1, _encodeOctetString(serial, BER)), false);
        expectMatch(a, hw(unknown, _encodeOctetString(Uint8Array.of(0, 1, 254), BER)), false);
    });

    it("compares SIM fields and accepts equivalent SHA parameters", () => {
        const random = Uint8Array.of(1, 2);
        const pepsi = Uint8Array.of(3, 4);
        const a = sim(sha256, undefined, _encodeOctetString(random, BER), _encodeOctetString(pepsi, BER));
        expectMatch(a, sim(sha256, _encodeNull(null, BER), fragmented(random), fragmented(pepsi)), true);
        expectMatch(a, sim(sha1, undefined, _encodeOctetString(random, BER), _encodeOctetString(pepsi, BER)), false);
        expectMatch(a, sim(sha256, undefined, _encodeOctetString(Uint8Array.of(1, 3), BER), _encodeOctetString(pepsi, BER)), false);
        expectMatch(a, sim(sha256, undefined, _encodeOctetString(random, BER), _encodeOctetString(Uint8Array.of(3, 5), BER)), false);
        expectMatch(a, sim(sha256, _encodeInteger(1, BER), _encodeOctetString(random, BER), _encodeOctetString(pepsi, BER)), false);
    });

    it("preserves unknown algorithm parameters rather than assuming NULL is absent", () => {
        const value = _encodeOctetString(Uint8Array.of(7), BER);
        const a = sim(unknown, undefined, value, value);
        expectMatch(a, sim(unknown, _encodeNull(null, BER), value, value), false);
        expectMatch(sim(unknown, _encodeNull(null, BER), value, value), sim(unknown, _encodeNull(null, BER), value, value), true);
        expectMatch(sim(unknown, _encodeInteger(1, BER), value, value), sim(unknown, _encodeInteger(2, BER), value, value), false);
    });

    it.each([6, 8, 12, 16])("compares %i-octet MACAddress content exactly", (length) => {
        const bytes = Uint8Array.from({ length }, (_, i) => i);
        const a = name(macType, _encodeOctetString(bytes, BER));
        expectMatch(a, name(macType, fragmented(bytes)), true);
        const different = bytes.slice();
        different[length - 1] ^= 1;
        expectMatch(a, name(macType, _encodeOctetString(different, BER)), false);
    });

    it("does not apply MAC address constraint masks as equality", () => {
        const address = name(macType, _encodeOctetString(Uint8Array.of(0, 0, 0x5e, 0, 0x50, 0x34), BER));
        const constraint = name(macType, _encodeOctetString(
            Uint8Array.of(0, 0, 0x5e, 0, 0, 0, 0xff, 0xff, 0xff, 0, 0, 0), BER,
        ));
        expectMatch(address, constraint, false);
    });

    it("rejects wrong outer tags and malformed sequence shapes", () => {
        const wrong = _encodeIA5String("anything", BER);
        const empty = _encodeSequence([], BER);
        const invalidSIM = _encodeSequence([
            _encodeSequence([], BER), _encodeOctetString(Uint8Array.of(1), BER), _encodeOctetString(Uint8Array.of(2), BER),
        ], BER);
        for (const [type, el] of [[hardware, wrong], [hardware, empty], [simType, invalidSIM], [macType, wrong]] as const) {
            const value = name(type, el);
            expect(compareGeneralName(value, value)).toBe(false);
            expect(() => generalNameToKey(value)).toThrow(SyntaxError);
        }
    });
});
