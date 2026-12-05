import type { OBJECT_IDENTIFIER } from "@wildboar/asn1";
import type { DescInfo } from "./DescInfo.mjs";
import type { InfoObjectClassName } from "./InfoObjectClassName.mjs";
import type { LDAPSyntaxDecoder } from "./LDAPSyntaxDecoder.mjs";

/** Schema lookups available to LDAP syntax decoders. */
export interface LDAPSyntaxDecoderOptions {
    /**
     * Resolve a descriptor case-insensitively. Return `undefined` for unknown
     * or ambiguous names; a missing namespace must not cause a guess.
     */
    resolveOID?: (name: string, namespace?: InfoObjectClassName) => OBJECT_IDENTIFIER | undefined;
    resolveNamedNumber?: (typeName: string, numName: string) => number | undefined;
    getAttributeDecoder?: (attrDesc: DescInfo) => LDAPSyntaxDecoder | undefined;
}
