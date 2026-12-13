/**
 * Parse IETF RFC 1685 labelled O/R addresses and RFC 2156 MIXER
 * `std-or-address` strings into `ORAddress` (ITU-T X.402 (1999), §18;
 * display conventions are not defined by X.402 itself).
 */
import {
    PresentationAddress,
} from "@wildboar/presentation-address";
import { stringToTeletex } from "@wildboar/teletex";
import {
    ORAddress,
    type CountryName,
    PersonalName,
    type AdministrationDomainName,
    type PrivateDomainName,
    _decode_BuiltInDomainDefinedAttributes,
    _encode_BuiltInDomainDefinedAttributes,
    _decode_BuiltInStandardAttributes,
    _encode_BuiltInStandardAttributes,
    _decode_ExtensionAttributes,
    _encode_ExtensionAttributes,
    _decode_TeletexPersonalName,
    universal_personal_name,
    _decode_UniversalPersonalName,
    universal_organization_name,
    universal_organizational_unit_names,
    common_name,
    universal_common_name,
    extended_network_address,
    terminal_type,
    universal_domain_defined_attributes,
    pds_name,
    physical_delivery_country_name,
    postal_code,
    physical_delivery_office_name,
    universal_physical_delivery_office_name,
    physical_delivery_office_number,
    universal_physical_delivery_office_number,
    extension_OR_address_components,
    universal_extension_OR_address_components,
    physical_delivery_personal_name,
    universal_physical_delivery_personal_name,
    physical_delivery_organization_name,
    universal_physical_delivery_organization_name,
    extension_physical_delivery_address_components,
    universal_extension_physical_delivery_address_components,
    unformatted_postal_address,
    universal_unformatted_postal_address,
    street_address,
    universal_street_address,
    post_office_box_address,
    universal_post_office_box_address,
    poste_restante_address,
    universal_poste_restante_address,
    unique_postal_name,
    universal_unique_postal_name,
    local_postal_attributes,
    universal_local_postal_attributes,
    PDSParameter,
    type PostalCode,
    BuiltInDomainDefinedAttribute,
    TeletexDomainDefinedAttribute,
    TeletexPersonalName,
    UniversalPersonalName,
    UniversalOrBMPString,
    UnformattedPostalAddress,
    UniversalDomainDefinedAttribute,
    type NetworkAddress,
    type TerminalIdentifier,
    type OrganizationName,
    type NumericUserIdentifier,
    type OrganizationalUnitNames,
    BuiltInStandardAttributes,
    ExtendedNetworkAddress_e163_4_address,
    ExtensionAttribute,
    type EXTENSION_ATTRIBUTE,
    type UniversalPDSParameter,
    ub_common_name_length,
    ub_organization_name_length,
    ub_organizational_unit_name_length,
    ub_organizational_units,
    ub_pds_name_length,
    ub_pds_parameter_length,
    ub_postal_code_length,
    ub_pds_physical_address_lines,
    ub_unformatted_address_length,
    ub_domain_defined_attribute_type_length,
    ub_domain_defined_attribute_value_length,
    ub_domain_defined_attributes,
    ub_universal_surname_length,
    ub_universal_given_name_length,
    ub_universal_initials_length,
    ub_universal_generation_qualifier_length,
    ub_integer_options,
    ub_e163_4_number_length,
    ub_e163_4_sub_address_length,
} from "./modules/PkiPmiExternalDataTypes/index.mjs";
import {
    isPrintableCharacter,
    type INTEGER,
    isNumericString,
    isPrintableString,
} from "@wildboar/asn1";
import {
    rfc1685LabelValuePairs,
    rfc2156LabelValuePairs,
    hasTeletexCharacterSetSwitching,
    type AddressComponent,
} from "./utils.mjs";
import * as $ from "@wildboar/asn1/functional";
import { term_type_from_str } from "./display.mjs";
import { splitPostalAddressLines } from "./postalAddress.mjs";

// This should also work for PhysicalDeliveryCountryName.
export function countryNameFromString(s: string): CountryName {
    if (s.slice(0, 2).toUpperCase() === "C=") {
        s = s.slice(2).trimStart();
    }
    if (s.length === 3 && /^[0-9]{3}$/.test(s)) {
        return { x121_dcc_code: s };
    }
    if (s.length == 2 && /^[A-Za-z]{2}$/.test(s)) {
        return { iso_3166_alpha2_code: s.toUpperCase() };
    }
    throw new Error("invalid country name");
}

function validateExtensionText(value: string, max: INTEGER, field: string): void {
    let length = 0;
    for (const character of value) {
        const codePoint = character.codePointAt(0)!;
        if (codePoint >= 0xd800 && codePoint <= 0xdfff) {
            throw new SyntaxError(`${field} contains an unpaired surrogate`);
        }
        if (++length > max) {
            throw new RangeError(`${field} must be ${max} characters or less`);
        }
    }
    if (length === 0) {
        throw new RangeError(`${field} must not be empty`);
    }
}

export function pdsParameterFromString(s: string): PDSParameter {
    validateExtensionText(s, ub_pds_parameter_length, "PDS parameter");
    if (Array.from(s).every((c) => isPrintableCharacter(c.charCodeAt(0)))) {
        return new PDSParameter(s);
    }
    return new PDSParameter(undefined, stringToTeletex(s));
}

export function postalCodeFromString(s: string): PostalCode | null {
    if (s.length === 0 || s.length > ub_postal_code_length) {
        return null;
    }
    if (Array.from(s).every((c) => isPrintableCharacter(c.charCodeAt(0)))) {
        return { printable_code: s };
    }
    if (isNumericString(s)) {
        return { numeric_code: s };
    }
    return null;
}

export interface NameComponents {
    givenName: string | undefined;
    initials: string | undefined;
    surname: string | undefined;
    generationQualifier: string | undefined;
}

function getNameComponents(s: string): NameComponents | null {
    let givenName: string | undefined;
    let initials: string | undefined;
    let surname: string | undefined;
    let generationQualifier: string | undefined;
    for (const component of rfc1685LabelValuePairs(s.trimStart())) {
        if (component === null) {
            return null;
        }
        const [label, value] = component;
        if (value.length === 0) {
            return null;
        }
        switch (label.toUpperCase()) {
            case "G":
                if (typeof givenName !== "undefined") {
                    return null;
                }
                givenName = value;
                break;
            case "I":
                if (typeof initials !== "undefined") {
                    return null;
                }
                initials = value;
                break;
            case "S":
                if (typeof surname !== "undefined") {
                    return null;
                }
                surname = value;
                break;
            case "Q":
            case "GQ":
                if (typeof generationQualifier !== "undefined") {
                    return null;
                }
                generationQualifier = value;
                break;
            default:
                return null;
        }
    }
    return { givenName, initials, surname, generationQualifier };
}

