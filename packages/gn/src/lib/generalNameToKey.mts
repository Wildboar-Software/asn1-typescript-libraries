import type { External } from "@wildboar/asn1";
import { DER } from "@wildboar/asn1/functional";
import { nameToKey, type StringifyAttributeTypeAndValue } from "@wildboar/dn";
import { _encode_ORAddress } from "@wildboar/or-address";
import { elementKey } from "./compareElements.mjs";
import type { GeneralName } from "./GeneralName.ta.mjs";
import { bytesToHex } from "./hex.mjs";
import { dnsKey, rfc822Key, uriKey } from "./stringMatch.mjs";
import { requireOtherName } from "./otherNameValidation.mjs";
import { otherNameNormalizer } from "./otherNameMatching.mjs";
import { PERMANENT_IDENTIFIER_OID, permanentIdentifierKey } from "./permanentIdentifierMatching.mjs";

/**
 * @summary A key for comparing many `GeneralName`s
 * @description
 *
 * For a `Map` or a `Set`. Building the string allocates, and that is
 * expected: this is the many-to-many path. The key is the CHOICE alternative,
 * a colon, and a normalized value. Directory-name keys are heuristic by
 * default and do not always agree with {@link compareGeneralName}.
 *
 * `rfc822Name` keeps the local-part as written and lowercases only `A`-`Z` in
 * the domain. `dNSName` lowercases `A`-`Z`. URI keys use the same approximate
 * normalization as `compareGeneralName` and are opaque. WHATWG URL can merge
 * distinct inputs; inputs URL cannot parse compare exactly. `directoryName`
 * uses `nameToKey`.
 * XmppAddr and SRVName `otherName` keys use the same preparation as
 * {@link compareGeneralName}. PermanentIdentifier keys are supported only when
 * both its identifier and assigner are explicit; other cases require
 * certificate context and pairwise comparison. Other otherName types use their
 * ASN.1 value.
 * `ediPartyName` uses `EDIPartyName.toKey()`. `x400Address` is `#` and the
 * hexadecimal DER encoding. This is not an O/R-address matching key: distinct
 * encodings can match, and an unsupported address can have a key despite not
 * matching itself. Alternative-repertoire matching is not transitive, so no
 * single equality key can reproduce it.
 *
 * A supplied `stringifyAtav` can override directory attribute keys. It must
 * return a complete, escaped attribute-type-and-value key consistent with the
 * intended equality rule. Returning `undefined` uses the DN heuristic for
 * that attribute.
 *
 * @param gn The general name
 * @param stringifyAtav Optional directory attribute key formatter
 * @returns A string that can be used as a map key
 * @throws {ASN1ConstructionError} If an `otherName` has an invalid structure.
 * @throws {SyntaxError} If an XmppAddr or SRVName cannot be prepared, or a
 * PermanentIdentifier is malformed or requires certificate context.
 * @function
 */
export function generalNameToKey(
    gn: GeneralName,
    stringifyAtav?: StringifyAttributeTypeAndValue,
): string {
    if ("otherName" in gn) {
        return otherNameKey(gn.otherName);
    }
    if ("rfc822Name" in gn) {
        return `rfc822Name:${rfc822Key(gn.rfc822Name)}`;
    }
    if ("dNSName" in gn) {
        return `dNSName:${dnsKey(gn.dNSName)}`;
    }
    if ("x400Address" in gn) {
        return `x400Address:#${bytesToHex(_encode_ORAddress(gn.x400Address, DER).toBytes())}`;
    }
    if ("directoryName" in gn) {
        // Array.prototype.map passes an index as its second argument. Existing
        // callers use map(generalNameToKey), so only a function is a formatter.
        const stringify = typeof stringifyAtav === "function" ? stringifyAtav : undefined;
        return `directoryName:${nameToKey(gn.directoryName, stringify)}`;
    }
    if ("ediPartyName" in gn) {
        return `ediPartyName:${gn.ediPartyName.toKey()}`;
    }
    if ("uniformResourceIdentifier" in gn) {
        return `uniformResourceIdentifier:${uriKey(gn.uniformResourceIdentifier)}`;
    }
    if ("iPAddress" in gn) {
        return `iPAddress:${bytesToHex(gn.iPAddress)}`;
    }
    if ("registeredID" in gn) {
        return `registeredID:${gn.registeredID.toString()}`;
    }
    return `_unrecognized:${elementKey(gn)}`;
}

function otherNameKey(otherName: External): string {
    const valid = requireOtherName(otherName);
    const typeId = valid.directReference.toString();
    if (typeId === PERMANENT_IDENTIFIER_OID) {
        const normalized = permanentIdentifierKey(valid.encoding);
        if (normalized === undefined) {
            throw new SyntaxError("PermanentIdentifier is malformed or requires certificate context");
        }
        return `otherName:${typeId}#${normalized}`;
    }
    const normalize = otherNameNormalizer(typeId);
    if (!normalize) return `otherName:${typeId}#${elementKey(valid.encoding)}`;
    const normalized = normalize(valid.encoding);
    if (normalized === undefined) throw new SyntaxError("invalid otherName value for matching");
    return `otherName:${typeId}#${normalized}`;
}

export default generalNameToKey;
