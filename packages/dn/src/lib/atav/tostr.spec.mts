import {
    ASN1Construction,
    ASN1TagClass,
    ASN1UniversalType,
    BERElement,
    DURATION_EQUIVALENT,
    ObjectIdentifier,
} from "@wildboar/asn1";
import {
    BER,
    _encodeBitString,
    _encodeBMPString,
    _encodeBoolean,
    _encodeDate,
    _encodeDateTime,
    _encodeDuration,
    _encodeEnumerated,
    _encodeGeneralizedTime,
    _encodeGeneralString,
    _encodeGraphicString,
    _encodeIA5String,
    _encodeInteger,
    _encodeIRI,
    _encodeNull,
    _encodeNumericString,
    _encodeObjectDescriptor,
    _encodeObjectIdentifier,
    _encodeOctetString,
    _encodePrintableString,
    _encodeReal,
    _encodeRelativeIRI,
    _encodeRelativeOID,
    _encodeSequence,
    _encodeTeletexString,
    _encodeTime,
    _encodeTimeOfDay,
    _encodeUniversalString,
    _encodeUTCTime,
    _encodeUTF8String,
    _encodeVisibleString,
} from "@wildboar/asn1/functional";
import type { ASN1Element } from "@wildboar/asn1";
import { describe, expect, it } from "vitest";
import { AttributeTypeAndValue } from "../AttributeTypeAndValue.ta.mjs";
import { rdnSequenceToKey } from "../RDNSequence.ta.mjs";
import { rdnSequenceFromStringX520 } from "../rdnseq/fromstr.mjs";
import { rdnSequenceToString } from "../rdnseq/tostr.mjs";
import attributeTypeAndValueToString, {
    attributeTypeAndValueToLdapString,
    attributeTypeAndValueToUnescapedString,
    defaultValueEncoder,
    distinguishedValueToString,
    looksLikeStringList,
} from "./tostr.mjs";

const INSTANT = new Date(Date.UTC(2020, 0, 2, 3, 4, 5));

function contextElement(): BERElement {
    const el = new BERElement();
    el.tagClass = ASN1TagClass.context;
    el.construction = ASN1Construction.primitive;
    el.tagNumber = 1;
    el.value = new Uint8Array([0xff]);
    return el;
}

function unrecognizedUniversal(): BERElement {
    const el = new BERElement();
    el.tagClass = ASN1TagClass.universal;
    el.construction = ASN1Construction.primitive;
    el.tagNumber = ASN1UniversalType.videotexString;
    el.value = new Uint8Array([0x01]);
    return el;
}

function constructedOctetString(): BERElement {
    const fragment = new BERElement();
    fragment.tagClass = ASN1TagClass.universal;
    fragment.construction = ASN1Construction.primitive;
    fragment.tagNumber = ASN1UniversalType.octetString;
    fragment.octetString = new Uint8Array([0xbe, 0xef]);

    const el = new BERElement();
    el.tagClass = ASN1TagClass.universal;
    el.construction = ASN1Construction.constructed;
    el.tagNumber = ASN1UniversalType.octetString;
    el.sequence = [fragment];
    return el;
}

describe("defaultValueEncoder()", () => {
    it("prefixes the hexadecimal encoding of the element", () => {
        expect(defaultValueEncoder(contextElement())).toBe("#8101ff");
        expect(defaultValueEncoder(unrecognizedUniversal())).toBe("#150101");
    });

    it("hex-encodes only the element's octets when the Node.js Buffer pool wraps", () => {
        const el = _encodeUTF8String("admin", BER);
        // `toBytes()` uses Buffer.allocUnsafe, which slices an 8 KiB pool.
        // Paint a slab with 0x2f (`/`) and leave 8 bytes so the first 7-byte
        // encoding fits and the next wraps. Mixing `.buffer` from the first
        // call with `.byteOffset` from the second would then hex leftover
        // pool bytes (the reported `#2f2f2053656520` was "// See ").
        let positioned = false;
        for (let i = 0; i < Buffer.poolSize; i++) {
            const start = Buffer.allocUnsafe(1);
            if (start.byteOffset === 0) {
                start.fill(0x2f);
                break;
            }
        }
        for (let i = 0; i < Buffer.poolSize; i++) {
            const probe = Buffer.allocUnsafe(1);
            probe.fill(0x2f);
            const alignedOffset = (probe.byteOffset + 1 + 7) & ~7;
            if (Buffer.poolSize - alignedOffset === 8) {
                positioned = true;
                break;
            }
        }
        expect(positioned).toBe(true);
        expect(defaultValueEncoder(el)).toBe("#0c0561646d696e");
        expect(el.utf8String).toBe("admin");
    });
});

