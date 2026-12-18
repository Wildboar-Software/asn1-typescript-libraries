import {
    ASN1Construction,
    ASN1TagClass,
    ASN1UniversalType,
    DERElement,
    ObjectIdentifier,
} from "@wildboar/asn1";
import { DER, _encodeUTF8String } from "@wildboar/asn1/functional";
import {
    DomainParameters,
    _decode_DomainParameters,
    _encode_DomainParameters,
} from "./AlgorithmObjectIdentifiers/DomainParameters.ta.mjs";
import {
    ValidationParms,
    _encode_ValidationParms,
} from "./AlgorithmObjectIdentifiers/ValidationParms.ta.mjs";
import {
    _decode_rSASSA_PSS_Type,
    _encode_rSASSA_PSS_Type,
    rSASSA_PSS_Type,
} from "./AlgorithmObjectIdentifiers/rSASSA-PSS-Type.ta.mjs";
import { AlgorithmIdentifier } from "./AuthenticationFramework/AlgorithmIdentifier.ta.mjs";
import {
    CertificateListContent,
    _decode_CertificateListContent,
    _encode_CertificateListContent,
} from "./AuthenticationFramework/CertificateListContent.ta.mjs";
import { Extension } from "./AuthenticationFramework/Extension.ta.mjs";
import { Version_v2 } from "./AuthenticationFramework/Version.ta.mjs";
import {
    AddAvlOK,
    _decode_AddAvlOK,
    _encode_AddAvlOK,
} from "./AVL-management/AddAvlOK.ta.mjs";
import {
    _decode_supplierOrConsumerInformationMatch_AssertionType,
    _encode_supplierOrConsumerInformationMatch_AssertionType,
    supplierOrConsumerInformationMatch_AssertionType,
} from "./DSAOperationalAttributeTypes/supplierOrConsumerInformationMatch-AssertionType.ta.mjs";
import { AttributeTypeAndValue } from "./InformationFramework/AttributeTypeAndValue.ta.mjs";
import { id_ce_cRLNumber } from "./CertificateExtensions/id-ce-cRLNumber.va.mjs";

const hash = new AlgorithmIdentifier(ObjectIdentifier.fromString("1.2.840.113549.1.1.11"));
const commonName = ObjectIdentifier.fromString("2.5.4.3");
const issuer = {
    rdnSequence: [[new AttributeTypeAndValue(commonName, _encodeUTF8String("CRL issuer", DER))]],
};

function contextExtension(tagNumber: number, content: number): DERElement {
    const element = new DERElement();
    element.tagClass = ASN1TagClass.context;
    element.construction = ASN1Construction.primitive;
    element.tagNumber = tagNumber;
    element.value = new Uint8Array([content]);
    return element;
}

function expectDense(elements: { tagClass: number; tagNumber: number }[]): void {
    expect(elements.length).toBeGreaterThan(0);
    for (const element of elements) {
        expect(element).toBeDefined();
    }
}

