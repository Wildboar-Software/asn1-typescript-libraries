import {
    ASN1Construction,
    ASN1TagClass,
    BERElement,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    BindRequest,
    _decode_BindRequest,
    _encode_BindRequest,
} from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/BindRequest.ta.mjs";
import {
    BindResponse,
    _decode_BindResponse,
    _encode_BindResponse,
} from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/BindResponse.ta.mjs";
import {
    ExtendedRequest,
    _decode_ExtendedRequest,
    _encode_ExtendedRequest,
} from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/ExtendedRequest.ta.mjs";
import {
    ExtendedResponse,
    _decode_ExtendedResponse,
    _encode_ExtendedResponse,
} from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/ExtendedResponse.ta.mjs";
import {
    IntermediateResponse,
    _decode_IntermediateResponse,
    _encode_IntermediateResponse,
} from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/IntermediateResponse.ta.mjs";
import {
    ModifyDNRequest,
    _decode_ModifyDNRequest,
    _encode_ModifyDNRequest,
} from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/ModifyDNRequest.ta.mjs";
import {
    SearchRequest,
    _decode_SearchRequest,
    _encode_SearchRequest,
} from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/SearchRequest.ta.mjs";
import { success } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/LDAPResult-resultCode.ta.mjs";

const bytes = (value: string): Buffer => Buffer.from(value);