describe("distinguishedValueToString()", () => {
    const type_ = ObjectIdentifier.fromParts([2, 5, 4, 3]);
    const cases: ReadonlyArray<readonly [string, ASN1Element, string | null]> = [
        ["TRUE", _encodeBoolean(true, BER), "TRUE"],
        ["FALSE", _encodeBoolean(false, BER), "FALSE"],
        ["a positive integer", _encodeInteger(42, BER), "42"],
        ["a negative integer", _encodeInteger(-7, BER), "-7"],
        ["a bit string", _encodeBitString(new Uint8ClampedArray([1, 0, 1, 1]), BER), "'1011'B"],
        ["a primitive octet string", _encodeOctetString(new Uint8Array([0xde, 0xad]), BER), "'dead'H"],
        ["a constructed octet string", constructedOctetString(), "'beef'H"],
        ["NULL", _encodeNull(null, BER), "NULL"],
        ["an object identifier", _encodeObjectIdentifier(ObjectIdentifier.fromParts([1, 2, 3]), BER), "1.2.3"],
        ["an object descriptor", _encodeObjectDescriptor("router", BER), "router"],
        ["a real", _encodeReal(1.5, BER), "1.5"],
        ["an enumerated", _encodeEnumerated(3, BER), "3"],
        ["a UTF8String", _encodeUTF8String("Jonathan", BER), "Jonathan"],
        ["a relative OID", _encodeRelativeOID([1, 2, 3], BER), "1.2.3"],
        ["a TIME", _encodeTime("2020-01-02", BER), "2020-01-02"],
        ["a SEQUENCE", _encodeSequence([], BER), null],
        ["a NumericString", _encodeNumericString("123", BER), "123"],
        ["a PrintableString", _encodePrintableString("Hi", BER), "Hi"],
        ["a TeletexString", _encodeTeletexString(new Uint8Array([0x41, 0xa4]), BER), "A$"],
        ["an IA5String", _encodeIA5String("abc", BER), "abc"],
        ["a UTCTime", _encodeUTCTime(INSTANT, BER), "2020-01-02T03:04:05.000Z"],
        ["a GeneralizedTime", _encodeGeneralizedTime(INSTANT, BER), "2020-01-02T03:04:05.000Z"],
        ["a GraphicString", _encodeGraphicString("g", BER), "g"],
        ["a VisibleString", _encodeVisibleString("v", BER), "v"],
        ["a GeneralString", _encodeGeneralString("G", BER), "G"],
        ["a UniversalString", _encodeUniversalString("U", BER), "U"],
        ["a BMPString", _encodeBMPString("B", BER), "B"],
        ["a DATE-TIME", _encodeDateTime(INSTANT, BER), "2020-01-02T03:04:05.000Z"],
        [
            "a DURATION",
            _encodeDuration(new DURATION_EQUIVALENT(1, undefined, undefined, 2, undefined, undefined, 3, undefined), BER),
            "DURATION { years 1days 2seconds 3}",
        ],
        ["an OID-IRI", _encodeIRI("/ISO/Member", BER), "/ISO/Member"],
        ["a RELATIVE-OID-IRI", _encodeRelativeIRI("Member", BER), "Member"],
        ["a non-universal element", contextElement(), null],
        ["an unrecognized universal type", unrecognizedUniversal(), null],
    ];

    it.each(cases)("stringifies %s", (_label, element, expected) => {
        expect(distinguishedValueToString(type_, element)).toBe(expected);
    });

    it.each([
        "2.25.9007199254740990",
        "2.25.9007199254740991",
        "2.25.9007199254740992",
        "2.25.9007199254740993",
        "2.9007199254740911",
        "2.9007199254740912",
        "2.9007199254740991",
        "2.9007199254740993.3",
        "0.39.9007199254740993",
        "1.39.9007199254740993",
        "1.2.999999999999999999999999999999999999",
    ])("formats a constructed OBJECT IDENTIFIER value %s exactly", (oid) => {
        const value = _encodeObjectIdentifier(ObjectIdentifier.fromStringWithBigArcs(oid), BER);
        expect(distinguishedValueToString(type_, value)).toBe(oid);
        expect(distinguishedValueToString(type_, value, true)).toBe(oid);

        const atav = new AttributeTypeAndValue(ObjectIdentifier.fromParts([2, 5, 4, 106]), value);
        expect(atav.toString()).toBe(`objectIdentifier=${oid}`);
        expect(atav.toKey()).toBe(`2.5.4.106=${oid}`);
        const reparsed = AttributeTypeAndValue.fromStringX520(atav.toLdapString());
        expect(reparsed.value.objectIdentifier.toString()).toBe(oid);
        const fromJSON = AttributeTypeAndValue.fromJSON(atav.toJSON());
        expect(fromJSON.value.objectIdentifier.toString()).toBe(oid);
    });

    it("stringifies a DATE as an ISO-8601 instant", () => {
        const localDate = new Date(2020, 0, 2);
        expect(distinguishedValueToString(type_, _encodeDate(localDate, BER))).toBe(localDate.toISOString());
    });

    it("stringifies a TIME-OF-DAY as unpadded UTC hours, minutes, and seconds", () => {
        const element = _encodeTimeOfDay(new Date(2020, 0, 2, 15, 4, 5), BER);
        const tod = element.timeOfDay;
        expect(distinguishedValueToString(type_, element)).toBe(
            `${tod.getUTCHours()}:${tod.getUTCMinutes()}:${tod.getUTCSeconds()}`,
        );
    });
});

