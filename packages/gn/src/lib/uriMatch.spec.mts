import { describe, expect, it } from "vitest";
import { compareGeneralName } from "./compareGeneralName.mjs";
import { generalNameToKey } from "./generalNameToKey.mjs";
import { uriKey } from "./stringMatch.mjs";

function compare(a: string, b: string, equal: boolean): void {
    const left = { uniformResourceIdentifier: a };
    const right = { uniformResourceIdentifier: b };
    expect(compareGeneralName(left, right)).toBe(equal);
    expect(compareGeneralName(right, left)).toBe(equal);
    expect(generalNameToKey(left) === generalNameToKey(right)).toBe(equal);
}

describe("URI comparison and keys", () => {
    it.each([
        ["HTTP://EXAMPLE.COM", "http://example.com/"],
        ["http://example.com:", "http://example.com:80/"],
        ["https://example.com:00443", "https://EXAMPLE.COM/"],
        ["ldap://example.com:389/dc=example", "LDAP://EXAMPLE.COM/dc=example"],
        ["ftp://example.com:21/file", "ftp://example.com/file"],
        ["ldap://example.com", "ldap://example.com/"],
        ["ldap://example.com/", "ldap://example.com/?"],
        ["ldap://example.com/dc=example?cn??", "ldap://example.com/dc=example?cn"],
        ["ftp://example.com", "ftp://example.com/"],
        ["https://example.com:00844/", "https://example.com:844/"],
        ["http://User%41@%65XAMPLE.com/%7euser", "http://UserA@example.com/~user"],
        ["https://XN--RSUM-BPAD.EXAMPLE.ORG/", "https://xn--rsum-bpad.example.org/"],
        ["https://r%C3%A9sum%C3%A9.example.org/", "https://xn--rsum-bpad.example.org/"],
        ["foo://a%2fb/path", "foo://A%2Fb/path"],
        ["https://example.com/a/%2e%2e/b", "https://example.com/b"],
        ["https://example.com/a/./b/../c", "https://example.com/a/c"],
        ["https://example.com/a/b/..", "https://example.com/a/"],
        ["https://example.com/a/%2f?x=%3f#%aa", "https://example.com/a/%2F?x=%3F#%AA"],
        ["foo://EXAMPLE.COM/a/../b", "FOO://example.com/b"],
        ["urn:example:%7e", "URN:example:~"],
        ["https://[2001:DB8::1]:443/", "https://[2001:db8::1]/"],
        ["FILE://example.com/a", "file://example.com/a"],
        ["mailto:user@Example.com", "MAILTO:user@example.com"],
        ["mailto:User@%45XAMPLE.COM?subject=Hello#Frag", "mailto:User@example.com?subject=Hello#Frag"],
        ["mailto:A@EXAMPLE.COM,B@EXAMPLE.ORG", "mailto:A@example.com,B@example.org"],
        ["mailto:%22not%40me%22@EXAMPLE.ORG", "mailto:%22not%40me%22@example.org"],
    ])("normalizes equivalent URIs: %s and %s", (a, b) => compare(a, b, true));

    it.each([
        ["http://example.com/a%2Fb", "http://example.com/a/b"],
        ["http://example.com/%3F", "http://example.com/?"],
        ["http://example.com/%25", "http://example.com/%2525"],
        ["http://example.com/path", "http://example.com/Path"],
        ["http://User@example.com/", "http://user@example.com/"],
        ["http://example.com/", "http://example.com/?"],
        ["http://example.com/", "http://example.com/#"],
        ["http://example.com/?a", "http://example.com/?A"],
        ["http://example.com:81/", "http://example.com/"],
        ["http://example.com/a//b", "http://example.com/a/b"],
        ["foo://example.com", "foo://example.com/"],
        ["foo://example.com:80/", "foo://example.com/"],
        ["constructor://example.com", "constructor://example.com/"],
        ["http://example.com:0/", "http://example.com/"],
        ["ftp://example.com/%2Fetc/file", "ftp://example.com/etc/file"],
        ["ldap://example.com/dc=example?cn", "ldap://example.com/dc=example?sn"],
        ["mailto:User@example.com", "mailto:user@example.com"],
        ["mailto:user@example.com?subject=Hi", "mailto:user@example.com?subject=hi"],
        ["mailto:user@example.com?cc=User@Example.COM", "mailto:user@example.com?cc=user@example.com"],
        ["mailto:user@example.com#Part", "mailto:user@example.com#part"],
        ["mailto:A@EXAMPLE.COM,B@example.org", "mailto:a@example.com,B@example.org"],
        [".Example.com", ".example.com"],
        ["x:a/..//example.com", "x://example.com"],
        ["foo:a/../b", "foo:/b"],
    ])("preserves distinct URIs: %s and %s", (a, b) => compare(a, b, false));

    it.each([
        ["http://@example.com/", "http://example.com/"],
        ["http://user:@example.com/", "http://user@example.com/"],
        ["http://127.1/", "http://127.0.0.1/"],
        ["http://0177.0.0.1/", "http://127.0.0.1/"],
        ["http://example.com/a\\b", "http://example.com/a/b"],
        ["http://example.com/a\n", "http://example.com/a"],
        ["http:/example.com", "http://example.com/"],
        ["http://example.com/has space", "http://example.com/has%20space"],
        ["HTTP://EXAMPLE.COM/%zz", "http://example.com/%zz"],
        ["http://example.com/%7E%zz", "http://example.com/~%zz"],
        ["foo://example.com:080/", "foo://example.com:80/"],
    ])("documents WHATWG normalization: %s and %s", (a, b) => compare(a, b, true));

    it("compares inputs URL cannot parse exactly", () => {
        for (const [a, b] of [
            ["http://[bad/Path", "http://[BAD/Path"],
            ["http://example.com:abc/", "http://EXAMPLE.COM:abc/"],
            ["http:///", "HTTP:///"],
            ["http://[1.2.3.4::]/", "http://[1.2.3.4::]:80/"],
        ]) {
            compare(a, b, false);
            compare(a, a, true);
        }
    });

    it("does not interpret incomplete percent escapes as valid escapes", () => {
        compare("http://example.com/%2", "http://example.com/%02", false);
    });

    it("leaves non-IA5 rejection unchanged", () => {
        const invalid = { uniformResourceIdentifier: "https://é.example/" };
        expect(compareGeneralName(invalid, invalid)).toBe(false);
        expect(() => generalNameToKey(invalid)).toThrow(SyntaxError);
    });

    it("does not conflate invalid inputs with valid canonical forms", () => {
        expect(uriKey("https://example.com/%zz")).not.toBe(uriKey("https://example.com/%25zz"));
    });

    it("normalizes every ASCII unreserved percent escape", () => {
        for (const char of "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~") {
            const hex = char.charCodeAt(0).toString(16).padStart(2, "0");
            compare(`https://example.com/%${hex}`, `https://example.com/${char}`, true);
        }
    });

    it.each([
        ["/a/b/c/./../../g", "/a/g"],
        ["/a/b/../../..", "/"],
        ["/a//../b", "/a/b"],
        ["/a/.", "/a/"],
        ["/a/..", "/"],
        ["/a/.../b", "/a/.../b"],
        ["/../a", "/a"],
    ])("removes only complete dot segments: %s", (path, expected) => {
        compare(`http://example.com${path}`, `http://example.com${expected}`, true);
    });
});
