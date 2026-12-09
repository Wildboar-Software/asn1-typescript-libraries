import { isIA5String, requireIA5String } from "./ia5.mjs";
import { normalizedURIKey } from "./uriNormalization.mjs";

/**
 * @summary Case handling for the IA5 alternatives of `GeneralName`
 * @description
 *
 * RFC 5280 compares `rfc822Name` with an exact local-part and a
 * case-insensitive domain, and `dNSName` case-insensitively. URI comparison
 * uses a shared approximation of RFC 5280 section 7.4. Inputs are checked for
 * IA5 before case folding.
 *
 * `bench/compareGeneralName.mjs` timed an index scan against `toLowerCase`
 * and `slice`. `toLowerCase` won on every case, including mismatches, because
 * the strings are short and the native comparison is faster than a JavaScript
 * loop. Equal `rfc822Name`s were about 31M ops/sec versus 18M for the scan;
 * equal DNS names were about 262M versus 19M. Compare still beats building a
 * key (an email compare was about 13M ops/sec, and building both keys about
 * 5.5M).
 *
 * @internal
 */

const SLASH: number = "/".charCodeAt(0);
const QUESTION_MARK: number = "?".charCodeAt(0);
const HASH: number = "#".charCodeAt(0);
const AT: number = "@".charCodeAt(0);
const OPEN_BRACKET: number = "[".charCodeAt(0);
const COLON: number = ":".charCodeAt(0);

/**
 * @summary Host span of a URI, as character indexes into `s`
 * @description
 *
 * The host is inside the authority (`//...`), after any `userinfo@`, and
 * before a port. An IPv6 host includes its brackets. Returns `null` when
 * there is no authority. `afterScheme` is the index just past the scheme's
 * colon.
 *
 * @internal
 */
export function hostSpan(
    s: string,
    afterScheme: number,
): { start: number; end: number } | null {
    if (s.charCodeAt(afterScheme) !== SLASH || s.charCodeAt(afterScheme + 1) !== SLASH) {
        return null;
    }
    const authStart: number = afterScheme + 2;
    let authEnd: number = authStart;
    while (authEnd < s.length) {
        const c: number = s.charCodeAt(authEnd);
        if (c === SLASH || c === QUESTION_MARK || c === HASH) {
            break;
        }
        authEnd += 1;
    }
    let hostStart: number = authStart;
    for (let i: number = authStart; i < authEnd; i++) {
        if (s.charCodeAt(i) === AT) {
            hostStart = i + 1;
        }
    }
    let hostEnd: number = authEnd;
    if (s.charCodeAt(hostStart) === OPEN_BRACKET) {
        const close: number = s.indexOf("]", hostStart + 1);
        if (close < 0 || close >= authEnd) {
            return null;
        }
        hostEnd = close + 1;
    } else {
        for (let i: number = hostStart; i < authEnd; i++) {
            if (s.charCodeAt(i) === COLON) {
                hostEnd = i;
                break;
            }
        }
    }
    return { start: hostStart, end: hostEnd };
}

/** @internal */
export function rfc822Equal(a: string, b: string): boolean {
    if (a.length !== b.length) {
        return false;
    }
    if (!isIA5String(a) || !isIA5String(b)) {
        return false;
    }
    const at: number = a.lastIndexOf("@");
    if (b.lastIndexOf("@") !== at) {
        return false;
    }
    if (at < 0) {
        return a === b;
    }
    return a.slice(0, at) === b.slice(0, at)
        && a.slice(at + 1).toLowerCase() === b.slice(at + 1).toLowerCase();
}

/** @internal */
export function dnsEqual(a: string, b: string): boolean {
    return a.length === b.length && isIA5String(a) && isIA5String(b)
        && a.toLowerCase() === b.toLowerCase();
}

/** @internal */
export function uriEqual(a: string, b: string): boolean {
    if (!isIA5String(a) || !isIA5String(b)) {
        return false;
    }
    return normalizedURIKey(a) === normalizedURIKey(b);
}

/** @internal */
export function rfc822Key(s: string): string {
    requireIA5String(s, "rfc822Name");
    const at: number = s.lastIndexOf("@");
    if (at < 0) {
        return s;
    }
    return s.slice(0, at + 1) + s.slice(at + 1).toLowerCase();
}

/** @internal */
export function dnsKey(s: string): string {
    requireIA5String(s, "dNSName");
    return s.toLowerCase();
}

/** @internal */
export function uriKey(s: string): string {
    requireIA5String(s, "uniformResourceIdentifier");
    return normalizedURIKey(s);
}
