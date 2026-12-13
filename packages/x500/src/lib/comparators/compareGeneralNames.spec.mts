import compareGeneralNames from "./compareGeneralNames.mjs";
import type { GeneralNames } from "../modules/CertificateExtensions/GeneralNames.ta.mjs";
import { ASN1TagClass, External, ObjectIdentifier } from "@wildboar/asn1";
import { BER, _encodeIA5String, _encodeNull, _encodeObjectIdentifier, _encodeOctetString, _encodeSequence, _encodeUTF8String } from "@wildboar/asn1/functional";
import { _encode_AdministrationDomainName, _encode_CountryName } from "@wildboar/or-address";

/**
 * Equality is a multiset comparison, so both argument orders must agree.
 */
function expectSymmetric (a: GeneralNames, b: GeneralNames, equal: boolean): void {
    expect(compareGeneralNames(a, b)).toBe(equal);
    expect(compareGeneralNames(b, a)).toBe(equal);
}

describe("compareGeneralNames()", () => {
    it("uses normalized mta-name keys for multiple names", () => {
        const oid = ObjectIdentifier.fromString("2.6.5.6.0");
        const mta = (numeric: boolean) => {
            const domain = _encodeSequence([
                _encode_CountryName(numeric ? { x121_dcc_code: "234" } : { iso_3166_alpha2_code: "GB" }, BER),
                _encode_AdministrationDomainName({ printable: numeric ? "example" : "EXAMPLE" }, BER),
            ], BER);
            domain.tagClass = ASN1TagClass.application;
            domain.tagNumber = 3;
            return { otherName: new External(oid, undefined, undefined, _encodeSequence([domain, _encodeIA5String("MTA", BER)], BER)) };
        };
        expectSymmetric(
            [mta(false), { dNSName: "example.com" }],
            [{ dNSName: "EXAMPLE.COM" }, mta(true)],
            true,
        );
    });

    it("preserves repeated names in multiset equality (M18)", () => {
        expectSymmetric(
            [{ dNSName: "a.example" }, { dNSName: "a.example" }, { dNSName: "b.example" }],
            [{ dNSName: "b.example" }, { dNSName: "a.example" }, { dNSName: "a.example" }],
            true,
        );
        expectSymmetric(
            [{ dNSName: "a.example" }, { dNSName: "a.example" }, { dNSName: "b.example" }],
            [{ dNSName: "a.example" }, { dNSName: "b.example" }, { dNSName: "b.example" }],
            false,
        );
    });

    it("matches identical sequences", () => {
        const names: GeneralNames = [
            { dNSName: "a.example" },
            { rfc822Name: "user@example" },
        ];
        expectSymmetric(names, [ ...names ], true);
    });

    it("matches the same names regardless of order", () => {
        const a: GeneralNames = [
            { dNSName: "a.example" },
            { rfc822Name: "user@example" },
            { dNSName: "b.example" },
        ];
        const b: GeneralNames = [
            { dNSName: "b.example" },
            { dNSName: "a.example" },
            { rfc822Name: "user@example" },
        ];
        expectSymmetric(a, b, true);
    });

    it("compares normalized URIs without decoding reserved separators", () => {
        expectSymmetric(
            [{ uniformResourceIdentifier: "HTTPS://EXAMPLE.COM:443/a/../%7euser" }],
            [{ uniformResourceIdentifier: "https://example.com/~user" }],
            true,
        );
        expectSymmetric(
            [{ uniformResourceIdentifier: "https://example.com/a%2Fb" }],
            [{ uniformResourceIdentifier: "https://example.com/a/b" }],
            false,
        );
    });

    it("uses prepared XmppAddr keys when comparing multiple names", () => {
        const type = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.5");
        const xmpp = (value: string) => ({
            otherName: new External(type, undefined, undefined, _encodeUTF8String(value, BER)),
        });
        expectSymmetric(
            [xmpp("User@EXAMPLE.COM/Desk"), { dNSName: "example.com" }],
            [{ dNSName: "EXAMPLE.COM" }, xmpp("user@example.com/Desk")],
            true,
        );
        expectSymmetric(
            [xmpp("User@EXAMPLE.COM/Desk"), { dNSName: "example.com" }],
            [{ dNSName: "example.com" }, xmpp("user@example.com/desk")],
            false,
        );
        expectSymmetric(
            [xmpp("User@bücher.example/Desk"), { dNSName: "example.com" }],
            [{ dNSName: "example.com" }, xmpp("user@xn--bcher-kva.example/Desk")],
            true,
        );
    });

    it("uses case-insensitive SRVName keys when comparing multiple names", () => {
        const type = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.7");
        const srv = (value: string) => ({
            otherName: new External(type, undefined, undefined, _encodeIA5String(value, BER)),
        });
        expectSymmetric(
            [srv("_LDAP.Example.com"), { dNSName: "example.com" }],
            [{ dNSName: "EXAMPLE.COM" }, srv("_ldap.example.COM")],
            true,
        );
        expectSymmetric(
            [srv("_LDAP.Example.com"), { dNSName: "example.com" }],
            [{ dNSName: "example.com" }, srv("_smtp.example.com")],
            false,
        );
    });

    it("uses component-wise AcpNodeName keys when comparing multiple names", () => {
        const type = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.10");
        const acp = (value: string) => ({
            otherName: new External(type, undefined, undefined, _encodeIA5String(value, BER)),
        });
        expectSymmetric(
            [acp("0+AREA+Ext@EXAMPLE.COM"), { dNSName: "example.com" }],
            [{ dNSName: "EXAMPLE.COM" }, acp("0+area+Ext@example.com")],
            true,
        );
        expectSymmetric(
            [acp("0+AREA+Ext@EXAMPLE.COM"), { dNSName: "example.com" }],
            [{ dNSName: "example.com" }, acp("0+area+ext@example.com")],
            false,
        );
    });

    it("uses normalized BundleEID keys when comparing multiple names", () => {
        const type = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.11");
        const eid = (value: string) => ({
            otherName: new External(type, undefined, undefined, _encodeIA5String(value, BER)),
        });
        expectSymmetric(
            [eid("ipn:42.7"), { dNSName: "example.com" }],
            [{ dNSName: "EXAMPLE.COM" }, eid("ipn:0.42.7")],
            true,
        );
        expectSymmetric(
            [eid("dtn://example/Service"), { dNSName: "example.com" }],
            [{ dNSName: "example.com" }, eid("dtn://example/service")],
            false,
        );
    });

    it("uses structured otherName keys when comparing multiple names", () => {
        const hash = ObjectIdentifier.fromString("2.16.840.1.101.3.4.2.1");
        const type = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.6");
        const sim = (withNull: boolean) => ({
            otherName: new External(type, undefined, undefined, _encodeSequence([
                _encodeSequence([
                    _encodeObjectIdentifier(hash, BER),
                    ...(withNull ? [_encodeNull(null, BER)] : []),
                ], BER),
                _encodeOctetString(Uint8Array.of(1), BER),
                _encodeOctetString(Uint8Array.of(2), BER),
            ], BER)),
        });
        expectSymmetric(
            [sim(false), { dNSName: "example.com" }],
            [{ dNSName: "EXAMPLE.COM" }, sim(true)],
            true,
        );
    });

    it("only uses context-free PermanentIdentifier keys for explicit fields", () => {
        const type = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.3");
        const assigner = ObjectIdentifier.fromString("1.2.3");
        const permanent = (id: string, explicit: boolean) => ({
            otherName: new External(type, undefined, undefined, _encodeSequence([
                _encodeUTF8String(id, BER),
                ...(explicit ? [_encodeObjectIdentifier(assigner, BER)] : []),
            ], BER)),
        });
        expectSymmetric(
            [permanent("Alice", true), { dNSName: "example.com" }],
            [{ dNSName: "EXAMPLE.COM" }, permanent("Alice", true)],
            true,
        );
        expectSymmetric(
            [permanent("Alice", true), { dNSName: "example.com" }],
            [{ dNSName: "example.com" }, permanent("alice", true)],
            false,
        );
        const contextDependent = [permanent("Alice", false), { dNSName: "example.com" }];
        expect(() => compareGeneralNames(contextDependent, contextDependent)).toThrow(SyntaxError);
    });

    it("does not treat a duplicate as covering a missing name", () => {
        const a: GeneralNames = [
            { dNSName: "a.example" },
            { dNSName: "a.example" },
        ];
        const b: GeneralNames = [
            { dNSName: "a.example" },
            { dNSName: "b.example" },
        ];
        expectSymmetric(a, b, false);
    });

    it("rejects sequences of different lengths", () => {
        expectSymmetric(
            [ { dNSName: "a.example" } ],
            [ { dNSName: "a.example" }, { dNSName: "b.example" } ],
            false,
        );
    });
});
