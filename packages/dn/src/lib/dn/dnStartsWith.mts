import { compareRelativeDistinguishedName } from "../rdn/compare.mjs";
import type { GetDistinguishedValueMatcher } from "../atav/compare.mjs";
import type { RDNSequenceDescending } from "../brands.mjs";

/**
 * @summary Test whether a DN starts with (or is equal to) a prefix DN.
 * @description
 *
 * Returns `true` if the first `prefix.length` RDNs of `dn` match the RDNs of
 * `prefix`, in order. This is the X.500 ordering, in which the root-most RDN
 * is first. A DN is considered to start with itself, and every DN starts
 * with the empty (root DSE) prefix.
 *
 * If `matcherGetter` is supplied, it is used to look up the equality matcher
 * for each attribute type being compared. If it is omitted or returns
 * `undefined` for a type, the values are compared using the built-in heuristic.
 * The heuristic may not implement the type's actual equality matching rule.
 * For authorization, supply the correct matchers and handle unavailable rules
 * explicitly rather than relying on the heuristic.
 *
 * @param dn The DN to test.
 * @param prefix The prospective prefix.
 * @param matcherGetter Optional function to look up the equality matcher for an attribute type.
 * @returns Whether `dn` starts with `prefix`, or `undefined` if the result
 *  cannot be determined.
 * @function
 */
export function dnStartsWith(
    dn: RDNSequenceDescending,
    prefix: RDNSequenceDescending,
    matcherGetter?: GetDistinguishedValueMatcher,
): boolean | undefined {
    if (prefix.length > dn.length) {
        return false;
    }
    const getter: GetDistinguishedValueMatcher | undefined = matcherGetter
        ? matcherGetter
        : undefined;
    let unknown = false;
    for (let i = 0; i < prefix.length; i++) {
        const result = compareRelativeDistinguishedName(dn[i], prefix[i], getter);
        if (result === false) return false;
        if (result === undefined) unknown = true;
    }
    return unknown ? undefined : true;
}

export default dnStartsWith;
