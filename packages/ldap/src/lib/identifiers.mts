import { Buffer } from "node:buffer";

/** RFC 4512 descriptor or numeric OID, as used in RFC 4515 filters. */
export const OID_PATTERN: string = "(?:[a-zA-Z][a-zA-Z0-9-]*|(?:0|1|2)(?:\\.(?:0|[1-9][0-9]*))+)";
export const ATTRIBUTE_DESCRIPTION_PATTERN: string = `${OID_PATTERN}(?:;[a-zA-Z0-9-]+)*`;
// Unlike $, this rejects a final line terminator as well.
export const END_OF_INPUT: string = "(?![\\s\\S])";

const attributeDescriptionPattern = new RegExp(`^${ATTRIBUTE_DESCRIPTION_PATTERN}${END_OF_INPUT}`);
const schemaOIDPattern = new RegExp(`^${OID_PATTERN}${END_OF_INPUT}`);

/** Validate an attribute description before inserting it into filter or LDIF text. */
export function attributeDescriptionText(value: Uint8Array | string): string {
    const text = typeof value === "string" ? value : Buffer.from(value).toString("utf8");
    if (!attributeDescriptionPattern.test(text)) {
        throw new Error("Invalid LDAP attribute description.");
    }
    return text;
}

/** Validate a matching rule identifier before inserting it into filter text. */
export function matchingRuleText(value: Uint8Array): string {
    const text = Buffer.from(value).toString("utf8");
    if (!schemaOIDPattern.test(text)) {
        throw new Error("Invalid LDAP matching rule identifier.");
    }
    return text;
}

/** Validate a schema element's descriptor or OID before inserting it into text. */
export function schemaOIDText(text: string): string {
    if (!schemaOIDPattern.test(text)) {
        throw new Error("invalid LDAP descriptor or object identifier");
    }
    return text;
}