export function personalNameFromString(s: string): PersonalName | null {
    const name = getNameComponents(s);
    if (!name) {
        return null;
    }
    const {
        givenName,
        initials,
        surname,
        generationQualifier,
    } = name;
    if (
        !surname
        || (givenName && !isPrintableString(givenName))
        || (initials && !isPrintableString(initials))
        || (surname && !isPrintableString(surname))
        || (generationQualifier && !isPrintableString(generationQualifier))
    ) {
        return null;
    }
    return new PersonalName(
        surname,
        givenName,
        initials,
        generationQualifier,
    );
}

function domainDefinedAttributeParts(s: string): AddressComponent | null {
    const pairs = rfc1685LabelValuePairs(s.trimStart(), true);
    const first = pairs.next();
    if (first.done === true || first.value === null || !pairs.next().done) {
        return null;
    }
    const [rawLabel, value] = first.value;
    const label = rawLabel.slice(0, 4).toUpperCase() === "DDA:" ? rawLabel.slice(4) : rawLabel;
    if (!label || !value) {
        return null;
    }
    return [label, value];
}

export function builtInDomainDefinedAttributeFromString(s: string): BuiltInDomainDefinedAttribute | null {
    const parts = domainDefinedAttributeParts(s);
    if (!parts) {
        return null;
    }
    const [label, value] = parts;
    if (!isPrintableString(label) || !isPrintableString(value)) {
        return null;
    }
    return new BuiltInDomainDefinedAttribute(label, value);
}

export function teletexDomainDefinedAttributeFromString(s: string): TeletexDomainDefinedAttribute | null {
    const parts = domainDefinedAttributeParts(s);
    if (!parts) {
        return null;
    }
    const [label, value] = parts;
    validateExtensionText(label, ub_domain_defined_attribute_type_length, "DDA type");
    validateExtensionText(value, ub_domain_defined_attribute_value_length, "DDA value");
    const typeBytes = stringToTeletex(label);
    const valueBytes = stringToTeletex(value);
    if (hasTeletexCharacterSetSwitching(typeBytes) || hasTeletexCharacterSetSwitching(valueBytes)) {
        throw new Error("Teletex character-set switching is not supported");
    }
    return new TeletexDomainDefinedAttribute(
        typeBytes,
        valueBytes,
    );
}

export function teletexPersonalNameFromString(s: string): TeletexPersonalName | null {
    const name = getNameComponents(s);
    if (!name) {
        return null;
    }
    const {
        givenName,
        initials,
        surname,
        generationQualifier,
    } = name;
    if (!surname) {
        return null;
    }
    return new TeletexPersonalName(
        stringToTeletex(surname),
        givenName ? stringToTeletex(givenName) : undefined,
        initials ? stringToTeletex(initials) : undefined,
        generationQualifier ? stringToTeletex(generationQualifier) : undefined,
    );
}

export function universalPersonalNameFromString(s: string): UniversalPersonalName | null {
    const name = getNameComponents(s);
    if (!name) {
        return null;
    }
    const {
        givenName,
        initials,
        surname,
        generationQualifier,
    } = name;
    if (!surname) {
        return null;
    }
    validateExtensionText(surname, ub_universal_surname_length, "UniversalPersonalName.surname");
    if (givenName !== undefined) {
        validateExtensionText(givenName, ub_universal_given_name_length, "UniversalPersonalName.given_name");
    }
    if (initials !== undefined) {
        validateExtensionText(initials, ub_universal_initials_length, "UniversalPersonalName.initials");
    }
    if (generationQualifier !== undefined) {
        validateExtensionText(
            generationQualifier, ub_universal_generation_qualifier_length,
            "UniversalPersonalName.generation_qualifier",
        );
    }
    return new UniversalPersonalName(
        new UniversalOrBMPString({ four_octets: surname }),
        givenName ? new UniversalOrBMPString({ four_octets: givenName }) : undefined,
        initials ? new UniversalOrBMPString({ four_octets: initials }) : undefined,
        generationQualifier ? new UniversalOrBMPString({ four_octets: generationQualifier }) : undefined,
    );
}

export function universalOrBMPStringFromString(s: string): UniversalOrBMPString | null {
    // We don't bother to check if the string can fit in two octets.
    return new UniversalOrBMPString({ four_octets: s });
}

/**
 * @summary Convert from a string representation based on
 * [IETF RFC 1685](https://www.rfc-editor.org/info/rfc1685/).
 * @description
 * 
 * This takes an IETF RFC 1685 string and converts it to a `UnformattedPostalAddress`.
 * @param s The string representation of this `UnformattedPostalAddress`.
 * @returns The `UnformattedPostalAddress`, or `null` for invalid lines.
 * @throws If non-printable text cannot be represented by the Teletex encoder.
 */
export function unformattedPostalAddressFromString(s: string): UnformattedPostalAddress | null {
    const slots: (string | undefined)[] = new Array(Number(ub_pds_physical_address_lines));
    for (const pair of rfc1685LabelValuePairs(s.trimStart())) {
        if (!pair) {
            return null;
        }
        const [rawLabel, value] = pair;
        const label = rawLabel.toUpperCase();
        const lineNumber = Number(label[4]);
        if (
            label.length !== 5
            || !label.startsWith("PD-A")
            || !Number.isInteger(lineNumber)
            || lineNumber < 1
            || lineNumber > ub_pds_physical_address_lines
            || slots[lineNumber - 1] !== undefined
            || value.length === 0
            || value.length > ub_unformatted_address_length
            || value.includes("\r")
            || value.includes("\n")
        ) {
            return null;
        }
        slots[lineNumber - 1] = value;
    }
    const lines = takeContiguousSlots(slots);
    if (!lines?.length) {
        return null;
    }
    if (lines.every(isPrintableString)) {
        if (lines.some((line) => line.length > ub_pds_parameter_length)) {
            return null;
        }
        return new UnformattedPostalAddress(lines);
    }
    const address = lines.join("\r\n");
    if (address.length > ub_unformatted_address_length) {
        return null;
    }
    return new UnformattedPostalAddress(undefined, stringToTeletex(address));
}

export function universalDomainDefinedAttributeFromString(s: string): UniversalDomainDefinedAttribute | null {
    const parts = domainDefinedAttributeParts(s);
    if (!parts) {
        return null;
    }
    const [label, value] = parts;
    validateExtensionText(label, ub_domain_defined_attribute_type_length, "DDA type");
    validateExtensionText(value, ub_domain_defined_attribute_value_length, "DDA value");
    return new UniversalDomainDefinedAttribute(
        new UniversalOrBMPString({ four_octets: label }),
        new UniversalOrBMPString({ four_octets: value }),
    );
}

export type ORAddressStringSyntax = 1685 | 2156;

export interface ORAddressFromStringOptions {
    rfc?: ORAddressStringSyntax;
}

