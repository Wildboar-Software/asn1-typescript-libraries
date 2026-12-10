import { ASN1TagClass, type ASN1Element } from "@wildboar/asn1";
import { DER } from "@wildboar/asn1/functional";
import { getNameEncodedLength } from "@wildboar/dn";
import type { GeneralName } from "./GeneralName.ta.mjs";
import {
    definiteElementLength,
    tlvLength,
    utf8ByteLength,
} from "./encodedLength.mjs";
import { _encode_GeneralName } from "./GeneralName.ta.mjs";
import { requireOtherName, validateOtherNameElement } from "./otherNameValidation.mjs";

/**
 * @summary Length of the BER encoding of a `GeneralName`, without encoding it
 * @description
 *
 * Definite lengths, and a single-octet tag: every `GeneralName` alternative
 * is context class with a tag number below 31. An IA5 alternative, an
 * `iPAddress`, and a `registeredID` are sized from their content bytes.
 * `directoryName` is an explicit `[4]` wrapped around `getNameEncodedLength`.
 * `otherName` is the `INSTANCE OF` sequence (the type-id, then the value
 * tagged `[0]`). `ediPartyName` uses `EDIPartyName.getEncodedLength()`, which
 * is the same number of bytes: implicit `[5]` only replaces the sequence's
 * tag.
 *
 * `x400Address` is the exception. `@wildboar/or-address` has no length
 * calculator, so this encodes that one alternative and counts the bytes.
 *
 * @param gn The general name
 * @returns The number of bytes `_encode_GeneralName` would produce
 * @throws {ASN1ConstructionError} If an `otherName` has an invalid structure.
 * @throws {ASN1CharactersError} If an EDI UniversalString has an unpaired surrogate.
 * @function
 */
export function getGeneralNameEncodedLength(gn: GeneralName): number {
    if ("otherName" in gn) {
        const other = requireOtherName(gn.otherName);
        return tlvLength(1,
            tlvLength(1, other.directReference.byteLength())
            + tlvLength(1, definiteElementLength(other.encoding)));
    }
    if ("rfc822Name" in gn) {
        return tlvLength(1, utf8ByteLength(gn.rfc822Name));
    }
    if ("dNSName" in gn) {
        return tlvLength(1, utf8ByteLength(gn.dNSName));
    }
    if ("x400Address" in gn) {
        return _encode_GeneralName(gn, DER).toBytes().length;
    }
    if ("directoryName" in gn) {
        return tlvLength(1, getNameEncodedLength(gn.directoryName));
    }
    if ("ediPartyName" in gn) {
        return gn.ediPartyName.getEncodedLength();
    }
    if ("uniformResourceIdentifier" in gn) {
        return tlvLength(1, utf8ByteLength(gn.uniformResourceIdentifier));
    }
    if ("iPAddress" in gn) {
        return tlvLength(1, gn.iPAddress.length);
    }
    if ("registeredID" in gn) {
        return tlvLength(1, gn.registeredID.byteLength());
    }
    const element = gn as ASN1Element;
    if (element.tagClass === ASN1TagClass.context && element.tagNumber === 0) {
        validateOtherNameElement(element);
    }
    return definiteElementLength(element);
}

export default getGeneralNameEncodedLength;
