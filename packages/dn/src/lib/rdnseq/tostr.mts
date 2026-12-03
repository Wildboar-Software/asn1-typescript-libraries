import relativeDistinguishedNameToString from "../rdn/tostr.mjs";
import type { StringifyAttributeTypeAndValue } from "../atav/tostr.mjs";
import type { RDNSequence } from "../RDNSequence.ta.mjs";

/**
 * @summary Stringify an RDN sequence in the order supplied.
 * @description
 * 
 * Each RDN is converted with {@link relativeDistinguishedNameToString},
 * using RFC 4514-style value escaping, and the results are joined with `,`.
 * The first element of `rdns` is the first RDN in the string; the function
 * does not determine or change DIT order.
 *
 * RFC 4514 LDAP strings are leaf-first, while X.500 names are root-first.
 * To produce an LDAP-ordered string from a root-first X.500 name, explicitly
 * convert it with {@link toDITAscending} before calling this function.
 * 
 * @param rdns The RDN sequence to stringify, in the desired output order.
 * @param stringifyAtav Optional function that replaces conversion of each
 *  attribute type and value. Return `undefined` to use the built-in conversion
 *  for that pair.
 * @returns A string of the form `rdn,rdn...`
 * @function
 */
export
function rdnSequenceToString (
    rdns: RDNSequence,
    stringifyAtav?: StringifyAttributeTypeAndValue,
): string {
    if (rdns.length === 0) {
        return "";
    }
    if (rdns.length === 1) {
        return relativeDistinguishedNameToString(rdns[0], stringifyAtav);
    }
    return rdns
        .map((rdn) => relativeDistinguishedNameToString(rdn, stringifyAtav))
        .join(",");
}

export default rdnSequenceToString;
