import { ASN1Construction, ASN1ConstructionError, ASN1OverflowError, ASN1TagClass, ASN1UniversalType } from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import { BindRequest, _decode_BindRequest, _encode_BindRequest } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/BindRequest.ta.mjs";
import { SearchRequest, _decode_SearchRequest, _encode_SearchRequest } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/SearchRequest.ta.mjs";
import { SubstringFilter, _decode_SubstringFilter, _encode_SubstringFilter } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/SubstringFilter.ta.mjs";
import { _decode_Filter, _encode_Filter } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/Filter.ta.mjs";
import { maxInt } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/maxInt.va.mjs";
import { _decode_MessageID } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/MessageID.ta.mjs";

const bytes = (s: string): Buffer => Buffer.from(s);

function bind() {
    return _encode_BindRequest(new BindRequest(3, bytes("cn=alice"), { simple: bytes("pw") }), $.BER);
}

function search(size: number | bigint, time: number | bigint) {
    return _encode_SearchRequest(new SearchRequest(
        bytes(""), 0, 0, size, time, false, { present: bytes("cn") }, [],
    ), $.BER);
}

describe("LDAP protocol component validation", () => {
    it("accepts the MessageID boundaries and rejects out-of-range integers", () => {
        for (const value of [0, maxInt]) {
            expect(_decode_MessageID($._encodeInteger(value, $.BER))).toBe(value);
        }
        for (const value of [-1, BigInt(maxInt) + 1n, 2n ** 100n]) {
            expect(() => _decode_MessageID($._encodeInteger(value, $.BER))).toThrow(ASN1OverflowError);
        }
    });

    it("accepts a valid bind and rejects incorrect positional tags", () => {
        expect(_decode_BindRequest(bind()).version).toBe(3);
        for (const index of [0, 1]) {
            const el = bind();
            el.sequence[index].tagClass = ASN1TagClass.application;
            expect(() => _decode_BindRequest(el)).toThrow(ASN1ConstructionError);
        }
        const retaggedName = bind();
        retaggedName.sequence[1].tagNumber = ASN1UniversalType.integer;
        expect(() => _decode_BindRequest(retaggedName)).toThrow(ASN1ConstructionError);
    });

    it.each([0, 128, -1, 2n ** 80n])("rejects bind version %s outside 1..127", (version) => {
        const el = _encode_BindRequest(new BindRequest(version, bytes(""), { simple: bytes("") }), $.BER);
        expect(() => _decode_BindRequest(el)).toThrow(ASN1OverflowError);
    });

    it("checks bind component construction", () => {
        const el = bind();
        el.sequence[1].construction = ASN1Construction.constructed;
        expect(() => _decode_BindRequest(el)).toThrow(ASN1ConstructionError);
        const wrongSimple = bind();
        wrongSimple.sequence[2].construction = ASN1Construction.constructed;
        expect(() => _decode_BindRequest(wrongSimple)).toThrow(ASN1ConstructionError);
        const unknownAuthentication = bind();
        unknownAuthentication.sequence[2].tagClass = ASN1TagClass.application;
        expect(_decode_BindRequest(unknownAuthentication).authentication).toBeDefined();
    });

    it.each([0, 1, maxInt])("accepts SearchRequest limits of %s", (value) => {
        const decoded = _decode_SearchRequest(search(value, value));
        expect(decoded.sizeLimit).toBe(value);
        expect(decoded.timeLimit).toBe(value);
    });

    it.each([-1, BigInt(maxInt) + 1n, 2n ** 100n])("rejects out-of-range SearchRequest limit %s", (value) => {
        expect(() => _decode_SearchRequest(search(value, 0))).toThrow(ASN1OverflowError);
        expect(() => _decode_SearchRequest(search(0, value))).toThrow(ASN1OverflowError);
    });

    it("checks SearchRequest positional tags and LDAP BOOLEAN encoding", () => {
        for (const index of [0, 1, 2, 3, 4, 5, 7]) {
            const el = search(0, 0);
            el.sequence[index].tagClass = ASN1TagClass.context;
            expect(() => _decode_SearchRequest(el)).toThrow(ASN1ConstructionError);
        }
        const el = search(0, 0);
        el.sequence[5].value = Uint8Array.of(1);
        expect(() => _decode_SearchRequest(el)).toThrow(ASN1ConstructionError);
        const invalidDeref = search(0, 0);
        invalidDeref.sequence[2].value = Uint8Array.of(4);
        expect(() => _decode_SearchRequest(invalidDeref)).toThrow(ASN1ConstructionError);
    });

    it.each([
        [ASN1TagClass.universal, ASN1UniversalType.sequence],
        [ASN1TagClass.context, 7],
        [ASN1TagClass.private, 12],
    ])("ignores outer tag class %s and number %s for sequence decoders", (tagClass, tagNumber) => {
        const bindElement = bind();
        bindElement.tagClass = tagClass;
        bindElement.tagNumber = tagNumber;
        expect(_decode_BindRequest(bindElement).version).toBe(3);

        const searchElement = search(4, 5);
        searchElement.tagClass = tagClass;
        searchElement.tagNumber = tagNumber;
        expect(_decode_SearchRequest(searchElement).sizeLimit).toBe(4);
        expect(_decode_SearchRequest(searchElement).timeLimit).toBe(5);

        const substringElement = _encode_SubstringFilter(
            new SubstringFilter(bytes("cn"), [{ any_: bytes("x") }]),
        );
        substringElement.tagClass = tagClass;
        substringElement.tagNumber = tagNumber;
        expect(_decode_SubstringFilter(substringElement).substrings).toEqual([{ any_: Uint8Array.from(bytes("x")) }]);
    });

    it("does not independently require constructed outer elements", () => {
        const bindElement = bind();
        const bindComponents = bindElement.sequence;
        bindElement.construction = ASN1Construction.primitive;
        Object.defineProperty(bindElement, "sequence", { get: () => bindComponents });
        expect(_decode_BindRequest(bindElement).version).toBe(3);

        const searchElement = search(4, 5);
        const searchComponents = searchElement.sequence;
        searchElement.construction = ASN1Construction.primitive;
        Object.defineProperty(searchElement, "sequence", { get: () => searchComponents });
        expect(_decode_SearchRequest(searchElement).sizeLimit).toBe(4);
    });

    it("rejects empty or incorrectly ordered substring components", () => {
        const cases = [
            [],
            [{ any_: bytes("x") }, { initial: bytes("a") }],
            [{ initial: bytes("a") }, { initial: bytes("b") }],
            [{ final: bytes("a") }, { any_: bytes("b") }],
            [{ final: bytes("a") }, { final: bytes("b") }],
        ];
        for (const components of cases) {
            const el = _encode_SubstringFilter(new SubstringFilter(bytes("cn"), components));
            expect(() => _decode_SubstringFilter(el)).toThrow(ASN1ConstructionError);
        }
    });

    it("accepts valid substring sequences and checks their tags", () => {
        const filter = new SubstringFilter(bytes("cn"), [
            { initial: bytes("a") }, { any_: bytes("") }, { final: bytes("z") },
        ]);
        const el = _encode_SubstringFilter(filter);
        expect(_decode_SubstringFilter(el).substrings).toHaveLength(3);
        el.sequence[1].sequence[1].tagClass = ASN1TagClass.universal;
        expect(() => _decode_SubstringFilter(el)).toThrow(ASN1ConstructionError);
    });

    it.each(["and", "or"] as const)("rejects an empty %s filter on decode", (kind) => {
        const el = _encode_Filter(kind === "and" ? { and: [] } : { or: [] }, $.BER);
        expect(() => _decode_Filter(el)).toThrow(ASN1ConstructionError);
    });
});
