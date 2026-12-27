import { ObjectIdentifier } from "@wildboar/asn1";
import { CertificateAssertion } from "./modules/CertificateExtensions/CertificateAssertion.ta.mjs";
import { CertificateExactAssertion } from "./modules/CertificateExtensions/CertificateExactAssertion.ta.mjs";
import { CertificateListAssertion } from "./modules/CertificateExtensions/CertificateListAssertion.ta.mjs";
import { CertificateListExactAssertion } from "./modules/CertificateExtensions/CertificateListExactAssertion.ta.mjs";
import { CertificatePairAssertion } from "./modules/CertificateExtensions/CertificatePairAssertion.ta.mjs";
import { CertificatePairExactAssertion } from "./modules/CertificateExtensions/CertificatePairExactAssertion.ta.mjs";
import { SubtreeSpecification } from "./modules/InformationFramework/SubtreeSpecification.ta.mjs";
import { EnhancedGuide } from "./modules/SelectedAttributeTypes/EnhancedGuide.ta.mjs";
import { FacsimileTelephoneNumber } from "./modules/SelectedAttributeTypes/FacsimileTelephoneNumber.ta.mjs";
import { Guide } from "./modules/SelectedAttributeTypes/Guide.ta.mjs";
import { NameAndOptionalUID } from "./modules/SelectedAttributeTypes/NameAndOptionalUID.ta.mjs";
import { TelexNumber } from "./modules/SelectedAttributeTypes/TelexNumber.ta.mjs";
import { UtmCoordinates } from "./modules/SelectedAttributeTypes/UtmCoordinates.ta.mjs";
import type { InfoObjectClassName, LDAPSyntaxDecoderOptions, LDAPSyntaxEncoderOptions } from "@wildboar/ldap";

const oidsByNamespacedDescriptor = new Map([
    [ "OBJECT-CLASS:person", "2.5.6.6" ],
    [ "ATTRIBUTE:sn", "2.5.4.4" ],
]);
const descriptorsByOID = new Map(
    [ ...oidsByNamespacedDescriptor ].map(([ key, oid ]) => [ oid, key.split(":")[1] ]),
);
const decoderOptions: LDAPSyntaxDecoderOptions = {
    resolveOID: (name: string, namespace?: InfoObjectClassName) => {
        const oid = oidsByNamespacedDescriptor.get(`${namespace}:${name.toLowerCase()}`);
        return oid ? ObjectIdentifier.fromString(oid) : undefined;
    },
};
const encoderOptions: LDAPSyntaxEncoderOptions = {
    nameOID: (oid) => descriptorsByOID.get(oid.toString()),
};

