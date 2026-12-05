import {
    ASN1Construction,
    ASN1TagClass,
    ASN1UniversalType,
    DERElement,
    ObjectIdentifier,
    type ASN1Element,
} from "@wildboar/asn1";
import {
    DER,
    _encodeBMPString,
    _encodeBoolean,
    _encodeIA5String,
    _encodeInteger,
    _encodeObjectDescriptor,
    _encodeOctetString,
    _encodePrintableString,
    _encodeTeletexString,
    _encodeUniversalString,
    _encodeUTF8String,
    _encodeVisibleString,
} from "@wildboar/asn1/functional";
import { _encode_UnboundedDirectoryString } from "../modules/SelectedAttributeTypes/UnboundedDirectoryString.ta.mjs";
import { TimeSpecification } from "../modules/SelectedAttributeTypes/TimeSpecification.ta.mjs";
import { UUIDPair } from "../modules/SelectedAttributeTypes/UUIDPair.ta.mjs";
import { booleanMatchTyped } from "./equality/booleanMatch.mjs";
import { caseIgnoreListMatchTyped } from "./equality/caseIgnoreListMatch.mjs";
import caseIgnoreMatch, { caseIgnoreMatchTyped } from "./equality/caseIgnoreMatch.mjs";
import integerMatch, { integerMatchTyped } from "./equality/integerMatch.mjs";
import { objectIdentifierMatchTyped } from "./equality/objectIdentifierMatch.mjs";
import { octetStringMatchTyped } from "./equality/octetStringMatch.mjs";
import { uUIDPairMatchTyped } from "./equality/uUIDPairMatch.mjs";
import {
    AttributeTypeAndValue,
} from "../modules/InformationFramework/AttributeTypeAndValue.ta.mjs";
import { evaluateLanguageContext } from "./context/languageContext.mjs";
import { evaluateTemporalContext } from "./context/temporalContext.mjs";
import { readDirectoryString } from "./readValue.mjs";
import { TimeSpecification_time_absolute } from "../modules/SelectedAttributeTypes/TimeSpecification-time-absolute.ta.mjs";

function uds (value: string): ASN1Element {
    return _encode_UnboundedDirectoryString(
        { uTF8String: value },
        () => new DERElement(),
    );
}

const attributeType = ObjectIdentifier.fromParts([ 1, 1, 1, 1 ]);

