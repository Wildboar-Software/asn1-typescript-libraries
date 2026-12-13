import {
    ASN1Construction,
    ASN1Error,
    ASN1TagClass,
    ASN1UniversalType,
    DERElement,
    type ASN1Element,
} from "@wildboar/asn1";
import { prepString } from "@wildboar/dn";
import { _decodeIA5String, _decodeUTF8String } from "@wildboar/asn1/functional";
import { domainKey } from "./domainKey.mjs";
import { decodeIA5String } from "./ia5.mjs";
import { SMTP_UTF8_MAILBOX_OID, smtpUTF8MailboxKey } from "./smtpUTF8MailboxMatching.mjs";
import { bundleEIDKey } from "./bundleEIDMatching.mjs";
import { hardwareModuleNameKey, macAddressKey, simKey } from "./structuredOtherNameMatching.mjs";
import { MTA_NAME_OID, mtaNameKey } from "./mtaName.mjs";

type OtherNameNormalizer = (value: ASN1Element) => string | undefined;

// A single registry keeps type-specific comparison and key generation aligned.
// Types without an entry continue to use opaque ASN.1 element comparison.
const normalizers: ReadonlyMap<string, OtherNameNormalizer> = new Map([
    [MTA_NAME_OID, mtaNameKey],
    ["1.3.6.1.4.1.311.20.2.3", utf8StringKey], // Microsoft UPN
    ["1.3.6.1.5.5.7.8.4", hardwareModuleNameKey],
    ["1.3.6.1.5.5.7.8.5", xmppAddrKey],
    ["1.3.6.1.5.5.7.8.6", simKey],
    ["1.3.6.1.5.5.7.8.7", srvNameKey],
    ["1.3.6.1.5.5.7.8.8", utf8StringKey], // NAIRealm
    [SMTP_UTF8_MAILBOX_OID, smtpUTF8MailboxKey],
    ["1.3.6.1.5.5.7.8.10", acpNodeNameKey],
    ["1.3.6.1.5.5.7.8.11", bundleEIDNormalizer],
    ["1.3.6.1.5.5.7.8.12", macAddressKey],
]);

/** @internal */
export function otherNameNormalizer(typeId: string): OtherNameNormalizer | undefined {
    return normalizers.get(typeId);
}

function utf8StringKey(value: ASN1Element): string | undefined {
    return value.tagClass === ASN1TagClass.universal && value.tagNumber === ASN1UniversalType.utf8String
        ? _decodeUTF8String(value) : undefined;
}

function ia5StringKey(value: ASN1Element): string | undefined {
    return value.tagClass === ASN1TagClass.universal && value.tagNumber === ASN1UniversalType.ia5String
        ? _decodeIA5String(value) : undefined;
}

function bundleEIDNormalizer(value: ASN1Element): string | undefined {
    const text = ia5StringKey(value);
    return text === undefined ? undefined : bundleEIDKey(text);
}

/**
 * RFC 8994 specifies case-insensitive hexadecimal addresses and domain names,
 * but not a complete equality rule for AcpNodeName. Preserve extensions
 * exactly; their semantics are defined by future specifications.
 */
function acpNodeNameKey(value: ASN1Element): string | undefined {
    const text = ia5StringKey(value);
    if (text === undefined) {
        return undefined;
    }
    const at = text.indexOf("@");
    if (at < 0 || at !== text.lastIndexOf("@")) {
        // Malformed: not exactly one "@"
        return JSON.stringify([text]);
    }
    const local = text.slice(0, at);
    const plus = local.indexOf("+");
    const address = plus < 0 ? local : local.slice(0, plus);
    const remainder = plus < 0 ? "" : local.slice(plus + 1);
    const nextPlus = remainder.indexOf("+");
    const rsub = nextPlus < 0 ? remainder : remainder.slice(0, nextPlus);
    const extensions = nextPlus < 0 ? "" : remainder.slice(nextPlus);
    const domainpart = text.slice(at + 1);
    return JSON.stringify([
        /^[0-9a-f]{32}$/i.test(address)
            ? address.toLowerCase()
            : address,
        rsub.toLowerCase(),
        extensions,
        domainpart.toLowerCase(),
    ]);
}

const DNS_LABEL = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/;
const SERVICE_LABEL = /^_[A-Za-z0-9](?:[A-Za-z0-9-]{0,60}[A-Za-z0-9])?$/;

function isDNSName(value: string): boolean {
    const name = value.endsWith(".") ? value.slice(0, -1) : value;
    return name.length > 0 && name.length <= 253
        && name.split(".").every((label) => DNS_LABEL.test(label));
}

/** Normalize RFC 4985 names and its service-only or domain-only constraints. */
function srvNameKey(value: ASN1Element): string | undefined {
    if (value.tagClass !== ASN1TagClass.universal || value.tagNumber !== ASN1UniversalType.ia5String
        || (DERElement.isElement(value) && value.construction === ASN1Construction.constructed)) {
        return undefined;
    }
    let text: string;
    try {
        text = decodeIA5String(value);
    } catch (error) {
        if (error instanceof ASN1Error) return undefined;
        throw error;
    }
    if (text.startsWith("_")) {
        const dot = text.indexOf(".");
        const service = dot < 0 ? text : text.slice(0, dot);
        if (!SERVICE_LABEL.test(service) || (dot >= 0 && !isDNSName(text.slice(dot + 1)))) {
            return undefined;
        }
    } else if (!isDNSName(text)) {
        return undefined;
    }
    // RFC 4985 §3 calls for an exact, ASCII case-insensitive match.
    return text.toLowerCase();
}

/**
 * Prepare localpart and resourcepart with X.520 string preparation, and use
 * guarded runtime IDNA conversion for the domainpart. This is an
 * approximation, not a complete implementation of XMPP address preparation.
 */
function xmppAddrKey(value: ASN1Element): string | undefined {
    if (value.tagClass !== ASN1TagClass.universal || value.tagNumber !== ASN1UniversalType.utf8String
        || (DERElement.isElement(value) && value.construction === ASN1Construction.constructed)) {
        return undefined;
    }
    const text = _decodeUTF8String(value);
    const slash = text.indexOf("/");
    const bare = slash < 0 ? text : text.slice(0, slash);
    const at = bare.indexOf("@");
    if (at === 0 || (at >= 0 && bare.indexOf("@", at + 1) >= 0)) return undefined;
    const domain = at < 0 ? bare : bare.slice(at + 1);
    const normalizedDomain = domainKey(domain);
    if (normalizedDomain === undefined) return undefined;
    const local = at < 0 ? undefined : prepString(bare.slice(0, at), { caseFold: true });
    if (at >= 0 && local === undefined) return undefined;
    const resource = slash < 0 ? undefined : prepString(text.slice(slash + 1));
    if (slash >= 0 && resource === undefined) return undefined;

    // JSON framing preserves absent parts and delimiters inside a resource.
    return JSON.stringify([local ?? null, normalizedDomain, resource ?? null]);
}
