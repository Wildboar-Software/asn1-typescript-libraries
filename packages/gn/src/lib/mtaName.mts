import {
    ASN1Construction, ASN1TagClass, ASN1UniversalType,
    isNumericString, isPrintableString,
    type ASN1Element,
} from "@wildboar/asn1";
import { BER, _decodeSequence, _encodeIA5String, _encodeNumericString, _encodePrintableString, _encodeSequence } from "@wildboar/asn1/functional";
import {
    _encode_AdministrationDomainName, _encode_CountryName,
    normalizeCountryChoice, normalizeNumericOrPrintable,
} from "@wildboar/or-address";
import { isIA5String } from "./ia5.mjs";

/** @internal X.402 Annex B: { joint-iso-itu-t mhs(6) arch(5) 6 0 }. */
export const MTA_NAME_OID = "2.6.5.6.0";

type Choice = { numeric: string } | { printable: string };
type Country = { "x121-dcc-code": string } | { "iso-3166-alpha2-code": string };
export type MTANameJER = {
    domain: {
        "country-name": Country;
        "administration-domain-name": Choice;
        "private-domain-identifier"?: Choice;
    };
    "mta-name": string;
};

function choice(el: ASN1Element | undefined): Choice | undefined {
    if (!el || el.tagClass !== ASN1TagClass.universal) {
        return undefined;
    }
    if (el.tagNumber === ASN1UniversalType.numericString) {
        const text = el.numericString;
        return isNumericString(text) ? { numeric: text } : undefined;
    }
    if (el.tagNumber === ASN1UniversalType.printableString) {
        const text = el.printableString;
        return isPrintableString(text) ? { printable: text } : undefined;
    }
    return undefined;
}

function explicitChoice(el: ASN1Element | undefined, tag: number): Choice | undefined {
    if (
        !el || el.tagClass !== ASN1TagClass.application || el.tagNumber !== tag
        || el.construction !== ASN1Construction.constructed
    ) {
        return undefined;
    }
    const child = el.inner;
    return choice(child);
}

/**
 * Decode the X.402 mta-name open value for JER and comparison.
 * 
 * ```asn1
 * mta-name OTHER-NAME ::= {
 *   SEQUENCE {domain    GlobalDomainIdentifier,
 *             mta-name  MTAName}
 *   IDENTIFIED BY  id-san-mta-name
 * }
 * 
 * GlobalDomainIdentifier ::= [APPLICATION 3]  SEQUENCE {
 *   country-name                CountryName,
 *   administration-domain-name  AdministrationDomainName,
 *   private-domain-identifier   PrivateDomainIdentifier OPTIONAL
 * }
 * 
 * AdministrationDomainName ::= [APPLICATION 2]  CHOICE {
 *   numeric    NumericString(SIZE (0..ub-domain-name-length)),
 *   printable  PrintableString(SIZE (0..ub-domain-name-length))
 * }
 * 
 * CountryName ::= [APPLICATION 1]  CHOICE {
 *   x121-dcc-code         NumericString(SIZE (ub-country-name-numeric-length)),
 *   iso-3166-alpha2-code  PrintableString(SIZE (ub-country-name-alpha-length))
 * }
 * 
 * PrivateDomainIdentifier ::= CHOICE {
 *   numeric    NumericString(SIZE (1..ub-domain-name-length)),
 *   printable  PrintableString(SIZE (1..ub-domain-name-length))
 * }
 * 
 * MTAName ::= IA5String(SIZE (1..ub-mta-name-length))
 * ```
 */
export function decodeMTAName(el: ASN1Element): MTANameJER | undefined {
    if (
        el.tagClass !== ASN1TagClass.universal
        || el.tagNumber !== ASN1UniversalType.sequence
        || el.construction !== ASN1Construction.constructed
    ) {
        return undefined;
    }
    const fields = _decodeSequence(el);
    if (fields.length !== 2) {
        return undefined;
    }
    const domain = fields[0]!;
    const mta = fields[1]!;
    if (
        domain.tagClass !== ASN1TagClass.application
        || domain.tagNumber !== 3
        || domain.construction !== ASN1Construction.constructed
        || mta.tagClass !== ASN1TagClass.universal
        || mta.tagNumber !== ASN1UniversalType.ia5String
    ) {
        return undefined;
    }
    const parts = _decodeSequence(domain);
    if (parts.length < 2 || parts.length > 3) {
        return undefined;
    }
    const country = explicitChoice(parts[0], 1);
    const admd = explicitChoice(parts[1], 2);
    const prmd = parts.length === 3
        ? choice(parts[2])
        : undefined
        ;
    const mtaText = mta.ia5String;
    if (
        !country
        || !admd
        || (parts.length === 3 && !prmd)
        || !isIA5String(mtaText)
    ) {
        return undefined;
    }
    return {
        domain: {
            "country-name": "numeric" in country
                ? { "x121-dcc-code": country.numeric }
                : { "iso-3166-alpha2-code": country.printable },
            "administration-domain-name": admd,
            ...(prmd ? { "private-domain-identifier": prmd } : {}),
        },
        "mta-name": mtaText,
    };
}

