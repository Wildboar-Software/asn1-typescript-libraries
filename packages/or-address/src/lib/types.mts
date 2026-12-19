import type { PresentationAddressStrings } from "@wildboar/presentation-address";

/**
 * X.400 Message Handling System (MHS) O/R Address Name Forms
 * 
 * The values this can take on are defined in
 * [ITU-T Recommendation X.402](https://www.itu.int/rec/T-REC-X.402/en), Section 18.5.
 * 
 * These are:
 * 
 * - `mnem`: Mnemonic, meaning use of person names, organization names, etc.
 * - `numr`: Numeric, meaning use of `numeric-user-identifier`
 * - `post_f`: Postal (Formatted), meaning use of postal addressing-related attributes
 * - `post_u`: Postal (Unformatted), meaning use of `unformatted-postal-address`, or
 *   its universal equivalent.
 * - `term`: Terminal, meaning usage of terminal-related attributes
 * 
 * See ITU-T X.402 (1999), §18.5 (especially Table 10) for the attributes
 * required and permitted for each name form. Determination of the form
 * (§18.5.5): `numeric-user-identifier` ⇒ `numr`; built-in or extended
 * `network-address` ⇒ `term`;
 * `physical-delivery-country-name` ⇒ postal (`post_u` if
 * `unformatted-postal-address` is present, else `post_f`); otherwise `mnem`.
 */
export type NameForm =
    | "mnem"
    | "numr"
    | "post_f"
    | "post_u"
    | "term"
    ;

/**
 * X.400 Message Handling System (MHS) O/R Address Personal Name as JSON
 */
export type PersonalNameJSON = {
    /**
     * The surname of the personal name
     */
    surname: string;
    /**
     * The given name of the personal name
     */
    "given-name"?: string | undefined;
    /**
     * The initials of the personal name
     */
    "initials"?: string | undefined;
    /**
     * The generation qualifier of the personal name
     */
    "generation-qualifier"?: string | undefined;
};

/**
 * X.400 Message Handling System (MHS) O/R Address Built In Standard Attributes as JSON
 */
export type BuiltInStandardAttributesJSON = {
    /**
     * The country name of the built in standard attributes.
     * 
     * This can be either an ISO 3166-1 alpha-2 code or an X.121 DCC code.
     * 
     * You can tell one from the other: the X.121 DCC is all numeric.
     * The ISO 3166-1 alpha-2 code is two letters.
     */
    "country-name"?: string | undefined;
    /**
     * The administration domain name of the built in standard attributes
     */
    "administration-domain-name"?: string | undefined;
    /**
     * The network address of the built in standard attributes
     */
    "network-address"?: string | undefined;
    /**
     * The terminal identifier of the built in standard attributes
     */
    "terminal-identifier"?: string | undefined;
    /**
     * The private domain name of the built in standard attributes
     */
    "private-domain-name"?: string | undefined;
    /**
     * The organization name of the built in standard attributes
     */
    "organization-name"?: string | undefined;
    /**
     * The numeric user identifier of the built in standard attributes
     */
    "numeric-user-identifier"?: string | undefined;
    /**
     * The personal name of the built in standard attributes
     */
    "personal-name"?: PersonalNameJSON | undefined;
    /**
     * The organizational unit names of the built in standard attributes
     */
    "organizational-unit-names"?: string[] | undefined;
};

/**
 * X.400 Message Handling System (MHS) O/R Address Extension Attribute as JSON
 */
export type ExtensionAttributeJSON = {
    /**
     * The type of the extension attribute
     */
    "extension-attribute-type": string;
    /**
     * The value of the extension attribute
     */
    "extension-attribute-value": unknown;
};

/**
 * X.400 Message Handling System (MHS) O/R Address Domain Defined Attribute as JSON
 */
export type DomainDefinedAttributeJSON = {
    /**
     * The type of the domain defined attribute
     */
    type: string;
    /**
     * The value of the domain defined attribute
     */
    value: string;
};

/**
 * X.400 Message Handling System (MHS) O/R Address as JSON
 */
export type ORAddressJSON = {
    /**
     * The built in standard attributes of the O/R address
     */
    "built-in-standard-attributes": BuiltInStandardAttributesJSON;
    /**
     * The built in domain defined attributes of the O/R address
     */
    "built-in-domain-defined-attributes"?: DomainDefinedAttributeJSON[] | undefined;
    /**
     * The extension attributes of the O/R address
     */
    "extension-attributes"?: ExtensionAttributeJSON[] | undefined;
};

/**
 * X.400 Message Handling System (MHS) O/R Address Attributes as a
 * 
 * This is a plain object that can be serialized to JSON.
 */
export type ORAddressAttributes = {
    /**
     * Country, which is either an ISO 3166-1 alpha-2 code or an X.121 DCC code.
     */
    country?: string | undefined;
    /**
     * Administration domain name, which is always a printable string.
     * (A numeric string is always a printable string.)
     */
    administration_domain_name?: string | undefined;
    /**
     * Network address for X.121 DCC.
     */
    network_address?: string | undefined;
    /**
     * Numeric Terminal identifier.
     */
    terminal_identifier?: string | undefined;
    /**
     * Private domain name (PRMD).
     */
    private_domain_name?: string | undefined;
    /**
     * Organization name.
     */
    organization_name: string[];
    /**
     * Numeric user identifier.
     */
    numeric_user_identifier?: string | undefined;
    /**
     * Personal name.
     */
    personal_name: PersonalNameJSON[];
    /**
     * Organizational unit names, in order of increasing specificity.
     */
    organizational_unit_names: string[][];
    /**
     * Common names.
     */
    common_names: string[];
    /**
     * Physical Delivery System (PDS) names.
     */
    pds_names: string[];
    /**
     * Physical Delivery (PD) countries.
     */
    pd_countries: string[];
    /**
     * Postal codes used for physical delivery.
     */
    postal_codes: string[];
    /**
     * Physical Delivery (PD) office names.
     */
    pd_office_names: string[];
    /**
     * Physical Delivery (PD) office numbers.
     */
    pd_office_numbers: string[];
    /**
     * Physical Delivery (PD) organization names.
     */
    pd_organization_names: string[];
    /**
     * Extension O/R address components.
     */
    extension_or_address_components: string[];
    /**
     * Physical Delivery (PD) personal names.
     */
    pd_personal_names: string[];
    /**
     * Extension Physical Delivery (PD) address components.
     */
    extension_pd_address_components: string[];
    /**
     * Unformatted postal addresses.
     * 
     * Each string is a line of the unformatted postal address.
     */
    unformatted_postal_addresses: string[][];
    /**
     * Street addresses.
     */
    street_addresses: string[];
    /**
     * PO boxes.
     */
    po_boxes: string[];
    /**
     * Poste restantes.
     */
    poste_restantes: string[];
    /**
     * Unique postal names.
     */
    unique_postal_names: string[];
    /**
     * Local postal attributes.
     */
    local_postal_attributes: string[];
    /**
     * ISDN addresses (telephone numbers).
     */
    isdn_addresses: { number: string; subaddress?: string | undefined }[];
    /**
     * Presentation addresses.
     */
    psap_addresses: PresentationAddressStrings[];
    /**
     * Terminal types.
     */
    terminal_types: number[];
    /**
     * Domain defined attributes.
     */
    domain_defined_attributes: DomainDefinedAttributeJSON[];
    /**
     * Extension attributes that are not recognized by this package.
     * Values are preserved as the ASN.1 element's JSON representation.
     */
    unknown_extension_attributes: ExtensionAttributeJSON[];
};
