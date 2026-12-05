import type { OBJECT_IDENTIFIER } from "@wildboar/asn1";

/** An attribute type or matching rule description and its options. */
export interface DescInfo {
    readonly oid?: OBJECT_IDENTIFIER;
    readonly descriptor?: string;
    readonly options?: Lowercase<string>[];
}