describe("postal addresses", () => {
    const postalAddress = ObjectIdentifier.fromParts([2, 5, 4, 16]);
    const lines = ["123 Main St", "Apt 4", "Springfield", "IL", "62704", "US"];

    function utf8Lines(text: readonly string[]): ASN1Element {
        return _encodeSequence(text.map((line) => _encodeUTF8String(line, BER)), BER);
    }

    it("joins six directory-string lines with $", () => {
        expect(distinguishedValueToString(postalAddress, utf8Lines(lines))).toBe(lines.join("$"));
    });

    it("stringifies each DirectoryString alternative in a line", () => {
        const value = _encodeSequence([
            _encodeUTF8String("utf8", BER),
            _encodePrintableString("printable", BER),
            _encodeBMPString("bmp", BER),
            _encodeUniversalString("universal", BER),
            _encodeTeletexString(new Uint8Array([0x41, 0xa4]), BER),
            _encodeUTF8String("tail", BER),
        ], BER);
        expect(distinguishedValueToString(postalAddress, value)).toBe(String.raw`utf8$printable$bmp$universal$A\24$tail`);
    });

    it.each([
        ["postalAddress", ObjectIdentifier.fromParts([2, 5, 4, 16])],
        ["registeredAddress", ObjectIdentifier.fromParts([2, 5, 4, 26])],
    ] as const)("escapes and round-trips the lines of %s", (name, type_) => {
        const lines = ["A$B", "C\\D", "E, +\\24$"];
        const atav = new AttributeTypeAndValue(type_, utf8Lines(lines));
        const syntaxValue = String.raw`A\24B$C\5CD$E, +\5C24\24`;
        const dnValue = String.raw`A\\24B$C\\5CD$E\, \+\\5C24\\24`;

        expect(atav.valueToString()).toBe(syntaxValue);
        expect(atav.toUnescapedString()).toBe(`${name}=${syntaxValue}`);
        expect(atav.toString()).toBe(`${name}=${dnValue}`);
        expect(atav.toLdapString()).toBe(`${name}=${dnValue}`);

        const parsed = AttributeTypeAndValue.fromStringX520(atav.toString());
        expect(parsed.value.sequence.map((line) => (
            line.tagNumber === ASN1UniversalType.printableString
                ? line.printableString
                : line.utf8String
        ))).toEqual(lines);

        const dn = [[atav, AttributeTypeAndValue.fromStringX520("cn=Example")]];
        const parsedDN = rdnSequenceFromStringX520(rdnSequenceToString(dn));
        expect(parsedDN[0][0].value.sequence.map((line) => (
            line.tagNumber === ASN1UniversalType.printableString
                ? line.printableString
                : line.utf8String
        ))).toEqual(lines);

        for (const input of [
            ["$"],
            ["\\"],
            [String.raw`\24`, String.raw`\5C`],
            ["$\\$", "\\\\", " $,+"],
            ["#first", "last "],
        ]) {
            const original = new AttributeTypeAndValue(type_, utf8Lines(input));
            const roundTrip = AttributeTypeAndValue.fromStringX520(original.toString());
            expect(roundTrip.value.sequence.map((line) => (
                line.tagNumber === ASN1UniversalType.printableString
                    ? line.printableString
                    : line.utf8String
            ))).toEqual(input);
        }
    });

    it.each([
        ["postalAddress", ObjectIdentifier.fromParts([2, 5, 4, 16])],
        ["registeredAddress", ObjectIdentifier.fromParts([2, 5, 4, 26])],
    ] as const)("preserves %s line boundaries in comparison keys", (_name, type_) => {
        const make = (lines: string[]) => new AttributeTypeAndValue(type_, utf8Lines(lines));
        const single = make(["A$B"]);
        const multiple = make(["A", "B"]);
        const literalEscape = make([String.raw`A\24B`]);
        const equivalent = make(["  a＄b  "]);
        const backslash = make([String.raw`A\B`]);
        const equivalentBackslash = make(["a＼b"]);

        expect(single.compare(multiple)).toBe(false);
        expect(single.toKey()).toBe(String.raw`${type_.toString()}=a\\24b`);
        expect(single.toKey()).not.toBe(multiple.toKey());
        expect(rdnSequenceToKey([[single]])).not.toBe(rdnSequenceToKey([[multiple]]));
        expect(single.compare(literalEscape)).toBe(false);
        expect(single.toKey()).not.toBe(literalEscape.toKey());
        expect(single.compare(equivalent)).toBe(true);
        expect(single.toKey()).toBe(equivalent.toKey());
        expect(backslash.compare(equivalentBackslash)).toBe(true);
        expect(backslash.toKey()).toBe(equivalentBackslash.toKey());
    });

    it("preserves line boundaries for heuristically recognized string lists", () => {
        const type_ = ObjectIdentifier.fromParts([1, 3, 6, 1, 4, 1, 99999, 1]);
        const single = new AttributeTypeAndValue(type_, utf8Lines(["a$b"]));
        const multiple = new AttributeTypeAndValue(type_, utf8Lines(["a", "b"]));
        expect(single.compare(multiple)).toBe(false);
        expect(single.toKey()).not.toBe(multiple.toKey());
    });

    it("does not display an empty sequence", () => {
        expect(distinguishedValueToString(ObjectIdentifier.fromParts([2, 5, 4, 3]), _encodeSequence([], BER))).toBeNull();
    });

    it.each([
        ["postalAddress", ObjectIdentifier.fromString("2.5.4.16")],
        ["registeredAddress", ObjectIdentifier.fromString("2.5.4.26")],
        ["unrecognized", ObjectIdentifier.fromString("1.3.6.1.4.1.99999.1")],
    ] as const)("falls back to BER for malformed %s string-list shapes", (_name, type_) => {
        const fakeString = new BERElement(ASN1TagClass.context, ASN1Construction.primitive, ASN1UniversalType.utf8String);
        fakeString.value = Uint8Array.of(0x41);
        const primitiveSequence = new BERElement(ASN1TagClass.universal, ASN1Construction.primitive, ASN1UniversalType.sequence);
        primitiveSequence.value = Uint8Array.of(0x0c, 1, 0x41);
        const truncatedSequence = new BERElement(ASN1TagClass.universal, ASN1Construction.constructed, ASN1UniversalType.sequence);
        truncatedSequence.value = Uint8Array.of(0x0c, 2, 0x41);
        const contextSequence = new BERElement(ASN1TagClass.context, ASN1Construction.constructed, ASN1UniversalType.sequence);
        contextSequence.value = Uint8Array.of(0x0c, 1, 0x41);
        const valid = new AttributeTypeAndValue(type_, utf8Lines(["A"]));
        for (const value of [
            _encodeSequence([], BER),
            _encodeSequence([_encodeSequence([_encodeUTF8String("A", BER)], BER)], BER),
            _encodeSequence([_encodeUTF8String("A", BER), _encodeInteger(1, BER)], BER),
            _encodeSequence([fakeString], BER),
            primitiveSequence,
            truncatedSequence,
            contextSequence,
        ]) {
            const atav = new AttributeTypeAndValue(type_, value);
            const fallback = `${type_.toString()}=${defaultValueEncoder(value)}`;
            expect(looksLikeStringList(value)).toBe(false);
            expect(atav.valueToString()).toBeNull();
            expect(atav.valueToString(true)).toBeNull();
            expect(atav.toString()).toBe(fallback);
            expect(atav.toUnescapedString()).toBe(fallback);
            expect(atav.toLdapString()).toBe(fallback);
            expect(atav.toKey()).toBe(fallback);
            expect(atav.compare(atav)).toBe(true);
            expect(atav.compare(valid)).toBe(false);
            expect(valid.compare(atav)).toBe(false);
            expect(atav.toKey()).not.toBe(valid.toKey());
        }
    });

    it.each([
        ObjectIdentifier.fromString("2.5.4.16"),
        ObjectIdentifier.fromString("2.5.4.26"),
    ])("handles deeply nested BER postal values without recursing for %s", (type_) => {
        function nested(leaf: number): BERElement {
            let bytes = Buffer.from([0x0c, 1, leaf]);
            for (let i = 0; i < 5000; i++) {
                const n = bytes.length;
                const header = n < 128 ? [0x30, n]
                    : n < 256 ? [0x30, 0x81, n] : [0x30, 0x82, n >> 8, n & 255];
                bytes = Buffer.concat([Buffer.from(header), bytes]);
            }
            const el = new BERElement();
            el.fromBytes(bytes, true);
            return el;
        }
        const a = new AttributeTypeAndValue(type_, nested(0x41));
        const same = new AttributeTypeAndValue(type_, nested(0x41));
        const different = new AttributeTypeAndValue(type_, nested(0x61));
        const fallback = `${type_.toString()}=${defaultValueEncoder(a.value)}`;
        expect(a.valueToString()).toBeNull();
        expect(a.valueToString(true)).toBeNull();
        expect(a.toString()).toBe(fallback);
        expect(a.toUnescapedString()).toBe(fallback);
        expect(a.toLdapString()).toBe(fallback);
        expect(a.toKey()).toBe(fallback);
        expect(a.compare(same)).toBe(true);
        expect(a.toKey()).toBe(same.toKey());
        expect(a.compare(different)).toBe(false);
        expect(a.toKey()).not.toBe(different.toKey());
    });

    it("continues to decode constructed DirectoryString lines", () => {
        const line = new BERElement(ASN1TagClass.universal, ASN1Construction.constructed, ASN1UniversalType.utf8String);
        line.sequence = [_encodeOctetString(Buffer.from("Hello"), BER)];
        const address = new AttributeTypeAndValue(postalAddress, _encodeSequence([line], BER));
        const plain = new AttributeTypeAndValue(postalAddress, utf8Lines(["hello"]));
        expect(address.valueToString()).toBe("Hello");
        expect(address.compare(plain)).toBe(true);
        expect(address.toKey()).toBe(plain.toKey());
    });
});

