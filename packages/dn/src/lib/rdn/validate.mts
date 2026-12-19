import isEscaped from "../isEscaped.mjs";
import { validateATAVString as validateATAVString } from "../atav/validate.mjs";
import type { RelativeDistinguishedNameString } from "../brands.mjs";

const PLUS: number = 0x2B; // +

/**
 * @summary Validate one `relativeDistinguishedName` string.
 * @description
 *
 * Checks IETF RFC 4514, section 3,
 * `relativeDistinguishedName`: the RDN is non-empty and holds
 * one or more `attributeTypeAndValue` strings joined by
 * unescaped `+` signs, each validated as escaped with
 * {@link validateATAVString}. Empty RDNs and
 * empty attribute types and values (from leading, trailing, or
 * doubled `+` signs) are rejected.
 *
 * @param rdn The relative distinguished name, e.g. `cn=a+sn=b`.
 * @throws {SyntaxError} If `rdn` is invalid.
 * @function
 */
export
function validateRDNString (
    rdn: string,
): asserts rdn is RelativeDistinguishedNameString {
    if (rdn.length === 0) {
        throw new SyntaxError("empty relative distinguished name");
    }
    let start: number = 0;
    for (let i = 0; i <= rdn.length; i++) {
        const atEnd: boolean = (i === rdn.length);
        if (
            !atEnd
            && !(
                (rdn.charCodeAt(i) === PLUS)
                && !isEscaped(rdn, i)
            )
        ) {
            continue;
        }
        const atav: string = rdn.slice(start, i);
        if (atav.length === 0) {
            throw new SyntaxError("empty attribute type and value");
        }
        validateATAVString(atav, true);
        start = i + 1;
    }
}

/**
 * @summary Check whether a string is a valid
 * `relativeDistinguishedName`.
 * @description
 *
 * Returns whether {@link validateRDNString}
 * accepts `rdn`.
 *
 * @param rdn The relative distinguished name, e.g. `cn=a+sn=b`.
 * @returns Whether `rdn` is valid.
 * @function
 */
export
function isRDNString (
    rdn: string,
): rdn is RelativeDistinguishedNameString {
    try {
        validateRDNString(rdn);
        return true;
    } catch (e) {
        if (e instanceof SyntaxError) {
            return false;
        }
        throw e;
    }
}

export default validateRDNString;