function contextExtension(tagNumber: number, content: number): BERElement {
    const element = new BERElement();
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

function text(value: Uint8Array): string {
    return Buffer.from(value).toString("utf8");
}

describe("LDAP encoder component lists", () => {
    it("keeps required BindRequest components and appends an extension", () => {
        const extension = contextExtension(20, 7);
        const encoded = _encode_BindRequest(
            new BindRequest(3, bytes("cn=alice"), { simple: bytes("pw") }, [extension]),
            $.BER,
        );
        expect(encoded.tagClass).toBe(ASN1TagClass.application);
        expect(encoded.tagNumber).toBe(0);
        expect(encoded.sequence).toHaveLength(4);
        expectDense(encoded.sequence);
        expect(encoded.sequence[3].tagClass).toBe(ASN1TagClass.context);
        expect(encoded.sequence[3].tagNumber).toBe(20);

        const decoded = _decode_BindRequest(encoded);
        expect(decoded.version).toBe(3);
        expect(text(decoded.name)).toBe("cn=alice");
        expect(decoded._unrecognizedExtensionsList).toHaveLength(1);
        expect(decoded._unrecognizedExtensionsList[0].tagNumber).toBe(20);
    });

    it("encodes every required SearchRequest component before extensions", () => {
        const encoded = _encode_SearchRequest(
            new SearchRequest(
                bytes(""),
                0,
                0,
                0,
                0,
                false,
                { present: bytes("cn") },
                [],
                [contextExtension(21, 1)],
            ),
            $.BER,
        );
        expect(encoded.sequence).toHaveLength(9);
        expectDense(encoded.sequence);
        expect(encoded.sequence[8].tagNumber).toBe(21);

        const decoded = _decode_SearchRequest(encoded);
        expect(decoded.attributes).toEqual([]);
        expect(decoded._unrecognizedExtensionsList).toHaveLength(1);
    });

    it("omits absent BindResponse optionals and keeps present ones before extensions", () => {
        const requiredOnly = _encode_BindResponse(
            new BindResponse(success, bytes(""), bytes("")),
            $.BER,
        );
        expect(requiredOnly.sequence).toHaveLength(3);
        expectDense(requiredOnly.sequence);
        const decodedRequired = _decode_BindResponse(requiredOnly);
        expect(decodedRequired.referral).toBeUndefined();
        expect(decodedRequired.serverSaslCreds).toBeUndefined();

        const withOptionals = _encode_BindResponse(
            new BindResponse(
                success,
                bytes(""),
                bytes("ok"),
                [bytes("ldap://example")],
                bytes("sasl"),
                [contextExtension(22, 9)],
            ),
            $.BER,
        );
        expect(withOptionals.sequence).toHaveLength(6);
        expectDense(withOptionals.sequence);
        expect(withOptionals.sequence[3].tagClass).toBe(ASN1TagClass.context);
        expect(withOptionals.sequence[3].tagNumber).toBe(3);
        expect(withOptionals.sequence[4].tagClass).toBe(ASN1TagClass.context);
        expect(withOptionals.sequence[4].tagNumber).toBe(7);
        expect(withOptionals.sequence[5].tagNumber).toBe(22);

        const decoded = _decode_BindResponse(withOptionals);
        expect(text(decoded.diagnosticMessage)).toBe("ok");
        expect(decoded.referral?.map(text)).toEqual(["ldap://example"]);
        expect(text(decoded.serverSaslCreds!)).toBe("sasl");
        expect(decoded._unrecognizedExtensionsList[0].tagNumber).toBe(22);
    });

    it("omits an absent ExtendedRequest value and encodes it when present", () => {
        const withoutValue = _encode_ExtendedRequest(
            new ExtendedRequest(bytes("1.2.3")),
            $.BER,
        );
        expect(withoutValue.sequence).toHaveLength(1);
        expect(withoutValue.sequence[0].tagNumber).toBe(0);
        expect(_decode_ExtendedRequest(withoutValue).requestValue).toBeUndefined();

        const withValue = _encode_ExtendedRequest(
            new ExtendedRequest(bytes("1.2.3"), bytes("payload"), [contextExtension(23, 4)]),
            $.BER,
        );
        expect(withValue.sequence).toHaveLength(3);
        expectDense(withValue.sequence);
        expect(withValue.sequence[1].tagNumber).toBe(1);
        expect(withValue.sequence[2].tagNumber).toBe(23);

        const decoded = _decode_ExtendedRequest(withValue);
        expect(text(decoded.requestName)).toBe("1.2.3");
        expect(text(decoded.requestValue!)).toBe("payload");
        expect(decoded._unrecognizedExtensionsList[0].tagNumber).toBe(23);
    });

    it("places ExtendedResponse optionals in tag order before extensions", () => {
        const encoded = _encode_ExtendedResponse(
            new ExtendedResponse(
                success,
                bytes(""),
                bytes(""),
                [bytes("ldap://example")],
                bytes("1.2.3"),
                bytes("value"),
                [contextExtension(24, 5)],
            ),
            $.BER,
        );
        expect(encoded.sequence).toHaveLength(7);
        expectDense(encoded.sequence);
        expect(encoded.sequence.map((component) => component.tagNumber)).toEqual([
            10, 4, 4, 3, 10, 11, 24,
        ]);

        const decoded = _decode_ExtendedResponse(encoded);
        expect(text(decoded.responseName!)).toBe("1.2.3");
        expect(text(decoded.responseValue!)).toBe("value");
        expect(decoded.referral?.map(text)).toEqual(["ldap://example"]);
        expect(decoded._unrecognizedExtensionsList[0].tagNumber).toBe(24);
    });

    it("encodes an empty IntermediateResponse and each optional field", () => {
        const empty = _encode_IntermediateResponse(new IntermediateResponse(), $.BER);
        expect(empty.sequence).toHaveLength(0);
        const decodedEmpty = _decode_IntermediateResponse(empty);
        expect(decodedEmpty.responseName).toBeUndefined();
        expect(decodedEmpty.responseValue).toBeUndefined();

        const named = _encode_IntermediateResponse(
            new IntermediateResponse(bytes("1.2.3"), undefined, [contextExtension(25, 6)]),
            $.BER,
        );
        expect(named.sequence).toHaveLength(2);
        expectDense(named.sequence);
        expect(named.sequence[0].tagNumber).toBe(0);
        expect(named.sequence[1].tagNumber).toBe(25);

        const both = _encode_IntermediateResponse(
            new IntermediateResponse(bytes("1.2.3"), bytes("chunk")),
            $.BER,
        );
        expect(both.sequence.map((component) => component.tagNumber)).toEqual([0, 1]);
        const decodedBoth = _decode_IntermediateResponse(both);
        expect(text(decodedBoth.responseName!)).toBe("1.2.3");
        expect(text(decodedBoth.responseValue!)).toBe("chunk");
    });

    it("omits ModifyDNRequest newSuperior until it is present", () => {
        const withoutSuperior = _encode_ModifyDNRequest(
            new ModifyDNRequest(bytes("cn=a"), bytes("cn=b"), true),
            $.BER,
        );
        expect(withoutSuperior.sequence).toHaveLength(3);
        expect(_decode_ModifyDNRequest(withoutSuperior).newSuperior).toBeUndefined();

        const withSuperior = _encode_ModifyDNRequest(
            new ModifyDNRequest(
                bytes("cn=a"),
                bytes("cn=b"),
                false,
                bytes("ou=people"),
                [contextExtension(26, 8)],
            ),
            $.BER,
        );
        expect(withSuperior.sequence).toHaveLength(5);
        expectDense(withSuperior.sequence);
        expect(withSuperior.sequence[3].tagClass).toBe(ASN1TagClass.context);
        expect(withSuperior.sequence[3].tagNumber).toBe(0);
        expect(withSuperior.sequence[4].tagNumber).toBe(26);

        const decoded = _decode_ModifyDNRequest(withSuperior);
        expect(decoded.deleteoldrdn).toBe(false);
        expect(text(decoded.newSuperior!)).toBe("ou=people");
        expect(decoded._unrecognizedExtensionsList[0].tagNumber).toBe(26);
    });
});