describe("distinguishedValueToString() with comparable", () => {
    const commonName = ObjectIdentifier.fromParts([2, 5, 4, 3]);
    const serialNumber = ObjectIdentifier.fromParts([2, 5, 4, 5]);
    const urnC = ObjectIdentifier.fromParts([2, 5, 4, 89]);
    const telephoneNumber = ObjectIdentifier.fromParts([2, 5, 4, 20]);
    const postalAddress = ObjectIdentifier.fromParts([2, 5, 4, 16]);
    const dnsName = ObjectIdentifier.fromParts([2, 5, 4, 100]);
    const intEmail = ObjectIdentifier.fromParts([2, 5, 4, 104]);
    const jid = ObjectIdentifier.fromParts([2, 5, 4, 105]);
    const emailAddress = ObjectIdentifier.fromParts([1, 2, 840, 113549, 1, 9, 1]);
    const mail = ObjectIdentifier.fromParts([0, 9, 2342, 19200300, 100, 1, 3]);
    const homePhone = ObjectIdentifier.fromParts([0, 9, 2342, 19200300, 100, 1, 20]);
    const mobile = ObjectIdentifier.fromParts([0, 9, 2342, 19200300, 100, 1, 41]);
    const pager = ObjectIdentifier.fromParts([0, 9, 2342, 19200300, 100, 1, 42]);
    const unrecognized = ObjectIdentifier.fromParts([1, 3, 6, 1, 4, 1, 99999, 1]);

    const cmp = (type_: ObjectIdentifier, el: ASN1Element): string | null =>
        distinguishedValueToString(type_, el, true);

    it("does not normalize when comparable is not set", () => {
        expect(distinguishedValueToString(commonName, _encodeUTF8String(" Jonathan  WILBUR ", BER)))
            .toBe(" Jonathan  WILBUR ");
    });

    it("prepares and case-folds directory strings", () => {
        expect(cmp(commonName, _encodeUTF8String("  Jonathan \t WILBUR ", BER))).toBe("jonathan wilbur");
        expect(cmp(commonName, _encodePrintableString("Jonathan Wilbur", BER))).toBe("jonathan wilbur");
        expect(cmp(commonName, _encodeBMPString("JONATHAN WILBUR", BER))).toBe("jonathan wilbur");
        expect(cmp(commonName, _encodeUniversalString("jonathan wilbur", BER))).toBe("jonathan wilbur");
        expect(cmp(commonName, _encodeTeletexString(new Uint8Array([0x41, 0x42]), BER))).toBe("ab");
        expect(cmp(commonName, _encodeIA5String("ABC", BER))).toBe("abc");
    });

    it("applies full case folding", () => {
        expect(cmp(commonName, _encodeUTF8String("Straße", BER)))
            .toBe(cmp(commonName, _encodeUTF8String("STRASSE", BER)));
    });

    it("case-folds serialNumber", () => {
        expect(cmp(serialNumber, _encodePrintableString("  ABC  123 ", BER))).toBe("abc 123");
    });

    it("preserves case while preparing urnC", () => {
        expect(cmp(urnC, _encodePrintableString("  ABC  123 ", BER))).toBe("ABC 123");
        expect(cmp(urnC, _encodePrintableString("  abc  123 ", BER))).toBe("abc 123");
        expect(distinguishedValueToString(urnC, _encodePrintableString("  ABC  123 ", BER)))
            .toBe("  ABC  123 ");
    });

    it("truncates UTCTime and GeneralizedTime to seconds", () => {
        const fractional = (text: string): BERElement => {
            const el = new BERElement(
                ASN1TagClass.universal,
                ASN1Construction.primitive,
                ASN1UniversalType.generalizedTime,
            );
            el.value = new TextEncoder().encode(text);
            return el;
        };
        expect(cmp(commonName, _encodeUTCTime(INSTANT, BER))).toBe("2020-01-02T03:04:05Z");
        expect(cmp(commonName, _encodeGeneralizedTime(INSTANT, BER))).toBe("2020-01-02T03:04:05Z");
        expect(cmp(commonName, fractional("20200102030405.123Z"))).toBe("2020-01-02T03:04:05Z");
        expect(cmp(commonName, fractional("20200102030405.987Z"))).toBe("2020-01-02T03:04:05Z");
        expect(distinguishedValueToString(commonName, fractional("20200102030405.123Z")))
            .toBe("2020-01-02T03:04:05.123Z");
    });

    it("prepares and case-folds each line of a postal address", () => {
        const value = _encodeSequence([
            _encodeUTF8String("123  Main St", BER),
            _encodePrintableString("SPRINGFIELD", BER),
            _encodePrintableString("+1 555-1234", BER),
        ], BER);
        expect(cmp(postalAddress, value)).toBe("123 main st$springfield$+1 555-1234");
    });

    it("removes spaces and hyphens from PrintableStrings of unrecognized types that look like telephone numbers", () => {
        expect(cmp(unrecognized, _encodePrintableString("+1 555-123-4567", BER))).toBe("+15551234567");
        expect(cmp(unrecognized, _encodePrintableString(" +44 20 7946 0958 ", BER))).toBe("+442079460958");
    });

    it("does not treat values of recognized types as telephone numbers", () => {
        expect(cmp(commonName, _encodePrintableString("+1 555-123-4567", BER))).toBe("+1 555-123-4567");
    });

    it("does not treat other strings as telephone numbers", () => {
        expect(cmp(unrecognized, _encodeUTF8String("+1 555-123-4567", BER))).toBe("+1 555-123-4567");
        expect(cmp(unrecognized, _encodePrintableString("1 555-123-4567", BER))).toBe("1 555-123-4567");
        expect(cmp(unrecognized, _encodePrintableString("+1 555-123-4567 x", BER))).toBe("+1 555-123-4567 x");
        expect(cmp(unrecognized, _encodePrintableString("+1 555-123-4567-", BER))).toBe("+1 555-123-4567-");
        const long = "+1 234 567 890 123 456 789 012 3";
        expect(long.length).toBe(32);
        expect(cmp(unrecognized, _encodePrintableString(long, BER))).toBe(long);
    });

    it.each([
        ["telephoneNumber", telephoneNumber],
        ["homePhone", homePhone],
        ["mobile", mobile],
        ["pager", pager],
    ])("removes spaces and hyphens from %s regardless of form", (_label, type_) => {
        expect(cmp(type_, _encodePrintableString("(555) 123-4567", BER))).toBe("(555)1234567");
        expect(cmp(type_, _encodeUTF8String("+1 555-123-4567 EXT 9", BER))).toBe("+15551234567ext9");
    });

    it("removes spaces from NumericStrings", () => {
        expect(cmp(commonName, _encodeNumericString(" 123 456 ", BER))).toBe("123456");
    });

    it("normalizes dnsName to lowercase A-labels without a root dot", () => {
        const expected = "xn--bcher-kva.example";
        expect(cmp(dnsName, _encodeUTF8String("Bücher.EXAMPLE.", BER))).toBe(expected);
        expect(cmp(dnsName, _encodeUTF8String("BÜCHER.example", BER))).toBe(expected);
        expect(cmp(dnsName, _encodeUTF8String("XN--BCHER-KVA.example", BER))).toBe(expected);
        expect(cmp(dnsName, _encodeUTF8String("Straße.de", BER))).toBe("xn--strae-oqa.de");
    });

    it("preserves an invalid dnsName instead of normalizing away its content", () => {
        expect(cmp(dnsName, _encodeUTF8String("Not A Domain", BER))).toBe("Not A Domain");
    });

    it.each([
        "trusted.example/evil",
        "trusted.example\\evil",
        "trusted.example?query",
        "trusted.example#fragment",
        "trusted.example:80",
        "attacker@trusted.example",
        "trusted%2eexample",
        "trusted.example\t",
        "trusted.example\u0000",
        "trusted.example／evil",
        "trusted.example＠evil",
    ])("does not match invalid dnsName %s to a URL-parsed hostname", (invalid) => {
        const good = new AttributeTypeAndValue(dnsName, _encodeUTF8String("trusted.example", BER));
        const bad = new AttributeTypeAndValue(dnsName, _encodeUTF8String(invalid, BER));
        expect(bad.valueToString(true)).toBe(invalid);
        expect(bad.compare(good)).toBe(false);
        expect(bad.toKey()).not.toBe(good.toKey());
    });

    it("does not reinterpret numeric DNS labels as IPv4 addresses", () => {
        const numeric = new AttributeTypeAndValue(dnsName, _encodeUTF8String("127.1", BER));
        const address = new AttributeTypeAndValue(dnsName, _encodeUTF8String("127.0.0.1", BER));
        expect(numeric.valueToString(true)).toBe("127.1");
        expect(numeric.compare(address)).toBe(false);
        expect(numeric.toKey()).not.toBe(address.toKey());
        expect(cmp(dnsName, _encodeUTF8String("0x7f000001", BER))).toBe("0x7f000001");
        expect(cmp(dnsName, _encodeUTF8String("001.2.3.004", BER))).toBe("001.2.3.004");
    });

    it("normalizes IDNA dot separators and preserves DNS service labels", () => {
        expect(cmp(dnsName, _encodeUTF8String("Bücher。EXAMPLE。", BER)))
            .toBe("xn--bcher-kva.example");
        expect(cmp(dnsName, _encodeUTF8String("_ldap._tcp.Example.com", BER)))
            .toBe("_ldap._tcp.example.com");
        expect(cmp(dnsName, _encodeUTF8String("نامه‌ای.ir", BER)))
            .toBe("xn--mgba3gch31f060k.ir");
        expect(cmp(dnsName, _encodeUTF8String("💩.ws", BER))).toBe("xn--ls8h.ws");
        const longest = `${"a".repeat(63)}.${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(61)}`;
        expect(longest.length).toBe(253);
        expect(cmp(dnsName, _encodeUTF8String(longest, BER))).toBe(longest);
    });

    it.each(["\u200B", "\u034F", "\uFE0F", "\u00AD"])(
        "permits IDNA and case-ignore mappings of %s",
        (ignored) => {
            const normal = new AttributeTypeAndValue(dnsName, _encodeUTF8String("trusted.example", BER));
            const mapped = new AttributeTypeAndValue(dnsName, _encodeUTF8String(`trusted.example${ignored}`, BER));
            expect(mapped.compare(normal)).toBe(true);
            expect(mapped.toKey()).toBe(normal.toKey());
        },
    );

    it.each([
        "A..EXAMPLE",
        "-LABEL.EXAMPLE",
        "LABEL-.EXAMPLE",
        `${"A".repeat(64)}.EXAMPLE`,
        `${"A".repeat(63)}.${"B".repeat(63)}.${"C".repeat(63)}.${"D".repeat(62)}.EXAMPLE`,
        "*.EXAMPLE",
    ])("does not enforce DNS schema restrictions during heuristic normalization: %s", (domain) => {
        expect(cmp(dnsName, _encodeUTF8String(domain, BER))).toBe(domain.toLowerCase());
    });

    it("uses the same preserved invalid domain for comparison and keys across string encodings", () => {
        const text = "trusted.example:80";
        const utf8 = new AttributeTypeAndValue(dnsName, _encodeUTF8String(text, BER));
        const ia5 = new AttributeTypeAndValue(dnsName, _encodeIA5String(text, BER));
        expect(utf8.compare(ia5)).toBe(true);
        expect(utf8.toKey()).toBe(ia5.toKey());
    });

    it("normalizes values of unrecognized types that look like DNS names", () => {
        expect(cmp(unrecognized, _encodeIA5String("WWW.Example.COM", BER))).toBe("www.example.com");
        expect(cmp(unrecognized, _encodeUTF8String("Bücher.example", BER))).toBe("xn--bcher-kva.example");
        expect(cmp(unrecognized, _encodeUTF8String("_ldap._tcp.Example.com", BER))).toBe("_ldap._tcp.example.com");
    });

    it("does not treat values of recognized types as DNS names", () => {
        expect(cmp(commonName, _encodeUTF8String("Bücher.example", BER))).toBe("bücher.example");
    });

    it("does not treat values without a plausible top-level domain as DNS names", () => {
        expect(cmp(unrecognized, _encodeUTF8String("Bücher.123", BER))).toBe("bücher.123");
        expect(cmp(unrecognized, _encodeUTF8String("Bücher", BER))).toBe("bücher");
    });

    it.each([
        ["intEmail", intEmail],
        ["emailAddress", emailAddress],
        ["an unrecognized type", unrecognized],
    ])("normalizes email addresses of %s", (_label, type_) => {
        expect(cmp(type_, _encodeUTF8String("Jonathan.WILBUR@Bücher.EXAMPLE", BER)))
            .toBe("jonathan.wilbur@xn--bcher-kva.example");
        expect(cmp(type_, _encodeIA5String("Jonathan.Wilbur@xn--bcher-kva.example", BER)))
            .toBe("jonathan.wilbur@xn--bcher-kva.example");
    });

    it.each([
        ["intEmail", intEmail],
        ["emailAddress", emailAddress],
    ] as const)("does not discard URL components in a %s domain", (_label, type_) => {
        const good = new AttributeTypeAndValue(type_, _encodeUTF8String("alice@trusted.example", BER));
        for (const domain of [
            "trusted.example/evil",
            "trusted.example?query",
            "trusted.example#fragment",
            "trusted.example:80",
            "trusted%2eexample",
            "trusted.example\t",
            "trusted.example／evil",
        ]) {
            const bad = new AttributeTypeAndValue(type_, _encodeUTF8String(`alice@${domain}`, BER));
            expect(bad.compare(good)).toBe(false);
            expect(bad.toKey()).not.toBe(good.toKey());
        }
    });

    it("case-folds mail and ignores a trailing dot on its domain", () => {
        const a = new AttributeTypeAndValue(mail, _encodeIA5String("Alice@EXAMPLE.COM", BER));
        const b = new AttributeTypeAndValue(mail, _encodeIA5String(" alice@example.com\t", BER));
        const trailingDot = new AttributeTypeAndValue(mail, _encodeIA5String("alice@example.com.", BER));
        expect(a.compare(b)).toBe(true);
        expect(a.toKey()).toBe(b.toKey());
        expect(a.compare(trailingDot)).toBe(true);
        expect(a.toKey()).toBe(trailingDot.toKey());
        for (const suffix of ["/evil", "?query", "#fragment", ":80"]) {
            const different = new AttributeTypeAndValue(mail, _encodeIA5String(`alice@example.com${suffix}`, BER));
            expect(a.compare(different)).toBe(false);
            expect(a.toKey()).not.toBe(different.toKey());
        }
    });

    it("does not remove dots outside a mail domain", () => {
        for (const [left, right] of [
            ["alice.", "alice"],
            ["alice@.", "alice@"],
            ["alice.@example.com", "alice@example.com"],
            ["alice@example.com..", "alice@example.com."],
            ["alice@example.com/evil.", "alice@example.com/evil"],
            ["alice@example.com?query.", "alice@example.com?query"],
            ["alice@trusted%2eexample.", "alice@trusted%2eexample"],
        ]) {
            const a = new AttributeTypeAndValue(mail, _encodeIA5String(left, BER));
            const b = new AttributeTypeAndValue(mail, _encodeIA5String(right, BER));
            expect(a.compare(b)).toBe(false);
            expect(a.toKey()).not.toBe(b.toKey());
        }
    });

    it.each(["dnsName", "mail"])("keeps parsed %s values with a URL path distinct", (type) => {
        const prefix = type === "mail" ? "alice@" : "";
        const good = AttributeTypeAndValue.fromStringX520(`${type}=${prefix}trusted.example`);
        const bad = AttributeTypeAndValue.fromStringX520(`${type}=${prefix}trusted.example/evil`);
        expect(bad.compare(good)).toBe(false);
        expect(bad.toKey()).not.toBe(good.toKey());
    });

    it("normalizes Jabber IDs, preserving the case of the resource", () => {
        expect(cmp(jid, _encodeUTF8String("Juliet@Example.COM/Balcony", BER))).toBe("juliet@example.com/Balcony");
        expect(cmp(jid, _encodeUTF8String("Juliet@Example.COM./Balcony.", BER))).toBe("juliet@example.com/Balcony.");
        expect(cmp(jid, _encodeUTF8String("Juliet@Bücher.example", BER))).toBe("juliet@xn--bcher-kva.example");
        expect(cmp(jid, _encodeUTF8String("Example.COM", BER))).toBe("example.com");
        expect(cmp(unrecognized, _encodeUTF8String("Juliet@Example.COM/Balcony", BER)))
            .toBe("juliet@example.com/Balcony");
    });

    it("preserves invalid Jabber domains without changing resource handling", () => {
        const good = new AttributeTypeAndValue(jid, _encodeUTF8String("alice@trusted.example/resource", BER));
        const bad = new AttributeTypeAndValue(jid, _encodeUTF8String("alice@trusted.example:80/resource", BER));
        expect(bad.compare(good)).toBe(false);
        expect(bad.toKey()).not.toBe(good.toKey());
    });
});