describe("LDAP syntax toString() / fromString()", () => {
    it("round-trips FacsimileTelephoneNumber", () => {
        const input = "+1 234$twoDimensional$fineResolution";
        const value = FacsimileTelephoneNumber.fromString(input);
        expect(value.telephoneNumber).toBe("+1 234");
        expect(value.toString()).toBe(input);
        expect(FacsimileTelephoneNumber.fromString(value.toString()).toString()).toBe(input);
    });

    it("round-trips TelexNumber", () => {
        const input = "12345$023$ANSWERB";
        const value = TelexNumber.fromString(input);
        expect(value.telexNumber).toBe("12345");
        expect(value.countryCode).toBe("023");
        expect(value.answerback).toBe("ANSWERB");
        expect(value.toString()).toBe(input);
    });

    it("round-trips NameAndOptionalUID in RFC 4514 order", () => {
        const input = "cn=Alice,o=Test,c=GB#'0101'B";
        const value = NameAndOptionalUID.fromString(input);
        expect(value.dn).toHaveLength(3);
        expect(value.uid).toBeDefined();
        expect(value.toString()).toBe(input);
        expect(NameAndOptionalUID.fromString("cn=Alice").uid).toBeUndefined();
        expect(value.toLdapString(encoderOptions)).toBe(input);
        expect(NameAndOptionalUID.fromLdapString(input, decoderOptions).toString()).toBe(input);
    });

    it("round-trips UtmCoordinates", () => {
        const input = '{ zone "U31", easting "45", northing "100" }';
        const value = UtmCoordinates.fromString(input);
        expect(value.zone).toBe("U31");
        expect(value.easting).toBe("45");
        expect(value.northing).toBe("100");
        expect(value.toString()).toBe(input);
    });

    it("round-trips Guide with numeric OIDs and descriptors", () => {
        const numeric = Guide.fromString("2.5.6.6#2.5.4.4$EQ");
        expect(numeric.objectClass?.toString()).toBe("2.5.6.6");
        expect(numeric.toString()).toBe("2.5.6.6#2.5.4.4$EQ");

        expect(() => Guide.fromString("person#sn$EQ")).toThrow();
        const named = Guide.fromLdapString("person#sn$EQ", decoderOptions);
        expect(named.objectClass?.toString()).toBe("2.5.6.6");
        expect(named.toLdapString(encoderOptions)).toBe("person#sn$EQ");
        expect(named.toString()).toBe("2.5.6.6#2.5.4.4$EQ");
    });

    it("round-trips EnhancedGuide", () => {
        const input = "2.5.6.6#2.5.4.4$EQ#wholeSubtree";
        const value = EnhancedGuide.fromString(input);
        expect(value.objectClass.toString()).toBe("2.5.6.6");
        expect(value.toString()).toBe(input);

        expect(() => EnhancedGuide.fromString("person#sn$EQ#oneLevel")).toThrow();
        const named = EnhancedGuide.fromLdapString("person#sn$EQ#oneLevel", decoderOptions);
        expect(named.toLdapString(encoderOptions)).toBe("person#sn$EQ#oneLevel");
        expect(named.toString()).toBe("2.5.6.6#2.5.4.4$EQ#oneLevel");
    });

    it("round-trips CertificateExactAssertion", () => {
        const input = '{ serialNumber 5, issuer rdnSequence:"cn=CA,c=US" }';
        const value = CertificateExactAssertion.fromString(input);
        expect(Number(value.serialNumber)).toBe(5);
        expect(CertificateExactAssertion.fromString(value.toString()).toString())
            .toBe(value.toString());
        expect(value.toLdapString(encoderOptions)).toBe(value.toString());
        expect(CertificateExactAssertion.fromLdapString(input, decoderOptions).toString())
            .toBe(value.toString());
    });

    it("round-trips CertificateAssertion", () => {
        const input = '{ serialNumber 5, issuer rdnSequence:"cn=CA,c=US", keyUsage { digitalSignature } }';
        const value = CertificateAssertion.fromString(input);
        expect(Number(value.serialNumber)).toBe(5);
        expect(CertificateAssertion.fromString(value.toString()).toString())
            .toBe(value.toString());
        expect(value.toLdapString(encoderOptions)).toBe(value.toString());
        expect(CertificateAssertion.fromLdapString(input, decoderOptions).toString())
            .toBe(value.toString());

        const oidDecoder: LDAPSyntaxDecoderOptions = {
            resolveOID: (name: string) => name.toLowerCase() === "sha256withrsaencryption"
                ? ObjectIdentifier.fromString("1.2.840.113549.1.1.11")
                : undefined,
        };
        const oidEncoder: LDAPSyntaxEncoderOptions = {
            nameOID: (oid) => oid.toString() === "1.2.840.113549.1.1.11"
                ? "sha256WithRSAEncryption"
                : undefined,
        };
        expect(() => CertificateAssertion.fromString(
            "{ subjectPublicKeyAlgID sha256WithRSAEncryption }",
        )).toThrow();
        const named = CertificateAssertion.fromLdapString(
            "{ subjectPublicKeyAlgID sha256WithRSAEncryption }",
            oidDecoder,
        );
        expect(named.subjectPublicKeyAlgID?.toString()).toBe("1.2.840.113549.1.1.11");
        expect(named.toString()).toBe("{ subjectPublicKeyAlgID 1.2.840.113549.1.1.11 }");
        expect(named.toLdapString(oidEncoder)).toBe(
            "{ subjectPublicKeyAlgID sha256WithRSAEncryption }",
        );
    });

    it("round-trips CertificatePairExactAssertion", () => {
        const input = '{ issuedToThisCAAssertion { serialNumber 5, issuer rdnSequence:"cn=CA,c=US" } }';
        const value = CertificatePairExactAssertion.fromString(input);
        expect(Number(value.issuedToThisCAAssertion?.serialNumber)).toBe(5);
        expect(CertificatePairExactAssertion.fromString(value.toString()).toString())
            .toBe(value.toString());
        expect(value.toLdapString(encoderOptions)).toBe(value.toString());
        expect(CertificatePairExactAssertion.fromLdapString(input, decoderOptions).toString())
            .toBe(value.toString());
    });

    it("round-trips CertificatePairAssertion", () => {
        const input = "{ issuedToThisCAAssertion { serialNumber 5, keyUsage { digitalSignature } } }";
        const value = CertificatePairAssertion.fromString(input);
        expect(Number(value.issuedToThisCAAssertion?.serialNumber)).toBe(5);
        expect(CertificatePairAssertion.fromString(value.toString()).toString())
            .toBe(value.toString());
        expect(value.toLdapString(encoderOptions)).toBe(value.toString());
        expect(CertificatePairAssertion.fromLdapString(input, decoderOptions).toString())
            .toBe(value.toString());

        const oidDecoder: LDAPSyntaxDecoderOptions = {
            resolveOID: (name: string) => name.toLowerCase() === "sha256withrsaencryption"
                ? ObjectIdentifier.fromString("1.2.840.113549.1.1.11")
                : undefined,
        };
        expect(() => CertificatePairAssertion.fromString(
            "{ issuedToThisCAAssertion { subjectPublicKeyAlgID sha256WithRSAEncryption } }",
        )).toThrow();
        const named = CertificatePairAssertion.fromLdapString(
            "{ issuedToThisCAAssertion { subjectPublicKeyAlgID sha256WithRSAEncryption } }",
            oidDecoder,
        );
        expect(named.issuedToThisCAAssertion?.subjectPublicKeyAlgID?.toString())
            .toBe("1.2.840.113549.1.1.11");
        expect(named.toString()).toBe(
            "{ issuedToThisCAAssertion { subjectPublicKeyAlgID 1.2.840.113549.1.1.11 } }",
        );
    });

    it("round-trips CertificateListExactAssertion", () => {
        const input = '{ issuer rdnSequence:"cn=CA,c=US", thisUpdate utcTime:"260102030405Z" }';
        const value = CertificateListExactAssertion.fromString(input);
        expect(CertificateListExactAssertion.fromString(value.toString()).toString())
            .toBe(value.toString());
        expect(value.toLdapString(encoderOptions)).toBe(value.toString());
        expect(CertificateListExactAssertion.fromLdapString(input, decoderOptions).toString())
            .toBe(value.toString());
    });

    it("round-trips CertificateListAssertion", () => {
        const input = '{ issuer rdnSequence:"cn=CA,c=US", minCRLNumber 1, reasonFlags { keyCompromise } }';
        const value = CertificateListAssertion.fromString(input);
        expect(Number(value.minCRLNumber)).toBe(1);
        expect(CertificateListAssertion.fromString(value.toString()).toString())
            .toBe(value.toString());
        expect(value.toLdapString(encoderOptions)).toBe(value.toString());
        expect(CertificateListAssertion.fromLdapString(input, decoderOptions).toString())
            .toBe(value.toString());
    });

    it("parses SubtreeSpecification LDAP syntax", () => {
        const value = SubtreeSpecification.fromString("{ minimum 3 }");
        expect(Number(value.minimum)).toBe(3);
        expect(() => SubtreeSpecification.fromString(
            '{ specificationFilter item:person }',
        )).toThrow();
        const named = SubtreeSpecification.fromLdapString(
            '{ base "cn=admin,ou=people", specificationFilter item:person }',
            decoderOptions,
        );
        expect(named.base).toHaveLength(2);
        expect(named.specificationFilter).toEqual({
            item: ObjectIdentifier.fromString("2.5.6.6"),
        });
        expect(named.toLdapString()).toBe(
            '{ base "cn=admin,ou=people", specificationFilter item:2.5.6.6 }',
        );
        expect(named.toLdapString(encoderOptions)).toBe(
            '{ base "cn=admin,ou=people", specificationFilter item:person }',
        );
    });

    it("rejects malformed LDAP syntax strings", () => {
        expect(() => TelexNumber.fromString("not-a-telex-number")).toThrow();
        expect(() => UtmCoordinates.fromString("nope")).toThrow();
        expect(() => SubtreeSpecification.fromString("{")).toThrow();
    });
});
