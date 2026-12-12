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
import { crossFormMailboxKey, SMTP_UTF8_MAILBOX_OID } from "./smtpUTF8MailboxMatching.mjs";

/** Options for GeneralName key generation. */
export type GeneralNameKeyOptions = {
    matchSmtpUTF8MailboxToRfc822Name?: boolean | undefined;
};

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
 * XmppAddr, SRVName, NAIRealm and SmtpUTF8Mailbox `otherName` keys agree with
 * {@link compareGeneralName} within each form. The optional
 * SmtpUTF8Mailbox/rfc822Name cross-form option produces shared mailbox keys,
 * but may also merge distinct same-form mailbox values whose domains normalize
 * alike. PermanentIdentifier keys are supported only when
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
 * @param stringifyAtavOrOptions Optional directory attribute formatter or key options
 * @param options Key options when a formatter is supplied
 * @returns A string that can be used as a map key
 * @throws {ASN1ConstructionError} If an `otherName` has an invalid structure.
 * @throws {SyntaxError} If an XmppAddr, SRVName, NAIRealm or SmtpUTF8Mailbox
 * cannot be prepared, or a PermanentIdentifier is malformed or requires context.
 * @function
 */
export function generalNameToKey(
    gn: GeneralName,
    stringifyAtavOrOptions?: StringifyAttributeTypeAndValue | GeneralNameKeyOptions,
    options?: GeneralNameKeyOptions,
): string {
    const stringifyAtav = typeof stringifyAtavOrOptions === "function" ? stringifyAtavOrOptions : undefined;
    const keyOptions = typeof stringifyAtavOrOptions === "function"
        ? options : (typeof stringifyAtavOrOptions === "object" && stringifyAtavOrOptions !== null)
            ? stringifyAtavOrOptions : options;
    if ("otherName" in gn) {
        return otherNameKey(gn.otherName, keyOptions);
    }
    if ("rfc822Name" in gn) {
        const key = rfc822Key(gn.rfc822Name);
        return (keyOptions?.matchSmtpUTF8MailboxToRfc822Name && crossFormMailboxKey(gn.rfc822Name))
            || `rfc822Name:${key}`;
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

function otherNameKey(otherName: External, options?: GeneralNameKeyOptions): string {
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
    if (options?.matchSmtpUTF8MailboxToRfc822Name && typeId === SMTP_UTF8_MAILBOX_OID) {
        return crossFormMailboxKey(normalized) ?? `otherName:${typeId}#${normalized}`;
    }
    return `otherName:${typeId}#${normalized}`;
}

export default generalNameToKey;
