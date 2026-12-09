import type { GeneralName } from "./GeneralName.ta.mjs";

/**
 * @summary Prepare a GeneralSubtree base for constraint comparison.
 * @description
 *
 * [RFC 5280 §4.2.1.10](https://www.rfc-editor.org/rfc/rfc5280#section-4.2.1.10)
 * permits email constraints to name a mailbox, a host, or a domain, and URI
 * constraints to name a host or a domain. A leading dot denotes a domain's
 * subdomains and does not include the domain itself. Thus `.example.com`
 * and `example.com` must remain distinct constraint bases.
 *
 * This helper makes ASCII domain-only email and URI bases case-insensitive
 * when comparing *constraint definitions*. For example, `.Example.COM` and
 * `.example.com` normalize alike without removing the leading dot. X.500's
 * `compareGeneralSubtree` uses it before comparing bases, and
 * `compareGeneralSubtrees` also uses it before creating unordered multiset
 * keys. It does not determine whether a name falls within a subtree.
 *
 * An email base containing `@` is returned unchanged; the subsequent
 * GeneralName comparison or key function handles its case-sensitive local
 * part and case-insensitive domain (RFC 5280 §7.5). URI values containing
 * URL delimiters are also returned unchanged for ordinary URI comparison.
 *
 * This function does not validate constraint syntax, convert internationalized
 * domains, or reject non-IA5 input. Other alternatives and non-IA5 values are
 * returned unchanged. It does not mutate the supplied value.
 *
 * @function
 * @param base A GeneralName used as a name-constraint base.
 * @returns A new normalized GeneralName when folding applies; otherwise `base`.
 * @author GPT-6.1 Terra
 */
export function normalizeConstraintBase(base: GeneralName): GeneralName {
    if ("rfc822Name" in base) {
        const value = base.rfc822Name;
        if (!value.includes("@") && /^[\x00-\x7f]*$/.test(value)) {
            return { rfc822Name: value.toLowerCase() };
        }
    }
    if ("uniformResourceIdentifier" in base) {
        const value = base.uniformResourceIdentifier;
        if (/^[\x00-\x7f]*$/.test(value) && !/[\/:?#@\[\]]/.test(value)) {
            return { uniformResourceIdentifier: value.toLowerCase() };
        }
    }
    return base;
}
