const URL_DOMAIN_DELIMITERS = /[\u0000-\u0020\u007F-\u009F#%/:?@[\\\]]/;
const UNICODE_DOTS = /[\u3002\uFF0E\uFF61]/g;
const JOIN_CONTROLS = /[\u200C\u200D]/g;
const DEFAULT_IGNORABLE = /\p{Default_Ignorable_Code_Point}/u;

/**
 * Normalize a domain to lowercase A-labels, without interpreting URL syntax
 * or rewriting numeric domains as IPv4. This is not a full IDNA validator.
 * @internal
 */
export function domainKey(domain: string): string | undefined {
    if (
        !domain
        || URL_DOMAIN_DELIMITERS.test(domain)
        || DEFAULT_IGNORABLE.test(domain.replace(JOIN_CONTROLS, ""))
    ) {
        return undefined;
    }
    const dotted = domain.normalize("NFKC").replace(UNICODE_DOTS, ".");
    const name = dotted.endsWith(".") ? dotted.slice(0, -1) : dotted;
    if (!name || URL_DOMAIN_DELIMITERS.test(name)) {
        return undefined;
    }
    try {
        // The nonnumeric suffix prevents URL from rewriting numeric domains as IPv4.
        const suffix = ".invalid";
        const hostname = new URL(`http://${name}${suffix}`).hostname;
        if (!hostname.endsWith(suffix)) {
            return undefined;
        }
        return hostname.slice(0, -suffix.length) || undefined;
    } catch {
        return undefined;
    }
}