const KEYWORD_ALIASES: ReadonlyMap<string, string> = new Map([
    ["C", "C"],
    ["ADMD", "ADMD"],
    ["A", "ADMD"],
    ["PRMD", "PRMD"],
    ["P", "PRMD"],
    ["O", "O"],
    ["OU", "OU"],
    ["OU1", "OU1"],
    ["OU2", "OU2"],
    ["OU3", "OU3"],
    ["OU4", "OU4"],
    ["G", "G"],
    ["I", "I"],
    ["S", "S"],
    ["GQ", "GQ"],
    ["Q", "GQ"],
    ["PN", "PN"],
    ["CN", "CN"],
    ["X121", "X121"],
    ["X.121", "X121"],
    ["UA-ID", "UA-ID"],
    ["N-ID", "UA-ID"],
    ["T-ID", "T-ID"],
    ["T-TY", "T-TY"],
    ["PD-PN", "PD-PN"],
    ["PD-EA", "PD-EA"],
    ["PD-EXT-ADDRESS", "PD-EA"],
    ["PD-ED", "PD-ED"],
    ["PD-EXT-DELIVERY", "PD-ED"],
    ["PD-OFN", "PD-OFN"],
    ["PD-OFFICE-NUM", "PD-OFN"],
    ["PD-OFFICE NUMBER", "PD-OFN"],
    ["PD-OF", "PD-OF"],
    ["PD-OFFICE", "PD-OF"],
    ["PD-O", "PD-O"],
    ["PD-S", "PD-S"],
    ["PD-STREET", "PD-S"],
    ["PD-A1", "PD-A1"],
    ["PD-A2", "PD-A2"],
    ["PD-A3", "PD-A3"],
    ["PD-A4", "PD-A4"],
    ["PD-A5", "PD-A5"],
    ["PD-A6", "PD-A6"],
    ["PD-ADDRESS", "PD-ADDRESS"],
    ["PD-A", "PD-ADDRESS"],
    ["PD-U", "PD-U"],
    ["PD-UNIQUE", "PD-U"],
    ["PD-L", "PD-L"],
    ["PD-LOCAL", "PD-L"],
    ["PD-R", "PD-R"],
    ["PD-RESTANTE", "PD-R"],
    ["PD-B", "PD-B"],
    ["PD-BOX", "PD-B"],
    ["PD-PC", "PD-PC"],
    ["PD-CODE", "PD-PC"],
    ["PD-SN", "PD-SN"],
    ["PD-SERVICE", "PD-SN"],
    ["PD-C", "PD-C"],
    ["NET-NUM", "NET-NUM"],
    ["E.164", "NET-NUM"],
    ["NET-SUB", "NET-SUB"],
    ["NET-PSAP", "NET-PSAP"],
    ["PSAP", "NET-PSAP"],
    ["ISDN", "ISDN"],
    ["RFC-822", "RFC-822"],
]);
const maxKeywordLength = Math.max(...Array.from(KEYWORD_ALIASES.keys(), (key) => key.length));

type DomainDefinedPair = {
    type: string;
    value: string;
};

type ClassifiedLabel =
    | { kind: "keyword"; canonical: string }
    | { kind: "dda-rfc1685"; type: string }
    | { kind: "dda-rfc2156"; type: string }
    | { kind: "dda-numbered"; index: number; type: string }
    | { kind: "unknown" };

function classifyLabel(label: string): ClassifiedLabel {
    const prefix = label.slice(0, 4).toUpperCase();
    if (prefix === "DDA:") {
        return { kind: "dda-rfc1685", type: label.slice(4) };
    }
    if (prefix === "DDA.") {
        return { kind: "dda-rfc2156", type: label.slice(4) };
    }
    const numbered = /^DD([1-4])[.:]/i.exec(label);
    if (numbered) {
        return {
            kind: "dda-numbered",
            index: Number.parseInt(numbered[1], 10),
            type: label.slice(4),
        };
    }
    const upper = label.slice(0, 3).toUpperCase();
    if (upper.startsWith("DD.")) {
        return { kind: "dda-rfc2156", type: label.slice(3) };
    }
    if (upper.startsWith("DD:")) {
        return { kind: "dda-rfc2156", type: label.slice(3) };
    }
    const canonical = label.length <= maxKeywordLength
        ? KEYWORD_ALIASES.get(label.toUpperCase())
        : undefined;
    if (canonical) {
        return { kind: "keyword", canonical };
    }
    return { kind: "unknown" };
}

// RFC 2156 defaults to Latin-1; ISO 2022 character-set switching is unsupported.
function decodeT61EncodedString(teletex: string, maxLength?: INTEGER): string {
    let result = "";
    const append = (octet: number): void => {
        if (octet > 255) {
            throw new SyntaxError("MIXER Teletex octet exceeds 255");
        }
        if ([0x0e, 0x0f, 0x19, 0x1b, 0x1d, 0x8e, 0x8f].includes(octet)) {
            throw new SyntaxError("MIXER Teletex character-set switching is not supported");
        }
        if (maxLength !== undefined && result.length >= maxLength) {
            throw new RangeError(`MIXER Teletex value must be ${maxLength} characters or less`);
        }
        result += String.fromCharCode(octet);
    };
    for (let i = 0; i < teletex.length;) {
        if (teletex[i] === "}") {
            throw new SyntaxError("Unexpected closing MIXER Teletex brace");
        }
        if (teletex[i] !== "{") {
            append(teletex.codePointAt(i)!);
            i++;
            continue;
        }
        const start = ++i;
        while (i < teletex.length && teletex[i] !== "}") {
            const digits = teletex.slice(i, i + 3);
            if (!/^[0-9]{3}$/.test(digits)) {
                throw new SyntaxError("Invalid MIXER Teletex octet");
            }
            append(Number.parseInt(digits, 10));
            i += 3;
        }
        if (i === start || teletex[i] !== "}") {
            throw new SyntaxError("Invalid MIXER Teletex group");
        }
        i++;
    }
    return result;
}

function parseTeletexAndOrPs(s: string, maxLength?: INTEGER): string | null {
    const starIdx = s.indexOf("*");
    if (starIdx === -1) {
        return s;
    }
    const printable = s.slice(0, starIdx);
    const teletex = s.slice(starIdx + 1);
    if (teletex.length === 0) {
        return (printable.length > 0)
            ? printable
            : null
            ;
    }
    const decoded = decodeT61EncodedString(teletex, maxLength);
    if (printable.length === 0) {
        return decoded;
    }
    if (printable === decoded) {
        return printable;
    }
    return decoded;
}

function interpretAttributeValue(
    s: string,
    rfc: ORAddressStringSyntax,
    maxLength?: INTEGER,
): string | null {
    if (rfc !== 2156) {
        return s;
    }
    return parseTeletexAndOrPs(s, maxLength);
}

/**
 * @param s Unformatted postal address string
 * @returns Strings representing the lines of the postal address.
 */
