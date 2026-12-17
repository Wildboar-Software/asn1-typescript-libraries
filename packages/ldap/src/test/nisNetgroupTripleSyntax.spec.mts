import {
    ASN1TagClass,
    ASN1Construction,
    BERElement,
    type ASN1Element,
} from "@wildboar/asn1";
import { _encodeNumericString, BER } from "@wildboar/asn1/functional";
import { nisNetgroupTripleSyntax as decodeWithContext } from "../lib/syntaxDecoders.mjs";
import { nisNetgroupTripleSyntax as encodeWithContext } from "../lib/syntaxEncoders.mjs";
import { _encodeIA5String } from "@wildboar/asn1/functional";

const decodeBPS = (value: Uint8Array | string) => decodeWithContext({}, value);
const encodeBPS = (value: ASN1Element) => encodeWithContext({}, value);

const components = [
    new BERElement(
        ASN1TagClass.context,
        ASN1Construction.constructed,
        0,
        _encodeIA5String("host01", BER)
    ),
    new BERElement(
        ASN1TagClass.context,
        ASN1Construction.constructed,
        1,
        _encodeIA5String("jwilbur", BER)
    ),
    new BERElement(
        ASN1TagClass.context,
        ASN1Construction.constructed,
        2,
        _encodeIA5String("example.com", BER)
    ),
];

describe("nisNetgroupTripleSyntax", () => {
    it("decodes correctly", () => {
        const input = Buffer.from("(host01,jwilbur,example.com)", "utf-8");
        const el = decodeBPS(input);
        const [ k, s, p, ...rest ] = el.sequence;
        expect(k.inner.ia5String).toBe("host01");
        expect(s.inner.ia5String).toBe("jwilbur")
        expect(p.inner.ia5String).toBe("example.com");
        expect(rest).toHaveLength(0);
    });

    it.each([
        [ 0, 3, "(host01,jwilbur,example.com)" ],
        [ 1, 3, "(-,jwilbur,example.com)" ],
        [ 1, 2, "(-,jwilbur,-)" ],
        [ 0, 1, "(host01,-,-)" ],
        [ 2, 3, "(-,-,example.com)" ],
    ])("encodes correctly", (start, end, expected) => {
        const input = BERElement.fromSequence(components.slice(start, end));
        const outbuf = encodeBPS(input);
        const outstr = Buffer.from(outbuf).toString("utf-8");
        expect(outstr).toBe(expected);
    });
});