function object(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readChoice(value: unknown, numeric: string, printable: string): Choice {
    if (!object(value) || Object.keys(value).length !== 1) {
        throw new SyntaxError("invalid mta-name choice");
    }
    const n = Object.hasOwn(value, numeric) ? value[numeric] : undefined;
    const p = Object.hasOwn(value, printable) ? value[printable] : undefined;
    if (typeof n === "string" && isNumericString(n)) {
        return { numeric: n };
    }
    if (typeof p === "string" && isPrintableString(p)) {
        return { printable: p };
    }
    throw new SyntaxError("invalid mta-name choice");
}

/** Encode the schema-shaped JSON form without applying matching normalization. */
export function encodeMTAName(value: unknown): ASN1Element {
    if (
        !object(value) || Object.keys(value).length !== 2
        || !Object.hasOwn(value, "mta-name")
        || !Object.hasOwn(value, "domain")
        || typeof value["mta-name"] !== "string" || !isIA5String(value["mta-name"])
        || !object(value["domain"])
    ) {
        throw new SyntaxError("invalid mta-name JSON");
    }
    const domain = value["domain"];
    const keys = Object.keys(domain);
    if (
        keys.some((k) => !["country-name", "administration-domain-name", "private-domain-identifier"].includes(k))
        || !Object.hasOwn(domain, "country-name")
        || !Object.hasOwn(domain, "administration-domain-name")
    ) {
        throw new SyntaxError("invalid mta-name domain");
    }
    const country = readChoice(domain["country-name"], "x121-dcc-code", "iso-3166-alpha2-code");
    const admd = readChoice(domain["administration-domain-name"], "numeric", "printable");
    const prmd = Object.hasOwn(domain, "private-domain-identifier")
        ? readChoice(domain["private-domain-identifier"], "numeric", "printable") : undefined;
    const encodedDomain = _encodeSequence([
        _encode_CountryName("numeric" in country
            ? { x121_dcc_code: country.numeric } : { iso_3166_alpha2_code: country.printable }, BER),
        _encode_AdministrationDomainName(admd, BER),
        ...(prmd ? [("numeric" in prmd ? _encodeNumericString(prmd.numeric, BER)
            : _encodePrintableString(prmd.printable, BER))] : []),
    ], BER);
    encodedDomain.tagClass = ASN1TagClass.application;
    encodedDomain.tagNumber = 3;
    return _encodeSequence([encodedDomain, _encodeIA5String(value["mta-name"], BER)], BER);
}

/**
 * Partial equality policy: X.402 domain normalization and exact MTAName text.
 */
export function mtaNameKey(el: ASN1Element): string | undefined {
    const value = decodeMTAName(el);
    if (!value) {
        return undefined;
    }
    const domain = value.domain;
    const country = domain["country-name"];
    const numeric = "x121-dcc-code" in country;
    const normalizedCountry = normalizeCountryChoice(numeric
        ? { x121_dcc_code: country["x121-dcc-code"] }
        : { iso_3166_alpha2_code: country["iso-3166-alpha2-code"] });
    if (normalizedCountry === null) {
        return undefined;
    }
    // An unmapped DCC remains distinct from an ISO value.
    const countryKey = numeric && /^[0-9]+$/.test(normalizedCountry)
        ? ["dcc", normalizedCountry] : ["iso", normalizedCountry];
    const admd = domain["administration-domain-name"];
    const prmd = domain["private-domain-identifier"];
    return JSON.stringify([
        countryKey,
        normalizeNumericOrPrintable("numeric" in admd ? admd.numeric : admd.printable),
        prmd ? normalizeNumericOrPrintable("numeric" in prmd ? prmd.numeric : prmd.printable) : null,
        value["mta-name"],
    ]);
}