describe("attributeTypeAndValueToString() and variants", () => {
    const commonName = ObjectIdentifier.fromParts([2, 5, 4, 3]);
    const organizationIdentifier = ObjectIdentifier.fromParts([2, 5, 4, 97]);

    it("escapes the value in attributeTypeAndValueToString()", () => {
        const atav = new AttributeTypeAndValue(commonName, _encodeUTF8String("Smith, Jr", BER));
        expect(attributeTypeAndValueToString(atav)).toBe("cn=Smith\\, Jr");
    });

    it("does not escape the value in attributeTypeAndValueToUnescapedString()", () => {
        const atav = new AttributeTypeAndValue(commonName, _encodeUTF8String("Smith, Jr", BER));
        expect(attributeTypeAndValueToUnescapedString(atav)).toBe("cn=Smith, Jr");
    });

    it("uses strict LDAP descriptors and escapes values in attributeTypeAndValueToLdapString()", () => {
        const cn = new AttributeTypeAndValue(commonName, _encodeUTF8String("Smith, Jr", BER));
        expect(attributeTypeAndValueToLdapString(cn)).toBe("cn=Smith\\, Jr");

        const orgId = new AttributeTypeAndValue(organizationIdentifier, _encodeUTF8String("NTRUS-123", BER));
        expect(attributeTypeAndValueToString(orgId)).toBe("organizationIdentifier=NTRUS-123");
        expect(attributeTypeAndValueToLdapString(orgId)).toBe("2.5.4.97=#0c094e545255532d313233");
    });
});