function parseUpaString(s: string): string[] | null {
    const starIdx = s.indexOf("*");
    const printablePart = (starIdx === -1)
        ? s
        : s.slice(0, starIdx)
        ;
    const teletexPart = (starIdx === -1)
        ? undefined
        : s.slice(starIdx + 1)
        ;
    const lines: string[] = [];
    if (printablePart.length) {
        let start = 0;
        for (let i = 0; i <= printablePart.length; i++) {
            if (i !== printablePart.length && printablePart[i] !== "|") {
                // A Unicode character occupies at most two UTF-16 code units.
                if (i - start >= 2 * Number(ub_unformatted_address_length)) {
                    throw new RangeError("Postal address line is too long");
                }
                continue;
            }
            if (lines.length >= ub_pds_physical_address_lines) return null;
            const line = printablePart.slice(start, i);
            validateExtensionText(line, ub_unformatted_address_length, "Postal address line");
            lines.push(line);
            start = i + 1;
        }
    }
    if (teletexPart !== undefined) {
        const decoded = decodeT61EncodedString(teletexPart, ub_unformatted_address_length);
        validateExtensionText(decoded, ub_unformatted_address_length, "Teletex postal address");
        const decodedLines = splitPostalAddressLines(decoded);
        if (lines.length === 0) {
            return decodedLines;
        }
    }
    return lines;
}

function numericOrPrintableDomain(
    value: string,
): AdministrationDomainName | PrivateDomainName | null {
    if (!isPrintableString(value)) {
        return null;
    }
    return /^[0-9 ]+$/.test(value)
        ? { numeric: value }
        : { printable: value }
        ;
}

function rfc2156TerminalTypeFromString(value: string): number | undefined {
    const match = /^[A-Za-z0-9-]*\(([0-9 ]+)\)$/.exec(value);
    // JavaScript's `$` can also match just before a final newline.
    if (!match || !value.endsWith(")")) {
        return undefined;
    }
    const digits = match[1].replaceAll(" ", "");
    if (!digits) {
        return undefined;
    }
    const number = Number(digits);
    return Number.isSafeInteger(number) && number <= ub_integer_options
        ? number
        : undefined;
}

function takeContiguousSlots(
    slots: (string | undefined)[],
): string[] | null {
    let max = -1;
    for (let i = 0; i < slots.length; i++) {
        if (typeof slots[i] !== "undefined") {
            max = i;
        }
    }
    if (max < 0) {
        return [];
    }
    const out: string[] = [];
    for (let i = 0; i <= max; i++) {
        const value = slots[i];
        if (typeof value === "undefined") {
            return null;
        }
        out.push(value);
    }
    return out;
}

function markUsed(
    usedLabels: Set<string>,
    canonical: string,
): boolean {
    if (usedLabels.has(canonical)) {
        return false;
    }
    usedLabels.add(canonical);
    return true;
}

export function pdsParameterToExtension(
    non_universal_ext: EXTENSION_ATTRIBUTE<PDSParameter>,
    universal_ext: EXTENSION_ATTRIBUTE<UniversalPDSParameter>,
    s: string,
): ExtensionAttribute {
    validateExtensionText(s, ub_pds_parameter_length, "PDS parameter");
    return isPrintableString(s)
        ? new ExtensionAttribute(
            non_universal_ext["&id"],
            non_universal_ext.encoderFor["&Type"]!(
                pdsParameterFromString(s),
                $.DER,
            ),
        )
        : new ExtensionAttribute(
            universal_ext["&id"],
            universal_ext.encoderFor["&Type"]!(
                new UniversalOrBMPString({ four_octets: s }),
                $.DER,
            ),
        )
        ;
}

/**
 * @summary Build an `ORAddress` from abstract label/value pairs.
 * @description
 *
 * Accepts keywords from both IETF RFC 1685 and IETF RFC 2156. Compound RFC 2156
 * values such as `PN` and `PD-ADDRESS` are expanded here.
 *
 * @param components Abstract label/value pairs with quoting already undone.
 * @param options Which RFC's value encodings to apply. MIXER teletex-and-or-ps
 * and UPA encodings are used only when `rfc` is `2156`.
 * @returns The O/R address, or `null` if the components are invalid.
 * @throws If a value violates a constructor constraint or cannot be decoded.
 */
