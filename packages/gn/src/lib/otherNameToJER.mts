import {
    ASN1Construction,
    ASN1Error,
    ASN1TagClass,
    ASN1UniversalType,
    type ASN1Element,
    type OBJECT_IDENTIFIER,
} from "@wildboar/asn1";
import { bytesToHex } from "./hex.mjs";
import { _decodeSequence } from "@wildboar/asn1/functional";
import { decodeMTAName, MTA_NAME_OID } from "./mtaName.mjs";
import { encodeJEROctets, type JEROctetEncoding } from "./jerOctets.mjs";

/** An explicitly non-JER representation of an open value without a schema. */
export type OtherNameJERDiagnostic = { _diagnosticBER: string };

function hasTag(el: ASN1Element | undefined, tag: ASN1UniversalType): el is ASN1Element {
    return el !== undefined && el.tagClass === ASN1TagClass.universal && el.tagNumber === tag
        && (tag !== ASN1UniversalType.objectIdentifier || el.construction === ASN1Construction.primitive);
}

function sequence(el: ASN1Element): ASN1Element[] | undefined {
    return hasTag(el, ASN1UniversalType.sequence) && el.construction === ASN1Construction.constructed
        ? _decodeSequence(el) : undefined;
}

/**
 * Encode known OTHER-NAME values using their ASN.1 schemas. Unknown types,
 * unrecognized shapes, and unsupported algorithm parameters remain explicitly
 * diagnostic. This is not comprehensive ASN.1 constraint validation.
 */
export function otherNameToJER(type: OBJECT_IDENTIFIER, el: ASN1Element, encoding: JEROctetEncoding = "hex"): unknown {
    const diagnostic = (): OtherNameJERDiagnostic => ({ _diagnosticBER: `#${bytesToHex(el.toBytes())}` });
    try {
        switch (type.toString()) {
            case MTA_NAME_OID:
                return decodeMTAName(el) ?? diagnostic();
            case "1.3.6.1.4.1.311.20.2.3": // Microsoft UPN
            case "1.3.6.1.5.5.7.8.5": // XmppAddr
            case "1.3.6.1.5.5.7.8.8": // NAIRealm
            case "1.3.6.1.5.5.7.8.9": // SmtpUTF8Mailbox
                return hasTag(el, ASN1UniversalType.utf8String) ? el.utf8String : diagnostic();
            case "1.3.6.1.5.5.7.8.7": // SRVName
            case "1.3.6.1.5.5.7.8.10": // AcpNodeName
            case "1.3.6.1.5.5.7.8.11": // BundleEID
                return hasTag(el, ASN1UniversalType.ia5String) ? el.ia5String : diagnostic();
            case "1.3.6.1.5.5.7.8.12": // MACAddress, RFC 10031 §6
                return hasTag(el, ASN1UniversalType.octetString) ? encodeJEROctets(el.octetString, encoding) : diagnostic();
            case "1.3.6.1.5.5.7.8.4": { // HardwareModuleName, RFC 4108 §5
                const fields = sequence(el);
                if (!fields || fields.length !== 2
                    || !hasTag(fields[0], ASN1UniversalType.objectIdentifier)
                    || !hasTag(fields[1], ASN1UniversalType.octetString)) return diagnostic();
                return { hwType: fields[0].objectIdentifier.toString(), hwSerialNum: encodeJEROctets(fields[1].octetString, encoding) };
            }
            case "1.3.6.1.5.5.7.8.3": { // PermanentIdentifier, RFC 4043 §2
                const fields = sequence(el);
                if (!fields || fields.length > 2) return diagnostic();
                let i = 0;
                const result: { identifierValue?: string; assigner?: string } = {};
                if (hasTag(fields[i], ASN1UniversalType.utf8String)) {
                    result.identifierValue = fields[i++]!.utf8String;
                }
                if (hasTag(fields[i], ASN1UniversalType.objectIdentifier)) {
                    result.assigner = fields[i++]!.objectIdentifier.toString();
                }
                return i === fields.length ? result : diagnostic();
            }
            case "1.3.6.1.5.5.7.8.6": { // SIM, RFC 4683 §5.1
                const fields = sequence(el);
                if (!fields || fields.length !== 3
                    || !hasTag(fields[1], ASN1UniversalType.octetString)
                    || !hasTag(fields[2], ASN1UniversalType.octetString)) return diagnostic();
                const algorithm = sequence(fields[0]!);
                if (!algorithm || algorithm.length < 1 || algorithm.length > 2
                    || !hasTag(algorithm[0], ASN1UniversalType.objectIdentifier)) return diagnostic();
                const hashAlg: { algorithm: string; parameters?: null } = {
                    algorithm: algorithm[0].objectIdentifier.toString(),
                };
                if (algorithm.length === 2) {
                    const parameters = algorithm[1]!;
                    if (!hasTag(parameters, ASN1UniversalType.nill)
                        || parameters.construction !== ASN1Construction.primitive
                        || parameters.value.length !== 0) return diagnostic();
                    hashAlg.parameters = null;
                }
                return {
                    hashAlg,
                    authorityRandom: encodeJEROctets(fields[1].octetString, encoding),
                    pEPSI: encodeJEROctets(fields[2].octetString, encoding),
                };
            }
            default:
                return diagnostic();
        }
    } catch (error) {
        if (error instanceof ASN1Error) return diagnostic();
        throw error;
    }
}
