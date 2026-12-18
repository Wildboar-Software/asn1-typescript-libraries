import {
    ASN1Construction,
    ASN1TagClass,
    ASN1UniversalType,
    type ASN1Element,
} from "@wildboar/asn1";
import { _decodeOctetString, _decodeSequence } from "@wildboar/asn1/functional";
import { elementKey } from "./compareElements.mjs";
import { bytesToHex } from "./hex.mjs";

function hasTag(
    el: ASN1Element | undefined,
    tag: ASN1UniversalType
): el is ASN1Element {
    return el !== undefined
        && el.tagClass === ASN1TagClass.universal
        && el.tagNumber === tag
        ;
}

function sequence(el: ASN1Element | undefined): ASN1Element[] | undefined {
    return (
        hasTag(el, ASN1UniversalType.sequence)
        && el.construction === ASN1Construction.constructed
    )
        ? _decodeSequence(el)
        : undefined
        ;
}

function oid(el: ASN1Element | undefined): string | undefined {
    return (
        hasTag(el, ASN1UniversalType.objectIdentifier)
        && el.construction === ASN1Construction.primitive
    )
        ? el.objectIdentifier.toString()
        : undefined
        ;
}

function octets(el: ASN1Element | undefined): string | undefined {
    return hasTag(el, ASN1UniversalType.octetString)
        ? bytesToHex(_decodeOctetString(el))
        : undefined
        ;
}

/**
 * RFC 4108 §5 identifies a module by hardware type and serial-number octets.
 * 
 * ```asn1
 * HardwareModuleName ::= SEQUENCE {
 *     hwType OBJECT IDENTIFIER,
 *     hwSerialNum OCTET STRING }
 * ```
 */
export function hardwareModuleNameKey(value: ASN1Element): string | undefined {
    const fields = sequence(value);
    if (!fields || fields.length !== 2) {
        return undefined;
    }
    const type = oid(fields[0]);
    const serial = octets(fields[1]);
    if (type === undefined || serial === undefined) {
        return undefined;
    }
    return JSON.stringify([type, serial]);
}

// RFC 4055 §2.1 accepts absent and NULL parameters as equivalent for these hashes.
const HASHES_WITH_OPTIONAL_NULL = new Set([
    "1.3.14.3.2.26", // SHA-1
    "2.16.840.1.101.3.4.2.1", // SHA-256
    "2.16.840.1.101.3.4.2.2", // SHA-384
    "2.16.840.1.101.3.4.2.3", // SHA-512
    "2.16.840.1.101.3.4.2.4", // SHA-224
]);

/**
 * Compare SIM values, not the protected identities they may represent.
 * 
 * ```asn1
 * SIM ::= SEQUENCE {
 *             hashAlg          AlgorithmIdentifier,
 *             authorityRandom  OCTET STRING,   -- RA-chosen random number
 *                                              -- used in computation of
 *                                              -- pEPSI
 *             pEPSI            OCTET STRING    -- hash of HashContent
 *                                              -- with algorithm hashAlg
 *         }
 * ```
 */
export function simKey(value: ASN1Element): string | undefined {
    const fields = sequence(value);
    if (!fields || fields.length !== 3) {
        return undefined;
    }
    const algorithm = sequence(fields[0]);
    if (!algorithm || algorithm.length < 1 || algorithm.length > 2) {
        return undefined;
    }
    const type = oid(algorithm[0]);
    const random = octets(fields[1]);
    const pepsi = octets(fields[2]);
    if (type === undefined || random === undefined || pepsi === undefined) {
        return undefined;
    }
    const parameter = algorithm[1];
    const isNull = hasTag(parameter, ASN1UniversalType.nill)
        && parameter.construction === ASN1Construction.primitive
        && parameter.value.length === 0;
    const params = (
        parameter === undefined
        || (HASHES_WITH_OPTIONAL_NULL.has(type) && isNull)
    )
        ? null
        : elementKey(parameter)
        ;
    return JSON.stringify([type, params, random, pepsi]);
}

/**
 * RFC 10031 §3.3 compares MACAddress content octets.
 * 
 * ```asn1
 * MACAddress ::= OCTET STRING (SIZE (6 | 8 | 12 | 16))
 * ```
 */
export function macAddressKey(value: ASN1Element): string | undefined {
    return octets(value);
}