export function parseAddressComponents(
    components: Iterable<AddressComponent>,
    options: ORAddressFromStringOptions = {},
): ORAddress | null {
    const { rfc = 1685 } = options;
    let cn: string | undefined;
    let givenName: string | undefined;
    let initials: string | undefined;
    let surname: string | undefined;
    let generationQualifier: string | undefined;
    let sawPn = false;
    let country_name: CountryName | undefined;
    let administration_domain_name: AdministrationDomainName | undefined;
    let network_address: NetworkAddress | undefined;
    let terminal_identifier: TerminalIdentifier | undefined;
    let private_domain_name: PrivateDomainName | undefined;
    let organization_name: OrganizationName | undefined;
    let numeric_user_identifier: NumericUserIdentifier | undefined;
    const bareOus: string[] = [];
    const numberedOus: (string | undefined)[] = [undefined, undefined, undefined, undefined];
    let sawBareOu = false;
    let sawNumberedOu = false;
    const unnumberedDdas: DomainDefinedPair[] = [];
    const numberedDdas: (DomainDefinedPair | undefined)[] = [
        undefined,
        undefined,
        undefined,
        undefined,
    ];
    let sawNumberedDda = false;
    let sawUnnumberedDda = false;
    const ext_attrs: ExtensionAttribute[] = [];
    let pd_sn: string | undefined;
    let pd_c: CountryName | undefined;
    let pd_pc: string | undefined;
    let pd_pn: string | undefined;
    let pd_ea: string | undefined;
    let pd_ed: string | undefined;
    let pd_ofn: string | undefined;
    let pd_of: string | undefined;
    let pd_o: string | undefined;
    let pd_s: string | undefined;
    let pd_u: string | undefined;
    let pd_l: string | undefined;
    let pd_r: string | undefined;
    let pd_b: string | undefined;
    let pdAddressLines: string[] | undefined;
    let pdAddressTeletexOnly = false;
    const numberedPdLines: (string | undefined)[] = [
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
    ];
    let sawPdAddress = false;
    let sawPdALines = false;
    let netNum: string | undefined;
    let netSub: string | undefined;
    let isdn: string | undefined;
    let psap: string | undefined;
    let tty: string | undefined;
    let sawAny = false;

    let printableDdaCount = 0;
    let universalDdaCount = 0;
    const validateDda = (type: string, value: string): void => {
        validateExtensionText(type, ub_domain_defined_attribute_type_length, "DDA type");
        validateExtensionText(value, ub_domain_defined_attribute_value_length, "DDA value");
        const count = isPrintableString(type) && isPrintableString(value)
            ? ++printableDdaCount
            : ++universalDdaCount;
        if (count > ub_domain_defined_attributes) {
            throw new RangeError("There must be no more than 4 domain-defined attributes per encoding");
        }
    };

    const usedLabels = new Set<string>();
    for (const [rawLabel, rawValue] of components) {
        sawAny = true;
        if (rawLabel.length === 0) {
            return null;
        }
        const classified = classifyLabel(rawLabel);
        if (classified.kind === "unknown") {
            return null;
        }
        if (
            rawValue.length === 0
            && !(classified.kind === "keyword" && classified.canonical === "ADMD")
        ) {
            return null;
        }
        if (classified.kind === "dda-rfc1685" || classified.kind === "dda-rfc2156") {
            if (
                (classified.type.length === 0)
                || sawNumberedDda
            ) {
                return null;
            }
            const type = interpretAttributeValue(classified.type, rfc, ub_domain_defined_attribute_type_length);
            const value = interpretAttributeValue(rawValue, rfc, ub_domain_defined_attribute_value_length);
            if (!type || value === null) {
                return null;
            }
            validateDda(type, value);
            sawUnnumberedDda = true;
            unnumberedDdas.push({ type, value });
            continue;
        }
        if (classified.kind === "dda-numbered") {
            if (
                (classified.type.length === 0)
                || sawUnnumberedDda
            ) {
                return null;
            }
            sawNumberedDda = true;
            const slot = classified.index - 1;
            if (typeof numberedDdas[slot] !== "undefined") {
                return null;
            }
            const type = interpretAttributeValue(classified.type, rfc, ub_domain_defined_attribute_type_length);
            const value = interpretAttributeValue(rawValue, rfc, ub_domain_defined_attribute_value_length);
            if (!type || value === null) {
                return null;
            }
            validateDda(type, value);
            numberedDdas[slot] = { type, value };
            continue;
        }
        const { canonical } = classified;
        if (
            (canonical !== "OU")
            && (canonical !== "RFC-822")
            && !markUsed(usedLabels, canonical)
        ) {
            return null;
        }
        switch (canonical) {
            case "G": {
                if (sawPn) {
                    return null;
                }
                const value = interpretAttributeValue(rawValue, rfc, ub_universal_given_name_length);
                if (value === null) {
                    return null;
                }
                validateExtensionText(value, ub_universal_given_name_length, "UniversalPersonalName.given_name");
                givenName = value;
                break;
            }
            case "I": {
                if (sawPn) {
                    return null;
                }
                const value = interpretAttributeValue(rawValue, rfc, ub_universal_initials_length);
                if (value === null) {
                    return null;
                }
                validateExtensionText(value, ub_universal_initials_length, "UniversalPersonalName.initials");
                initials = value;
                break;
            }
            case "S": {
                if (sawPn) {
                    return null;
                }
                const value = interpretAttributeValue(rawValue, rfc, ub_universal_surname_length);
                if (value === null) {
                    return null;
                }
                validateExtensionText(value, ub_universal_surname_length, "UniversalPersonalName.surname");
                surname = value;
                break;
            }
            case "GQ": {
                const value = interpretAttributeValue(rawValue, rfc, ub_universal_generation_qualifier_length);
                if (value === null) {
                    return null;
                }
                validateExtensionText(value, ub_universal_generation_qualifier_length, "UniversalPersonalName.generation_qualifier");
                generationQualifier = value;
                break;
            }
            case "PN": {
                if (
                    (typeof givenName !== "undefined")
                    || (typeof initials !== "undefined")
                    || (typeof surname !== "undefined")
                ) {
                    return null;
                }
                if (
                    rawValue.startsWith(".")
                    || rawValue.endsWith(".")
                    || rawValue.includes("..")
                ) {
                    return null;
                }
                const value = interpretAttributeValue(rawValue, rfc);
                if (value === null) {
                    return null;
                }
                const pn = PersonalName.fromRFC2156String(value);
                surname = pn.surname;
                givenName = pn.given_name;
                initials = pn.initials;
                sawPn = true;
                break;
            }
            case "CN": {
                const value = interpretAttributeValue(rawValue, rfc, ub_common_name_length);
                if (value === null) {
                    return null;
                }
                validateExtensionText(value, ub_common_name_length, "Common name");
                cn = value;
                break;
            }
            case "C": {
                country_name = countryNameFromString(rawValue);
                break;
            }
            case "ADMD": {
                const parsed = rfc === 1685 && rawValue.length === 0
                    ? { numeric: " " }
                    : numericOrPrintableDomain(rawValue);
                if (!parsed) {
                    return null;
                }
                administration_domain_name = parsed;
                break;
            }
            case "X121": {
                if (!isNumericString(rawValue)) {
                    return null;
                }
                network_address = rawValue;
                break;
            }
            case "T-ID": {
                if (!isPrintableString(rawValue)) {
                    return null;
                }
                terminal_identifier = rawValue;
                break;
            }
            case "UA-ID": {
                if (!isNumericString(rawValue)) {
                    return null;
                }
                numeric_user_identifier = rawValue;
                break;
            }
            case "PRMD": {
                const parsed = numericOrPrintableDomain(rawValue);
                if (!parsed) {
                    return null;
                }
                private_domain_name = parsed;
                break;
            }
            case "O": {
                const value = interpretAttributeValue(rawValue, rfc, ub_organization_name_length);
                if (value === null) {
                    return null;
                }
                validateExtensionText(value, ub_organization_name_length, "Organization name");
                organization_name = value;
                break;
            }
            case "OU": {
                if (sawNumberedOu) {
                    return null;
                }
                if (bareOus.length >= ub_organizational_units) {
                    throw new RangeError("There must be no more than 4 organizational unit names");
                }
                sawBareOu = true;
                const value = interpretAttributeValue(rawValue, rfc, ub_organizational_unit_name_length);
                if (value === null) {
                    return null;
                }
                validateExtensionText(value, ub_organizational_unit_name_length, "Organizational unit name");
                bareOus.push(value);
                break;
            }
            case "OU1":
            case "OU2":
            case "OU3":
            case "OU4": {
                if (sawBareOu) {
                    return null;
                }
                sawNumberedOu = true;
                const value = interpretAttributeValue(rawValue, rfc, ub_organizational_unit_name_length);
                if (value === null) {
                    return null;
                }
                validateExtensionText(value, ub_organizational_unit_name_length, "Organizational unit name");
                const slot = Number.parseInt(canonical.slice(2), 10) - 1;
                if (typeof numberedOus[slot] !== "undefined") {
                    return null;
                }
                numberedOus[slot] = value;
                break;
            }
            case "ISDN": {
                if (
                    (typeof netNum !== "undefined")
                    || (typeof netSub !== "undefined")
                    || (typeof psap !== "undefined")
                ) {
                    return null;
                }
                if (rawValue.length > Number(ub_e163_4_number_length) + Number(ub_e163_4_sub_address_length) + 1) {
                    throw new RangeError("ISDN address is too long");
                }
                isdn = rawValue;
                break;
            }
            case "NET-NUM": {
                if (
                    (typeof isdn !== "undefined")
                    || (typeof psap !== "undefined")
                ) {
                    return null;
                }
                if (!isNumericString(rawValue)) {
                    return null;
                }
                validateExtensionText(rawValue, ub_e163_4_number_length, "Extended network number");
                netNum = rawValue;
                break;
            }
            case "NET-SUB": {
                if (
                    (typeof isdn !== "undefined")
                    || (typeof psap !== "undefined")
                ) {
                    return null;
                }
                if (!isNumericString(rawValue)) {
                    return null;
                }
                validateExtensionText(rawValue, ub_e163_4_sub_address_length, "Extended network sub-address");
                netSub = rawValue;
                break;
            }
            case "NET-PSAP": {
                if (
                    (typeof isdn !== "undefined")
                    || (typeof netNum !== "undefined")
                    || (typeof netSub !== "undefined")
                ) {
                    return null;
                }
                psap = rawValue;
                break;
            }
            case "T-TY": {
                tty = rawValue;
                break;
            }
            case "PD-PN": {
                pd_pn = interpretAttributeValue(rawValue, rfc, ub_pds_parameter_length) ?? undefined;
                if (typeof pd_pn === "undefined") {
                    return null;
                }
                validateExtensionText(pd_pn, ub_pds_parameter_length, "PD-PN");
                break;
            }
            case "PD-EA": {
                pd_ea = interpretAttributeValue(rawValue, rfc, ub_pds_parameter_length) ?? undefined;
                if (typeof pd_ea === "undefined") {
                    return null;
                }
                validateExtensionText(pd_ea, ub_pds_parameter_length, "PD-EA");
                break;
            }
            case "PD-ED": {
                pd_ed = interpretAttributeValue(rawValue, rfc, ub_pds_parameter_length) ?? undefined;
                if (typeof pd_ed === "undefined") {
                    return null;
                }
                validateExtensionText(pd_ed, ub_pds_parameter_length, "PD-ED");
                break;
            }
            case "PD-OFN": {
                pd_ofn = interpretAttributeValue(rawValue, rfc, ub_pds_parameter_length) ?? undefined;
                if (typeof pd_ofn === "undefined") {
                    return null;
                }
                validateExtensionText(pd_ofn, ub_pds_parameter_length, "PD-OFN");
                break;
            }
            case "PD-OF": {
                pd_of = interpretAttributeValue(rawValue, rfc, ub_pds_parameter_length) ?? undefined;
                if (typeof pd_of === "undefined") {
                    return null;
                }
                validateExtensionText(pd_of, ub_pds_parameter_length, "PD-OF");
                break;
            }
            case "PD-O": {
                pd_o = interpretAttributeValue(rawValue, rfc, ub_pds_parameter_length) ?? undefined;
                if (typeof pd_o === "undefined") {
                    return null;
                }
                validateExtensionText(pd_o, ub_pds_parameter_length, "PD-O");
                break;
            }
            case "PD-S": {
                pd_s = interpretAttributeValue(rawValue, rfc, ub_pds_parameter_length) ?? undefined;
                if (typeof pd_s === "undefined") {
                    return null;
                }
                validateExtensionText(pd_s, ub_pds_parameter_length, "PD-S");
                break;
            }
            case "PD-A1":
            case "PD-A2":
            case "PD-A3":
            case "PD-A4":
            case "PD-A5":
            case "PD-A6": {
                if (sawPdAddress) {
                    return null;
                }
                if (rawValue.includes("\r") || rawValue.includes("\n")) {
                    return null;
                }
                sawPdALines = true;
                const slot = Number.parseInt(canonical.slice(4), 10) - 1;
                validateExtensionText(rawValue, ub_unformatted_address_length, canonical);
                numberedPdLines[slot] = rawValue;
                break;
            }
            case "PD-ADDRESS": {
                if (sawPdALines) {
                    return null;
                }
                sawPdAddress = true;
                const lines = parseUpaString(rawValue);
                if (lines === null) {
                    return null;
                }
                for (const line of lines) {
                    if (line.length) {
                        validateExtensionText(line, ub_unformatted_address_length, "Postal address line");
                    }
                }
                pdAddressLines = lines;
                pdAddressTeletexOnly = rawValue.startsWith("*");
                break;
            }
            case "PD-U": {
                pd_u = interpretAttributeValue(rawValue, rfc, ub_pds_parameter_length) ?? undefined;
                if (typeof pd_u === "undefined") {
                    return null;
                }
                validateExtensionText(pd_u, ub_pds_parameter_length, "PD-U");
                break;
            }
            case "PD-L": {
                pd_l = interpretAttributeValue(rawValue, rfc, ub_pds_parameter_length) ?? undefined;
                if (typeof pd_l === "undefined") {
                    return null;
                }
                validateExtensionText(pd_l, ub_pds_parameter_length, "PD-L");
                break;
            }
            case "PD-R": {
                pd_r = interpretAttributeValue(rawValue, rfc, ub_pds_parameter_length) ?? undefined;
                if (typeof pd_r === "undefined") {
                    return null;
                }
                validateExtensionText(pd_r, ub_pds_parameter_length, "PD-R");
                break;
            }
            case "PD-B": {
                pd_b = interpretAttributeValue(rawValue, rfc, ub_pds_parameter_length) ?? undefined;
                if (typeof pd_b === "undefined") {
                    return null;
                }
                validateExtensionText(pd_b, ub_pds_parameter_length, "PD-B");
                break;
            }
            case "PD-PC": {
                validateExtensionText(rawValue, ub_postal_code_length, "Postal code");
                if (postalCodeFromString(rawValue) === null) {
                    return null;
                }
                pd_pc = rawValue;
                break;
            }
            case "PD-SN": {
                if (!isPrintableString(rawValue)) {
                    return null;
                }
                validateExtensionText(rawValue, ub_pds_name_length, "PDS name");
                pd_sn = rawValue;
                break;
            }
            case "PD-C": {
                pd_c = countryNameFromString(rawValue);
                break;
            }
            case "RFC-822": {
                if (sawNumberedDda) {
                    return null;
                }
                sawUnnumberedDda = true;
                validateDda("RFC-822", rawValue);
                unnumberedDdas.push({ type: "RFC-822", value: rawValue });
                break;
            }
            default:
                return null;
        }
    }

    if (
        surname === undefined
        && (givenName !== undefined || initials !== undefined || generationQualifier !== undefined)
    ) {
        return null;
    }

    if (
        sawAny
        && administration_domain_name === undefined
        && (rfc === 1685 || (rfc === 2156 && country_name !== undefined))
    ) {
        administration_domain_name = { numeric: " " };
    }

    let personal_name: PersonalName | undefined;
    if (surname) {
        if (
            isPrintableString(surname)
            && (!givenName || isPrintableString(givenName))
            && (!initials || isPrintableString(initials))
            && (!generationQualifier || isPrintableString(generationQualifier))
        ) {
            personal_name = new PersonalName(
                surname,
                givenName,
                initials,
                generationQualifier,
            );
        } else {
            const upn = new UniversalPersonalName(
                new UniversalOrBMPString({ four_octets: surname }),
                givenName
                    ? new UniversalOrBMPString({ four_octets: givenName })
                    : undefined,
                initials
                    ? new UniversalOrBMPString({ four_octets: initials })
                    : undefined,
                generationQualifier
                    ? new UniversalOrBMPString({ four_octets: generationQualifier })
                    : undefined,
            );
            ext_attrs.push(new ExtensionAttribute(
                universal_personal_name["&id"],
                universal_personal_name.encoderFor["&Type"]!(upn, $.DER),
            ));
        }
    }
    if (cn) {
        ext_attrs.push(
            isPrintableString(cn)
                ? new ExtensionAttribute(
                    common_name["&id"],
                    common_name.encoderFor["&Type"]!(cn, $.DER),
                )
                : new ExtensionAttribute(
                    universal_common_name["&id"],
                    universal_common_name.encoderFor["&Type"]!(
                        new UniversalOrBMPString({ four_octets: cn }),
                        $.DER,
                    ),
                ),
        );
    }
    if (organization_name && !isPrintableString(organization_name)) {
        ext_attrs.push(new ExtensionAttribute(
            universal_organization_name["&id"],
            universal_organization_name.encoderFor["&Type"]!(
                new UniversalOrBMPString({ four_octets: organization_name }),
                $.DER,
            ),
        ));
        organization_name = undefined;
    }
    let ous: string[] = [];
    if (sawBareOu) {
        ous = bareOus.slice().reverse();
    } else {
        const numbered = takeContiguousSlots(numberedOus);
        if (numbered === null) {
            return null;
        }
        ous = numbered;
    }
    let organizational_unit_names: OrganizationalUnitNames | undefined;
    if (ous.some((ou) => !isPrintableString(ou))) {
        ext_attrs.push(new ExtensionAttribute(
            universal_organizational_unit_names["&id"],
            universal_organizational_unit_names.encoderFor["&Type"]!(
                ous.map((ou) => new UniversalOrBMPString({ four_octets: ou })),
                $.DER,
            ),
        ));
    } else if (ous.length) {
        organizational_unit_names = ous;
    }

    let address_lines: string[] = [];
    if (sawPdAddress) {
        address_lines = pdAddressLines ?? [];
    } else {
        const numbered = takeContiguousSlots(numberedPdLines);
        if (numbered === null) {
            return null;
        }
        address_lines = numbered;
    }
    if (address_lines.length) {
        splitPostalAddressLines(address_lines.join("\r\n"));
    }
    if (
        address_lines.some((address_line) => !isPrintableString(address_line))
        || (pdAddressTeletexOnly && (
            address_lines.length > ub_pds_physical_address_lines
            || address_lines.some((line) => line.length === 0 || line.length > ub_pds_parameter_length)
        ))
    ) {
        const address = address_lines.join("\r\n");
        validateExtensionText(address, ub_unformatted_address_length, "Universal postal address");
        ext_attrs.push(new ExtensionAttribute(
            universal_unformatted_postal_address["&id"],
            universal_unformatted_postal_address.encoderFor["&Type"]!(
                new UniversalOrBMPString({ four_octets: address }),
                $.DER,
            ),
        ));
    } else if (address_lines.length) {
        if (address_lines.length > ub_pds_physical_address_lines) {
            throw new RangeError("There must be no more than 6 postal address lines");
        }
        for (const line of address_lines) {
            validateExtensionText(line, ub_pds_parameter_length, "Postal address line");
        }
        ext_attrs.push(new ExtensionAttribute(
            unformatted_postal_address["&id"],
            unformatted_postal_address.encoderFor["&Type"]!(
                new UnformattedPostalAddress(address_lines),
                $.DER,
            ),
        ));
    }

    const networkConflict = (
        (
            (typeof isdn !== "undefined")
            && (
                (typeof netNum !== "undefined")
                || (typeof psap !== "undefined")
            )
        )
        || (
            (typeof netNum !== "undefined")
            && (typeof psap !== "undefined")
        )
        || (
            (typeof netSub !== "undefined")
            && (typeof netNum === "undefined")
            && (typeof isdn === "undefined")
        )
    );
    if (networkConflict) {
        return null;
    }
    if (typeof isdn !== "undefined") {
        const isdn_parts = isdn.split("x");
        const [number, sub_address, ...rest] = isdn_parts;
        if (
            (rest.length > 0)
            || !isNumericString(number)
            || (sub_address !== undefined && !isNumericString(sub_address))
        ) {
            return null;
        }
        validateExtensionText(number, ub_e163_4_number_length, "ExtendedNetworkAddress-e163-4-address.number");
        if (sub_address !== undefined) {
            validateExtensionText(sub_address, ub_e163_4_sub_address_length, "ExtendedNetworkAddress-e163-4-address.sub-address");
        }
        ext_attrs.push(new ExtensionAttribute(
            extended_network_address["&id"],
            extended_network_address.encoderFor["&Type"]!({
                e163_4_address: new ExtendedNetworkAddress_e163_4_address(
                    number,
                    sub_address,
                ),
            }, $.DER),
        ));
    } else if (typeof netNum !== "undefined") {
        ext_attrs.push(new ExtensionAttribute(
            extended_network_address["&id"],
            extended_network_address.encoderFor["&Type"]!({
                e163_4_address: new ExtendedNetworkAddress_e163_4_address(
                    netNum,
                    netSub,
                ),
            }, $.DER),
        ));
    } else if (typeof psap !== "undefined") {
        const paddr = PresentationAddress.fromString(psap);
        if (typeof paddr === "string") {
            return null;
        }
        ext_attrs.push(new ExtensionAttribute(
            extended_network_address["&id"],
            extended_network_address.encoderFor["&Type"]!({
                psap_address: paddr,
            }, $.DER),
        ));
    }
    if (typeof tty !== "undefined") {
        const parsedTty = rfc === 2156
            ? rfc2156TerminalTypeFromString(tty)
            : term_type_from_str(tty.toLowerCase());
        if (
            typeof parsedTty === "undefined"
            || parsedTty < 0
            || parsedTty > ub_integer_options
        ) {
            return null;
        }
        ext_attrs.push(new ExtensionAttribute(
            terminal_type["&id"],
            terminal_type.encoderFor["&Type"]!(parsedTty, $.DER),
        ));
    }
    if (pd_sn) {
        ext_attrs.push(new ExtensionAttribute(
            pds_name["&id"],
            pds_name.encoderFor["&Type"]!(pd_sn, $.DER),
        ));
    }
    if (pd_c) {
        ext_attrs.push(new ExtensionAttribute(
            physical_delivery_country_name["&id"],
            physical_delivery_country_name.encoderFor["&Type"]!(pd_c, $.DER),
        ));
    }
    if (pd_pc) {
        const extvalue = postalCodeFromString(pd_pc);
        if (!extvalue) {
            return null;
        }
        ext_attrs.push(new ExtensionAttribute(
            postal_code["&id"],
            postal_code.encoderFor["&Type"]!(extvalue, $.DER),
        ));
    }
    if (pd_pn) {
        ext_attrs.push(pdsParameterToExtension(
            physical_delivery_personal_name,
            universal_physical_delivery_personal_name,
            pd_pn,
        ));
    }
    if (pd_ea) {
        ext_attrs.push(pdsParameterToExtension(
            extension_OR_address_components,
            universal_extension_OR_address_components,
            pd_ea,
        ));
    }
    if (pd_ed) {
        ext_attrs.push(pdsParameterToExtension(
            extension_physical_delivery_address_components,
            universal_extension_physical_delivery_address_components,
            pd_ed,
        ));
    }
    if (pd_ofn) {
        ext_attrs.push(pdsParameterToExtension(
            physical_delivery_office_number,
            universal_physical_delivery_office_number,
            pd_ofn,
        ));
    }
    if (pd_of) {
        ext_attrs.push(pdsParameterToExtension(
            physical_delivery_office_name,
            universal_physical_delivery_office_name,
            pd_of,
        ));
    }
    if (pd_o) {
        ext_attrs.push(pdsParameterToExtension(
            physical_delivery_organization_name,
            universal_physical_delivery_organization_name,
            pd_o,
        ));
    }
    if (pd_s) {
        ext_attrs.push(pdsParameterToExtension(
            street_address,
            universal_street_address,
            pd_s,
        ));
    }
    if (pd_u) {
        ext_attrs.push(pdsParameterToExtension(
            unique_postal_name,
            universal_unique_postal_name,
            pd_u,
        ));
    }
    if (pd_l) {
        ext_attrs.push(pdsParameterToExtension(
            local_postal_attributes,
            universal_local_postal_attributes,
            pd_l,
        ));
    }
    if (pd_r) {
        ext_attrs.push(pdsParameterToExtension(
            poste_restante_address,
            universal_poste_restante_address,
            pd_r,
        ));
    }
    if (pd_b) {
        ext_attrs.push(pdsParameterToExtension(
            post_office_box_address,
            universal_post_office_box_address,
            pd_b,
        ));
    }

    const orderedDdas: DomainDefinedPair[] = [];
    if (sawNumberedDda) {
        const numbered = takeContiguousSlots(
            numberedDdas.map((d) => d?.type),
        );
        if (numbered === null) {
            return null;
        }
        for (const dda of numberedDdas) {
            if (dda) {
                orderedDdas.push(dda);
            }
        }
    } else {
        orderedDdas.push(...(rfc === 2156 ? unnumberedDdas.slice().reverse() : unnumberedDdas));
    }
    const bidda: BuiltInDomainDefinedAttribute[] = [];
    const universal_ddas: UniversalDomainDefinedAttribute[] = [];
    for (const dda of orderedDdas) {
        if (
            isPrintableString(dda.type)
            && isPrintableString(dda.value)
        ) {
            bidda.push(new BuiltInDomainDefinedAttribute(dda.type, dda.value));
        } else {
            universal_ddas.push(new UniversalDomainDefinedAttribute(
                new UniversalOrBMPString({ four_octets: dda.type }),
                new UniversalOrBMPString({ four_octets: dda.value }),
            ));
        }
    }
    if (universal_ddas.length) {
        ext_attrs.push(new ExtensionAttribute(
            universal_domain_defined_attributes["&id"],
            universal_domain_defined_attributes.encoderFor["&Type"]!(universal_ddas, $.DER),
        ));
    }

    const bisa = new BuiltInStandardAttributes(
        country_name,
        administration_domain_name,
        network_address,
        terminal_identifier,
        private_domain_name,
        organization_name,
        numeric_user_identifier,
        personal_name,
        organizational_unit_names,
    );
    return new ORAddress(bisa, bidda, ext_attrs);
}

