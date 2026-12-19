import {
    ASN1Construction,
    ASN1TagClass,
    ASN1UniversalType,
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
        const input = Buffer.from('{ zone "U31", easting "45", northing "100" }', "utf-8");
        const el = decodeUTMCoords(input);
        const [ z, e, n, ...rest ] = el.sequence;
        expect(z.printableString).toBe("U31");
        expect(e.numericString).toBe("45")
        expect(n.numericString).toBe("100");
        expect(rest).toHaveLength(0);
    });

    it.each([
        ['{zone "A00",easting "0",northing "0"}', "A00", "0", "0"],
        ['{ zone "u99", easting "123456", northing "1234567890" }', "u99", "123456", "1234567890"],
        ['{ zone "U31", easting " 1 2 ", northing " 3 4 " }', "U31", " 1 2 ", " 3 4 "],
    ])("decodes GSER input %s", (text, zone, easting, northing) => {
        for (const input of [text, Buffer.from(text, "utf-8")]) {
            const element = decodeUTMCoords(input);
            expect(element.tagClass).toBe(ASN1TagClass.universal);
            expect(element.tagNumber).toBe(ASN1UniversalType.sequence);
            expect(element.construction).toBe(ASN1Construction.constructed);
            const [z, e, n] = element.sequence;
            expect([z.tagNumber, e.tagNumber, n.tagNumber]).toEqual([
                ASN1UniversalType.printableString,
                ASN1UniversalType.numericString,
                ASN1UniversalType.numericString,
            ]);
            expect([z.printableString, e.numericString, n.numericString]).toEqual([zone, easting, northing]);
        }
    });

    it.each([
        "",
        '{ zone "U31", northing "100", easting "45" }',
        '{ easting "45", zone "U31", northing "100" }',
        '{ zone "U31", easting "45" }',
        '{ zone "U31", easting "45", northing "100", extra "1" }',
        '{ zone "U31", easting "45", northing "100", "extra": "1" }',
        '{ zone "U31", easting "45", northing "100", "zone": "U32" }',
        '{ zone "U31", easting "45", northing "100" } trailing',
        '{ zone "U31" easting "45", northing "100" }',
        '{ zone "U31", easting "45", northing "100", }',
        '{ zone "U31", easting "45", northing "100" }\n',
        '{\tzone "U31", easting "45", northing "100" }',
        '{ zone"U31", easting "45", northing "100" }',
        '{ Zone "U31", easting "45", northing "100" }',
        '{"zone":"U31","easting":"45","northing":"100"}',
        '{ zone "U31", easting "4\\u0035", northing "100" }',
        '{ zone "U31", easting 45, northing "100" }',
        '{ zone "U31", easting "45", northing "100 }',
        '{ zone "", easting "45", northing "100" }',
        '{ zone "U", easting "45", northing "100" }',
        '{ zone "U3", easting "45", northing "100" }',
        '{ zone "U310", easting "45", northing "100" }',
        '{ zone "31U", easting "45", northing "100" }',
        '{ zone "U3A", easting "45", northing "100" }',
        '{ zone "é31", easting "45", northing "100" }',
        '{ zone "U31", easting "", northing "100" }',
        '{ zone "U31", easting "  ", northing "100" }',
        '{ zone "U31", easting "1234567", northing "100" }',
        '{ zone "U31", easting "-45", northing "100" }',
        '{ zone "U31", easting "4.5", northing "100" }',
        '{ zone "U31", easting "45", northing "" }',
        '{ zone "U31", easting "45", northing "  " }',
        '{ zone "U31", easting "45", northing "12345678901" }',
        '{ zone "U31", easting "45", northing "+100" }',
    ])("rejects malformed input %j", (text) => {
        expect(() => decodeUTMCoords(text)).toThrow();
        expect(() => decodeUTMCoords(Buffer.from(text, "utf-8"))).toThrow();
    });

    it("uses only the supplied octet view and rejects invalid UTF-8", () => {
        const valid = Buffer.from('{ zone "U31", easting "45", northing "100" }');
        const backing = Buffer.concat([Buffer.from([0xff]), valid, Buffer.from([0xff])]);
        const input = backing.subarray(1, -1);
        const decoded = decodeUTMCoords(input);
        backing.fill(0);
        expect(decoded.sequence[0].printableString).toBe("U31");
        expect(() => decodeUTMCoords(Buffer.from([0xff]))).toThrow();
    });

    it("encodes correctly", () => {
        const input = BERElement.fromSequence([
            _encodePrintableString("U31", BER),
            _encodeNumericString("45", BER),
            _encodeNumericString("100", BER),
        ]);
        const outbuf = encodeUTMCoords(input);
        const outstr = Buffer.from(outbuf).toString("utf-8");
        expect(outstr).toBe('{ zone "U31", easting "45", northing "100" }');
        expect(Buffer.from(decodeUTMCoords(outbuf).toBytes())).toEqual(Buffer.from(input.toBytes()));
    });

    it("rejects a zone longer than three characters", () => {
        const input = BERElement.fromSequence([
            _encodePrintableString("31UX", BER),
            _encodeNumericString("45", BER),
            _encodeNumericString("100", BER),
        ]);
        expect(() => encodeUTMCoords(input)).toThrow();
        const input2 = Buffer.from('{ zone "31UX", easting "45", northing "100" }', "utf-8");
        expect(() => decodeUTMCoords(input2)).toThrow();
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
