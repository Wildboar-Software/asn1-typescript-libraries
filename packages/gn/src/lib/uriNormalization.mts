/** Decode unreserved octets and uppercase the remaining escape triplets. */
function normalizePercent(value: string): string {
    return value.replace(/%([0-9a-f]{2})/gi, (_, hex: string) => {
        const char = String.fromCharCode(parseInt(hex, 16));
        return /^[A-Za-z0-9._~-]$/.test(char) ? char : `%${hex.toUpperCase()}`;
    });
}

/**
 * Return an opaque URI comparison key using WHATWG `URL`.
 *
 * This approximates RFC 5280 section 7.4, but is not URI validation:
 *
 * - WHATWG repairs some invalid inputs, strips empty credentials and
 *   reinterprets numeric hosts (e.g. `127.1` as `127.0.0.1`). Distinct
 *   inputs can therefore compare equal.
 * - Opaque paths with dot segments may not be normalized, and WHATWG applies
 *   its own rules to schemes such as `file`, `ws` and `wss`.
 * - IDN handling uses the runtime's WHATWG/IDNA rules, not necessarily the
 *   IDNA version specified by RFC 5280.
 * - For `mailto`, only domains in the recipient path are case-folded; email
 *   addresses in query header values are not interpreted.
 * - LDAP empty-path and query defaults assume ordinary URLs, not referrals.
 *
 * Inputs `URL` cannot parse are compared exactly. Callers must check IA5
 * separately, as `URL` also accepts non-ASCII input.
 */
export function normalizedURIKey(value: string): string {
    let url: URL;
    try {
        url = new URL(value);
    } catch {
        return JSON.stringify(["raw", value]);
    }

    url.hostname = normalizePercent(url.hostname).toLowerCase();
    if (url.protocol === "ldap:") {
        if (url.port === "389") url.port = "";
        if (!url.pathname && url.host) url.pathname = "/";
        if (url.search.split("?").length <= 5) {
            url.search = url.search.replace(/\?+$/, "");
        }
    }
    let href = url.href;
    // The "mailto://" is just checking for invalid scheme-specific syntax.
    if (url.protocol === "mailto:" && !href.startsWith("mailto://")) {
        const recipients = url.pathname.split(",").map((recipient) => {
            const at = recipient.lastIndexOf("@");
            return at < 0 ? recipient : recipient.slice(0, at + 1)
                + normalizePercent(recipient.slice(at + 1)).toLowerCase();
        }).join(",");
        href = url.protocol + recipients + href.slice(url.protocol.length + url.pathname.length);
    }
    return JSON.stringify(["uri", normalizePercent(href)]);
}
