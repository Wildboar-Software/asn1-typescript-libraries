import {
    BERElement,
    type ASN1Element,
} from "@wildboar/asn1";
import { _encodeNumericString, BER } from "@wildboar/asn1/functional";
import { bootParameterSyntax as decodeWithContext } from "../lib/syntaxDecoders.mjs";
import { bootParameterSyntax as encodeWithContext } from "../lib/syntaxEncoders.mjs";
import { _encodeIA5String } from "@wildboar/asn1/functional";

const decodeBPS = (value: Uint8Array | string) => decodeWithContext({}, value);
const encodeBPS = (value: ASN1Element) => encodeWithContext({}, value);

describe("bootParameterSyntax", () => {
    it("decodes correctly", () => {
        const input = Buffer.from("foo=bar:/baz/quux", "utf-8");
        const el = decodeBPS(input);
        const [ k, s, p, ...rest ] = el.sequence;
        expect(k.ia5String).toBe("foo");
        expect(s.ia5String).toBe("bar")
        expect(p.ia5String).toBe("/baz/quux");
        expect(rest).toHaveLength(0);
    });

    it("encodes correctly", () => {
        const input = BERElement.fromSequence([
            _encodeIA5String("foo", BER),
            _encodeIA5String("bar", BER),
            _encodeIA5String("/baz/quux", BER),
        ]);
        const outbuf = encodeBPS(input);
        const outstr = Buffer.from(outbuf).toString("utf-8");
        expect(outstr).toBe("foo=bar:/baz/quux");
    });
});