describe("typed matching inputs", () => {
    it("compares directory strings across string, choice, and element", () => {
        expect(caseIgnoreMatchTyped("hello", "hello")).toBe(true);
        expect(caseIgnoreMatchTyped("hello", { uTF8String: "hello" })).toBe(true);
        expect(caseIgnoreMatchTyped("hello", uds("hello"))).toBe(true);
        expect(caseIgnoreMatchTyped("hello", { uTF8String: "world" })).toBe(false);
        expect(caseIgnoreMatchTyped("hello", _encodeUTF8String("Hello", DER))).toBe(true);
        expect(caseIgnoreMatchTyped("hello", _encodePrintableString("Hello", DER))).toBe(true);
        expect(caseIgnoreMatchTyped(
            "hello",
            _encodeTeletexString(Uint8Array.from([ 0x48, 0x65, 0x6c, 0x6c, 0x6f ]), DER),
        )).toBe(true);
        expect(caseIgnoreMatchTyped("hello", _encodeBMPString("Hello", DER))).toBe(true);
        expect(caseIgnoreMatchTyped("hello", _encodeUniversalString("Hello", DER))).toBe(true);
        expect(caseIgnoreMatchTyped("hello", _encodeIA5String("Hello", DER))).toBe(true);
        expect(caseIgnoreMatchTyped("world", _encodeIA5String("Hello", DER))).toBe(false);
        expect(caseIgnoreMatchTyped("hello", _encodeVisibleString("Hello", DER))).toBe(true);
        expect(caseIgnoreMatchTyped("hello", _encodeObjectDescriptor("Hello", DER))).toBe(true);
        expect(caseIgnoreMatch(
            uds("Hello"),
            new AttributeTypeAndValue(attributeType, uds("hello")),
        )).toBe(true);
    });

    it("prepares ASCII string types without Unicode normalization", () => {
        const normalize = vi.spyOn(String.prototype, "normalize");
        try {
            const printable = _encodePrintableString("  Hello   WORLD  ", DER);
            expect(readDirectoryString(printable, { caseFold: true })).toBe("hello world");
            expect(readDirectoryString(
                { printableString: "  Exact   Case  " },
                { caseFold: false },
            )).toBe("Exact Case");
            expect(readDirectoryString(
                _encodeIA5String("\t Hello\u0000   WORLD\r", DER),
                { caseFold: true },
            )).toBe("hello world");
            expect(readDirectoryString(
                _encodeVisibleString("  Visible   STRING  ", DER),
                { caseFold: true },
            )).toBe("visible string");
            expect(readDirectoryString(
                _encodeObjectDescriptor("  Object   DESCRIPTOR  ", DER),
                { caseFold: true },
            )).toBe("object descriptor");
            expect(normalize).not.toHaveBeenCalled();

            expect(readDirectoryString(
                { printableString: "Hello\tWORLD" },
                { caseFold: true },
            )).toBeUndefined();
            expect(readDirectoryString(
                _encodeUTF8String("ＦＯＯ", DER),
                { caseFold: true },
            )).toBe("foo");
            // Deriving Unicode 3.2 B.2 may also normalize individual code points.
            expect(normalize).toHaveBeenCalled();
        } finally {
            normalize.mockRestore();
        }
    });

    it("compares integers across number, bigint, and element", () => {
        const two = _encodeInteger(2, DER);
        expect(integerMatchTyped(2, 2n)).toBe(true);
        expect(integerMatchTyped(2n, two)).toBe(true);
        expect(integerMatchTyped(2, 3n)).toBe(false);
        expect(integerMatchTyped(2n, 2n)).toBe(true);
        expect(integerMatch(two, new AttributeTypeAndValue(attributeType, two))).toBe(true);
    });

    it("compares booleans, object identifiers, and octet strings heterogeneously", () => {
        expect(booleanMatchTyped(true, _encodeBoolean(true, DER))).toBe(true);
        expect(booleanMatchTyped(false, true)).toBe(false);

        const oid = ObjectIdentifier.fromString("2.5.4.3");
        const encoded = new DERElement(
            ASN1TagClass.universal,
            ASN1Construction.primitive,
            ASN1UniversalType.objectIdentifier,
            oid,
        );
        expect(objectIdentifierMatchTyped(oid, "2.5.4.3")).toBe(true);
        expect(objectIdentifierMatchTyped(oid, encoded)).toBe(true);
        expect(objectIdentifierMatchTyped(ObjectIdentifier.fromString("2.5.4.4"), encoded)).toBe(false);

        const bytes = new Uint8Array([ 1, 2, 3 ]);
        expect(octetStringMatchTyped(bytes, _encodeOctetString(bytes, DER))).toBe(true);
        expect(octetStringMatchTyped(new Uint8Array([ 1, 2 ]), bytes)).toBe(false);
    });

    it("matches a string list against directory-string lines", () => {
        expect(caseIgnoreListMatchTyped(
            [ "main street" ],
            [ { uTF8String: "main street" } ],
        )).toBe(true);
        expect(caseIgnoreListMatchTyped(
            [ "main street" ],
            [ { printableString: "Other" } ],
        )).toBe(false);
    });

    it("matches a language code string against a PrintableString element", () => {
        expect(evaluateLanguageContext("en", _encodePrintableString("en", DER))).toBe(true);
        expect(evaluateLanguageContext(_encodePrintableString("fr", DER), "en")).toBe(false);
    });

    it("matches a Date assertion against a decoded TimeSpecification", () => {
        const spec = new TimeSpecification({
            absolute: new TimeSpecification_time_absolute(
                new Date("2020-01-01T00:00:00Z"),
                new Date("2020-12-31T00:00:00Z"),
            ),
        });
        expect(evaluateTemporalContext(new Date("2020-06-01T00:00:00Z"), spec)).toBe(true);
        expect(evaluateTemporalContext({ at: new Date("2019-01-01T00:00:00Z") }, spec)).toBe(false);
    });

    it("matches decoded UUID pairs without re-encoding them", () => {
        const issuer = new Uint8Array(16);
        const subject = new Uint8Array(16);
        subject[0] = 1;
        const pair = new UUIDPair(issuer, subject);
        const same = new UUIDPair(Uint8Array.from(issuer), Uint8Array.from(subject));
        const other = new UUIDPair(issuer, issuer);
        expect(uUIDPairMatchTyped(pair, same)).toBe(true);
        expect(uUIDPairMatchTyped(pair, other)).toBe(false);
    });
});
