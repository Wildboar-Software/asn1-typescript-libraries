import {
    BERElement,
    type ASN1Element,
} from "@wildboar/asn1";
import { _encodeNumericString, BER } from "@wildboar/asn1/functional";
import { utmCoords as decodeWithContext } from "../lib/syntaxDecoders.mjs";
import { utmCoords as encodeWithContext } from "../lib/syntaxEncoders.mjs";
import { _encodePrintableString } from "@wildboar/asn1/functional";

const decodeUTMCoords = (value: Uint8Array | string) => decodeWithContext({}, value);
const encodeUTMCoords = (value: ASN1Element) => encodeWithContext({}, value);

describe("utmCoords", () => {
    it("decodes correctly", () => {
        const input = Buffer.from('{ zone "31U", easting "45", northing "100" }', "utf-8");
        const el = decodeUTMCoords(input);
        const [ z, e, n, ...rest ] = el.sequence;
        expect(z.printableString).toBe("31U");
        expect(e.numericString).toBe("45")
        expect(n.numericString).toBe("100");
        expect(rest).toHaveLength(0);
    });

    it("encodes correctly", () => {
        const input = BERElement.fromSequence([
            _encodePrintableString("31U", BER),
            _encodeNumericString("45", BER),
            _encodeNumericString("100", BER),
        ]);
        const outbuf = encodeUTMCoords(input);
        const outstr = Buffer.from(outbuf).toString("utf-8");
        expect(outstr).toBe('{ zone "31U", easting "45", northing "100" }');
    });

    it("preserves a zone longer than three characters", () => {
        const input = BERElement.fromSequence([
            _encodePrintableString("31UX", BER),
            _encodeNumericString("45", BER),
            _encodeNumericString("100", BER),
        ]);
        const output = encodeUTMCoords(input);
        expect(Buffer.from(output).toString("utf-8"))
            .toBe('{ zone "31UX", easting "45", northing "100" }');
        expect(decodeUTMCoords(output).sequence[0].printableString).toBe("31UX");
    });

    it("rejects a zone containing a character invalid in PrintableString", () => {
        const input = BERElement.fromSequence([
            _encodePrintableString('31"U', BER),
            _encodeNumericString("45", BER),
            _encodeNumericString("100", BER),
        ]);
        expect(() => encodeUTMCoords(input)).toThrow();
    });
});
