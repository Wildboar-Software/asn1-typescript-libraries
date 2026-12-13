import { External, ObjectIdentifier, type ASN1Element } from "@wildboar/asn1";
import {
    BER, _encodeIA5String, _encodeNull, _encodeObjectIdentifier,
    _encodeOctetString, _encodeSequence, _encodeUTF8String,
} from "@wildboar/asn1/functional";
import { requireIA5String } from "./ia5.mjs";
import { decodeJEROctets, type JEROctetEncoding } from "./jerOctets.mjs";
import { encodeMTAName, MTA_NAME_OID } from "./mtaName.mjs";

function record(value: unknown, required: string[], optional: string[] = []): Record<string, unknown> {
    if (
        !value
        || typeof value !== "object"
        || Array.isArray(value)
        || required.some((key) => !Object.hasOwn(value, key))
        || Object.keys(value)
            .some((key) => !required.includes(key) && !optional.includes(key))
    ) {
        throw new SyntaxError("invalid otherName JER");
    }
    return value as Record<string, unknown>;
}

function string(value: unknown): string {
    if (typeof value !== "string") throw new SyntaxError("expected otherName JER string");
    return value;
}

/** Decode the supported schema-based otherName JER forms. */
export function otherNameFromJER(input: unknown, encoding: JEROctetEncoding): External {
    const item = record(input, ["type-id", "value"]);
    const typeId = string(item["type-id"]);
    const type = ObjectIdentifier.fromStringWithBigArcs(typeId);
    const value = item["value"];
    let el: ASN1Element;
    switch (typeId) {
        case MTA_NAME_OID:
            el = encodeMTAName(value);
            break;
        case "1.3.6.1.4.1.311.20.2.3":
        case "1.3.6.1.5.5.7.8.5":
        case "1.3.6.1.5.5.7.8.8":
        case "1.3.6.1.5.5.7.8.9":
            el = _encodeUTF8String(string(value), BER);
            break;
        case "1.3.6.1.5.5.7.8.7":
        case "1.3.6.1.5.5.7.8.10":
        case "1.3.6.1.5.5.7.8.11":
            el = _encodeIA5String(requireIA5String(string(value), "otherName"), BER);
            break;
        case "1.3.6.1.5.5.7.8.12":
            el = _encodeOctetString(decodeJEROctets(value, encoding), BER);
            break;
        case "1.3.6.1.5.5.7.8.4": {
            const fields = record(value, ["hwType", "hwSerialNum"]);
            el = _encodeSequence([
                _encodeObjectIdentifier(ObjectIdentifier.fromStringWithBigArcs(string(fields["hwType"])), BER),
                _encodeOctetString(decodeJEROctets(fields["hwSerialNum"], encoding), BER),
            ], BER);
            break;
        }
        case "1.3.6.1.5.5.7.8.3": {
            const fields = record(value, [], ["identifierValue", "assigner"]);
            el = _encodeSequence([
                ...(Object.hasOwn(fields, "identifierValue") ? [_encodeUTF8String(string(fields["identifierValue"]), BER)] : []),
                ...(Object.hasOwn(fields, "assigner") ? [_encodeObjectIdentifier(
                    ObjectIdentifier.fromStringWithBigArcs(string(fields["assigner"])), BER,
                )] : []),
            ], BER);
            break;
        }
        case "1.3.6.1.5.5.7.8.6": {
            const fields = record(value, ["hashAlg", "authorityRandom", "pEPSI"]);
            const algorithm = record(fields["hashAlg"], ["algorithm"], ["parameters"]);
            if (Object.hasOwn(algorithm, "parameters") && algorithm["parameters"] !== null) {
                throw new SyntaxError("unsupported SIM algorithm parameters");
            }
            el = _encodeSequence([
                _encodeSequence([
                    _encodeObjectIdentifier(ObjectIdentifier.fromStringWithBigArcs(string(algorithm["algorithm"])), BER),
                    ...(Object.hasOwn(algorithm, "parameters") ? [_encodeNull(null, BER)] : []),
                ], BER),
                _encodeOctetString(decodeJEROctets(fields["authorityRandom"], encoding), BER),
                _encodeOctetString(decodeJEROctets(fields["pEPSI"], encoding), BER),
            ], BER);
            break;
        }
        default:
            throw new SyntaxError("unsupported otherName JER type");
    }
    return new External(type, undefined, undefined, el);
}
