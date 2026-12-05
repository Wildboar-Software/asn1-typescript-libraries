import type { OBJECT_IDENTIFIER } from "@wildboar/asn1";
import type { DescInfo } from "./DescInfo.mjs";
import type { InfoObjectClassName } from "./InfoObjectClassName.mjs";
import type { LDAPSyntaxDecoder } from "./LDAPSyntaxDecoder.mjs";

/** Schema lookups available to LDAP syntax decoders. */
export interface LDAPSyntaxDecoderOptions {
    resolveOID?: (name: string, namespace?: InfoObjectClassName) => OBJECT_IDENTIFIER | undefined;
    resolveNamedNumber?: (typeName: string, numName: string) => number | undefined;
    getAttributeDecoder?: (attrDesc: DescInfo) => LDAPSyntaxDecoder | undefined;
}