function* components(trimmed: string, rfc: 2156 | 1685): Generator<AddressComponent, void, undefined> {
    let hasAny = false;
    const pairs = rfc === 2156
        ? rfc2156LabelValuePairs(trimmed)
        : rfc1685LabelValuePairs(trimmed);
    for (const pair of pairs) {
        if (pair === null) {
            throw new SyntaxError(`Invalid RFC ${rfc} O/R address syntax`);
        }
        hasAny = true;
        yield pair;
    }
    if (!hasAny) {
        throw new SyntaxError(`Invalid RFC ${rfc} O/R address syntax`);
    }
}

/**
 * @summary Parse an O/R address string.
 * @description
 *
 * By default this parses [IETF RFC 1685](https://www.rfc-editor.org/rfc/rfc1685)
 * labelled format. Pass `{ rfc: 2156 }` to parse the MIXER
 * [IETF RFC 2156](https://www.rfc-editor.org/rfc/rfc2156) `std-or-address` form.
 *
 * @param s The address string.
 * @param options Which RFC syntax to use.
 * @returns The O/R address.
 * @throws If the address is malformed or violates a constraint.
 */
export function orAddressFromString(
    s: string,
    options: ORAddressFromStringOptions = {},
): ORAddress {
    let trimmed = s.trim();
    const suffix = trimmed.slice(-5).toLowerCase();
    let admdLength = 0;
    if (suffix.endsWith("admd=")) {
        admdLength = 5;
    } else if (suffix.endsWith("a=")) {
        admdLength = 2;
    }
    if (admdLength) {
        const beforeAdmd = trimmed.slice(0, -admdLength).trimEnd();
        if (!beforeAdmd || beforeAdmd.endsWith(";") || beforeAdmd.endsWith("/")) {
            // Spaces immediately after the final ADMD label are its value.
            const trailing = s.slice(s.trimEnd().length);
            for (const character of trailing) {
                if (character !== " ") break;
                trimmed += character;
            }
        }
    }
    const { rfc = 1685 } = options;
    const address = parseAddressComponents(components(trimmed, rfc), options);
    if (address === null) {
        throw new SyntaxError(`Invalid RFC ${rfc} O/R address components`);
    }
    return address;
}

/**
 * @summary Parse built-in standard attributes from an O/R address string.
 * @param s The address string.
 * @param options Which RFC syntax to use.
 * @returns The built-in standard attributes.
 * @throws If the address is malformed or violates a constraint.
 */
export function builtInStandardAttributesFromString(
    s: string,
    options: ORAddressFromStringOptions = {},
): BuiltInStandardAttributes {
    return orAddressFromString(s, options).built_in_standard_attributes;
}
