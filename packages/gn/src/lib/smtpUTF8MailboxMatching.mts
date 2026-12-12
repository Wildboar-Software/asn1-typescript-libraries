import {
    ASN1TagClass,
    ASN1UniversalType,
    type ASN1Element,
    type External,
} from "@wildboar/asn1";
import { domainKey } from "./domainKey.mjs";
import { isIA5String } from "./ia5.mjs";
import { isValidOtherName } from "./otherNameValidation.mjs";
import { _decodeUTF8String } from "@wildboar/asn1/functional";

/** @internal */
export const SMTP_UTF8_MAILBOX_OID: string = "1.3.6.1.5.5.7.8.9";

function readMailbox(value: ASN1Element): string | undefined {
    if (
        value.tagClass !== ASN1TagClass.universal
        || value.tagNumber !== ASN1UniversalType.utf8String
    ) {
        return undefined;
    }
    return _decodeUTF8String(value);
}

/** RFC 8398 §5 requires an octet-for-octet match between two mailbox values. */
export function smtpUTF8MailboxKey(value: ASN1Element): string | undefined {
    // Strict UTF-8 decoding is injective, so string equality matches octet equality.
    return readMailbox(value);
}

function splitMailbox(text: string): { local: string; domain: string } | undefined {
    const at = text.lastIndexOf("@");
    if (at <= 0 || at === text.length - 1) return undefined;
    return { local: text.slice(0, at), domain: text.slice(at + 1) };
}

/** @internal A shared key for the opt-in cross-form comparison. */
export function crossFormMailboxKey(text: string): string | undefined {
    const mailbox = splitMailbox(text);
    if (!mailbox || !isIA5String(mailbox.local)) return undefined;
    const domain = domainKey(mailbox.domain);
    return domain === undefined ? undefined : `mailbox:${JSON.stringify([mailbox.local, domain])}`;
}

/** @internal Compare certificate mailbox forms without changing local-parts. */
export function smtpUTF8MailboxMatchesRfc822(otherName: External, rfc822: string): boolean {
    if (!isValidOtherName(otherName) || otherName.directReference.toString() !== SMTP_UTF8_MAILBOX_OID
        || !isIA5String(rfc822)) return false;
    const smtpValue = readMailbox(otherName.encoding);
    if (smtpValue === undefined) return false;
    const smtpKey = crossFormMailboxKey(smtpValue);
    return smtpKey !== undefined && smtpKey === crossFormMailboxKey(rfc822);
}
