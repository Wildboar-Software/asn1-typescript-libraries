import {
    ASN1Construction,
    ASN1TagClass,
    ASN1UniversalType,
    BERElement,
    type ASN1Element,
} from "@wildboar/asn1";
import { fax as decodeWithContext } from "../lib/syntaxDecoders.mjs";
import { fax as encodeWithContext } from "../lib/syntaxEncoders.mjs";

const decodeFax = (value: Uint8Array | string) => decodeWithContext({}, value);
const encodeFax = (value: ASN1Element) => encodeWithContext({}, value);

function implicitContext(tag: number, inner: BERElement): BERElement {
    const el = new BERElement(ASN1TagClass.context, inner.construction, tag);
    el.value = inner.value;
    return el;
}

function g3Body(parameters: ASN1Element[], data: ASN1Element[]): BERElement {
    return BERElement.fromSequence([
        BERElement.fromSet(parameters),
        BERElement.fromSequence(data),
    ]);
}

function faxElement(parameters: ASN1Element[] = [], data: ASN1Element[] = []): BERElement {
    return new BERElement(
        ASN1TagClass.context,
        ASN1Construction.constructed,
        3,
        g3Body(parameters, data),
    );
}

function integer(value: number): BERElement {
    return new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.integer,
        value,
    );
}

function bitString(bits: number[]): BERElement {
    return new BERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.bitString,
        new Uint8ClampedArray(bits),
    );
}

describe("RFC 4517 Fax syntax", () => {
    it("round-trips an empty G3 facsimile body part", () => {
        const encoded = encodeFax(faxElement());
        expect(Array.from(encoded)).toEqual([ 0xa3, 0x06, 0x30, 0x04, 0x31, 0x00, 0x30, 0x00 ]);
        const decoded = decodeFax(encoded);
        expect(decoded.tagClass).toBe(ASN1TagClass.context);
        expect(decoded.tagNumber).toBe(3);
        expect(decoded.construction).toBe(ASN1Construction.constructed);
        const [ parameters, data ] = decoded.inner.sequence;
        expect(parameters.set).toHaveLength(0);
        expect(data.sequence).toHaveLength(0);
        expect(Buffer.from(encodeFax(decoded))).toEqual(Buffer.from(encoded));
    });

    it("accepts optional SET members in either order and BIT STRING pages", () => {
        const pages = implicitContext(0, integer(2));
        const nbp = implicitContext(1, bitString([ 1, 0, 1 ]));
        const page = bitString([ 1, 1, 0, 0 ]);
        const encoded = encodeFax(faxElement([ nbp, pages ], [ page ]));
        const decoded = decodeFax(encoded);
        const [ parameters, data ] = decoded.inner.sequence;
        expect(parameters.set.map((el) => el.tagNumber).sort()).toEqual([ 0, 1 ]);
        expect(data.sequence).toHaveLength(1);
        expect(data.sequence[0].tagNumber).toBe(ASN1UniversalType.bitString);
        expect(Buffer.from(encodeFax(decoded))).toEqual(Buffer.from(encoded));
    });

    it("does not decode BIT STRING contents", () => {
        const invalidBits = new BERElement(
            ASN1TagClass.universal,
            ASN1Construction.primitive,
            ASN1UniversalType.bitString,
        );
        invalidBits.value = new Uint8Array(0);
        const encoded = encodeFax(faxElement([], [ invalidBits ]));
        const decoded = decodeFax(encoded);
        expect(decoded.inner.sequence[1].sequence[0].value).toHaveLength(0);
        expect(() => decoded.inner.sequence[1].sequence[0].bitString).toThrow();
    });

    it("accepts a constructed BIT STRING without decoding it", () => {
        const fragment = bitString([ 1 ]);
        const constructed = new BERElement(
            ASN1TagClass.universal,
            ASN1Construction.constructed,
            ASN1UniversalType.bitString,
            fragment,
        );
        const encoded = encodeFax(faxElement([], [ constructed ]));
        const decoded = decodeFax(encoded);
        expect(decoded.inner.sequence[1].sequence[0].construction)
            .toBe(ASN1Construction.constructed);
        expect(Buffer.from(encodeFax(decoded))).toEqual(Buffer.from(encoded));
    });

    it("does not retain mutable input octet views", () => {
        const encoded = encodeFax(faxElement([ implicitContext(0, integer(1)) ]));
        const backing = Uint8Array.from(encoded);
        const decoded = decodeFax(backing);
        backing.fill(0xff);
        expect(Buffer.from(encodeFax(decoded))).toEqual(Buffer.from(encoded));
    });

    it("decodes only the bytes in a Uint8Array view", () => {
        const encoded = encodeFax(faxElement());
        const backing = new Uint8Array(encoded.length + 2);
        backing.set(encoded, 1);
        const decoded = decodeFax(backing.subarray(1, backing.length - 1));
        expect(Buffer.from(encodeFax(decoded))).toEqual(Buffer.from(encoded));
    });

    it("consumes exactly one BER value", () => {
        const encoded = encodeFax(faxElement());
        expect(() => decodeFax(Uint8Array.of(...encoded, 0x00))).toThrow();
        expect(() => decodeFax(Uint8Array.of(...encoded, ...encoded))).toThrow();
        expect(() => decodeFax(new Uint8Array())).toThrow();
    });

    it("rejects tags and construction that are not a Fax", () => {
        expect(() => encodeFax(BERElement.fromSequence([]))).toThrow();
        expect(() => decodeFax(BERElement.fromSequence([]).toBytes())).toThrow();
        const primitive = new BERElement(
            ASN1TagClass.context,
            ASN1Construction.primitive,
            3,
        );
        expect(() => encodeFax(primitive)).toThrow();
        const extra = faxElement();
        extra.inner.sequence = [
            BERElement.fromSet([]),
            BERElement.fromSequence([]),
            BERElement.fromSequence([]),
        ];
        expect(() => encodeFax(extra)).toThrow();
        const notSet = new BERElement(
            ASN1TagClass.context,
            ASN1Construction.constructed,
            3,
            BERElement.fromSequence([
                BERElement.fromSequence([]),
                BERElement.fromSequence([]),
            ]),
        );
        expect(() => encodeFax(notSet)).toThrow();
        const unknown = faxElement([
            new BERElement(ASN1TagClass.context, ASN1Construction.primitive, 2, 1),
        ]);
        expect(() => encodeFax(unknown)).toThrow();
        const constructedPages = new BERElement(
            ASN1TagClass.context,
            ASN1Construction.constructed,
            0,
            integer(1),
        );
        expect(() => encodeFax(faxElement([ constructedPages ]))).toThrow();
        const notBitString = new BERElement(
            ASN1TagClass.universal,
            ASN1Construction.primitive,
            ASN1UniversalType.octetString,
            Uint8Array.of(1),
        );
        expect(() => encodeFax(faxElement([], [ notBitString ]))).toThrow();
        const duplicate = faxElement([
            implicitContext(0, integer(1)),
            implicitContext(0, integer(2)),
        ]);
        expect(() => encodeFax(duplicate)).toThrow();
    });
});