describe("encoder component lists", () => {
    it("omits absent OPTIONAL components and keeps present ones", () => {
        const requiredOnly = _encode_DomainParameters(
            new DomainParameters(23n, 5n, 11n),
            DER,
        );
        expect(requiredOnly.sequence).toHaveLength(3);
        expectDense(requiredOnly.sequence);
        for (const component of requiredOnly.sequence) {
            expect(component.tagClass).toBe(ASN1TagClass.universal);
            expect(component.tagNumber).toBe(ASN1UniversalType.integer);
        }
        expect(_decode_DomainParameters(requiredOnly).j).toBeUndefined();

        const withOptional = new DomainParameters(
            23n,
            5n,
            11n,
            2n,
            new ValidationParms(new Uint8ClampedArray([0b1000_0000]), 1n),
        );
        const encoded = _encode_DomainParameters(withOptional, DER);
        expect(encoded.sequence).toHaveLength(5);
        const decoded = _decode_DomainParameters(encoded);
        expect(decoded.p).toBe(23);
        expect(decoded.g).toBe(5);
        expect(decoded.q).toBe(11);
        expect(decoded.j).toBe(2);
        expect(decoded.validationParms?.pgenCounter).toBe(1);
        const validation = _encode_ValidationParms(decoded.validationParms!, DER);
        expect(validation.sequence).toHaveLength(2);
    });

    it("omits DEFAULT components that still have their default value", () => {
        const defaults = _encode_rSASSA_PSS_Type(
            new rSASSA_PSS_Type(
                hash,
                rSASSA_PSS_Type._default_value_for_saltLength,
                rSASSA_PSS_Type._default_value_for_trailerField,
            ),
            DER,
        );
        expect(defaults.sequence).toHaveLength(1);
        expect(defaults.sequence[0].tagClass).toBe(ASN1TagClass.context);
        expect(defaults.sequence[0].tagNumber).toBe(0);

        const overridden = _encode_rSASSA_PSS_Type(
            new rSASSA_PSS_Type(hash, 32, 2),
            DER,
        );
        expect(overridden.sequence.map((component) => component.tagNumber)).toEqual([0, 2, 3]);
        const decoded = _decode_rSASSA_PSS_Type(overridden);
        expect(decoded.saltLength).toBe(32);
        expect(decoded.trailerField).toBe(2);

        const saltOnly = _encode_rSASSA_PSS_Type(new rSASSA_PSS_Type(hash, 32), DER);
        expect(saltOnly.sequence.map((component) => component.tagNumber)).toEqual([0, 2]);
    });

    it("appends unrecognized extensions after required components", () => {
        const extension = contextExtension(3, 9);
        const encoded = _encode_AddAvlOK(new AddAvlOK(null, [extension]), DER);
        expect(encoded.sequence).toHaveLength(2);
        expect(encoded.sequence[0].tagNumber).toBe(ASN1UniversalType.nill);
        expect(encoded.sequence[1].tagClass).toBe(ASN1TagClass.context);
        expect(encoded.sequence[1].tagNumber).toBe(3);
        expect(Array.from(encoded.sequence[1].value)).toEqual([9]);
        const decoded = _decode_AddAvlOK(encoded);
        expect(decoded._unrecognizedExtensionsList).toHaveLength(1);
        expect(decoded._unrecognizedExtensionsList[0].tagNumber).toBe(3);
    });

    it("places unrecognized extensions before trailing root components", () => {
        const extension = contextExtension(7, 4);
        const crlExtensions = [
            new Extension(id_ce_cRLNumber, false, new Uint8Array([2, 1, 5])),
        ];
        const value = new CertificateListContent(
            Version_v2,
            hash,
            issuer,
            { utcTime: new Date("2026-01-01T00:00:00Z") },
            undefined,
            undefined,
            [extension],
            crlExtensions,
        );
        const encoded = _encode_CertificateListContent(value, DER);
        const tags = encoded.sequence.map((component) => [component.tagClass, component.tagNumber]);
        expect(tags).toEqual([
            [ASN1TagClass.universal, ASN1UniversalType.integer],
            [ASN1TagClass.universal, ASN1UniversalType.sequence],
            [ASN1TagClass.universal, ASN1UniversalType.sequence],
            [ASN1TagClass.universal, ASN1UniversalType.utcTime],
            [ASN1TagClass.context, 7],
            [ASN1TagClass.context, 0],
        ]);
        const decoded = _decode_CertificateListContent(encoded);
        expect(decoded.version).toBe(Version_v2);
        expect(decoded.nextUpdate).toBeUndefined();
        expect(decoded.revokedCertificates).toBeUndefined();
        expect(decoded._unrecognizedExtensionsList).toHaveLength(1);
        expect(decoded._unrecognizedExtensionsList[0].tagNumber).toBe(7);
        expect(decoded.crlExtensions).toHaveLength(1);
    });

    it("encodes a SET from a pre-sized component list", () => {
        const value = new supplierOrConsumerInformationMatch_AssertionType(issuer, 40n);
        const encoded = _encode_supplierOrConsumerInformationMatch_AssertionType(value, DER);
        expect(encoded.tagNumber).toBe(ASN1UniversalType.set);
        expect(encoded.set).toHaveLength(2);
        expectDense(encoded.set);
        const decoded = _decode_supplierOrConsumerInformationMatch_AssertionType(encoded);
        expect(decoded.agreement_identifier).toBe(40);
        expect(decoded.ae_title.rdnSequence).toHaveLength(issuer.rdnSequence.length);
    });
});
