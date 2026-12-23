import {
    ASN1Construction,
    ASN1TagClass,
    BERElement,
    DERElement,
    ObjectIdentifier,
    type ASN1Element,
    type OBJECT_IDENTIFIER,
} from "@wildboar/asn1";
import { BER, _encodeInteger, _encodeObjectIdentifier } from "@wildboar/asn1/functional";
import {
    syntaxDecoders,
    syntaxEncoders,
    type InfoObjectClassName,
    type LDAPSyntaxDecoderOptions,
    type LDAPSyntaxEncoderOptions,
} from "../index.mjs";

const desc = {};
const oidsByNamespacedDescriptor = new Map([
    ["OBJECT-CLASS:person", "2.5.6.6"],
    ["ATTRIBUTE:cn", "2.5.4.3"],
    ["ATTRIBUTE:sn", "2.5.4.4"],
    ["ATTRIBUTE:title", "2.5.4.12"],
]);
const descriptorsByOID = new Map(
    [...oidsByNamespacedDescriptor].map(([key, oid]) => [oid, key.split(":")[1]]),
);
const decoderOptions: LDAPSyntaxDecoderOptions = {
    resolveOID: (name: string, namespace?: InfoObjectClassName) => {
        const oid = oidsByNamespacedDescriptor.get(`${namespace}:${name.toLowerCase()}`);
        return oid ? ObjectIdentifier.fromString(oid) : undefined;
    },
};
const encoderOptions: LDAPSyntaxEncoderOptions = {
    nameOID: (oid: OBJECT_IDENTIFIER) => descriptorsByOID.get(oid.toString()),
};

type Syntax = "guide" | "enhancedGuide";

/** Decode LDAP text, then re-parse it from BER as though it were received. */
function decode(syntax: Syntax, input: string | Uint8Array): BERElement {
    const element = new BERElement();
    element.fromBytes(syntaxDecoders[syntax](desc, input, decoderOptions).toBytes());
    return element;
}

function encode(syntax: Syntax, value: ASN1Element): string {
    return Buffer.from(syntaxEncoders[syntax](desc, value, encoderOptions)).toString("utf-8");
}

function hex(element: ASN1Element): string {
    return Buffer.from(element.toBytes()).toString("hex");
}

function fromHex(encoded: string): BERElement {
    const element = new BERElement();
    element.fromBytes(Buffer.from(encoded, "hex"));
    return element;
}

function wrap(tag: number, inner: ASN1Element): BERElement {
    return new BERElement(ASN1TagClass.context, ASN1Construction.constructed, tag, inner);
}

const oidElement = (oid: string) => _encodeObjectIdentifier(ObjectIdentifier.fromString(oid), BER) as BERElement;
const integerElement = (value: number | bigint) => _encodeInteger(value, BER) as BERElement;

const PERSON = wrap(0, oidElement("2.5.6.6"));
const SN_EQ = wrap(0, wrap(0, oidElement("2.5.4.4")));
const and = (...operands: BERElement[]) => wrap(1, BERElement.fromSetOf(operands));
const or = (...operands: BERElement[]) => wrap(2, BERElement.fromSetOf(operands));

describe("RFC 4517 Enhanced Guide syntax", () => {
    it("decodes the example from the RFC", () => {
        const input = "person#(sn$EQ)#oneLevel";
        // subset is absent because oneLevel is the DEFAULT.
        const expected = "3012a00506035506" + "06a109a007a0050603550404";
        expect(hex(decode("enhancedGuide", input))).toBe(expected);
        expect(hex(decode("enhancedGuide", Buffer.from(input)))).toBe(expected);
        expect(encode("enhancedGuide", fromHex(expected))).toBe("person#sn$EQ#oneLevel");
    });

    it.each([
        { subset: "baseobject", trailer: "a203020100" },
        { subset: "oneLevel", trailer: "" },
        { subset: "wholeSubtree", trailer: "a203020102" },
    ])("round-trips the subset $subset", ({ subset, trailer }) => {
        const text = `person#sn$EQ#${subset}`;
        const decoded = decode("enhancedGuide", text);
        expect(hex(decoded).slice(4)).toBe(`a0050603550606a109a007a0050603550404${trailer}`);
        expect(encode("enhancedGuide", decoded)).toBe(text);
    });

    it("accepts an explicitly encoded default subset", () => {
        const value = BERElement.fromSequence([PERSON, wrap(1, SN_EQ), wrap(2, integerElement(1))]);
        expect(encode("enhancedGuide", value)).toBe("person#sn$EQ#oneLevel");
    });

    it("permits spaces only where the grammar does", () => {
        const expected = hex(decode("enhancedGuide", "person#sn$EQ#wholeSubtree"));
        expect(hex(decode("enhancedGuide", "  person  #  sn$EQ  #  wholeSubtree"))).toBe(expected);
    });

    it.each([
        "",
        "person",
        "person#sn$EQ",
        "#sn$EQ#oneLevel",
        "person##oneLevel",
        "person#sn$EQ#",
        "person#sn$EQ#1",
        "person#sn$EQ#oneLevel ",
        "person#sn$EQ#oneLevel#",
        "person#sn$EQ#oneLevel\n",
        "person#sn$EQ#wholeſubtree",
        "\tperson#sn$EQ#oneLevel",
        "per son#sn$EQ#oneLevel",
        "sn#sn$EQ#oneLevel", // An attribute type, not an object class.
        "person#person$EQ#oneLevel", // An object class, not an attribute type.
    ])("rejects %j", (input) => {
        expect(() => decode("enhancedGuide", input)).toThrow();
        expect(() => decode("enhancedGuide", Buffer.from(input))).toThrow();
    });

    it("rejects malformed ASN.1 values", () => {
        const criteria = wrap(1, SN_EQ);
        const invalid = [
            BERElement.fromSequence([]),
            BERElement.fromSequence([PERSON]),
            BERElement.fromSequence([criteria, PERSON]),
            BERElement.fromSequence([PERSON, criteria, criteria]),
            BERElement.fromSequence([PERSON, criteria, wrap(3, integerElement(1))]),
            BERElement.fromSequence([PERSON, criteria, wrap(2, oidElement("2.5.4.4"))]),
            BERElement.fromSequence([PERSON, criteria, wrap(2, integerElement(1)), wrap(3, integerElement(1))]),
            BERElement.fromSequence([wrap(0, integerElement(1)), criteria]),
            BERElement.fromSet([PERSON, criteria]),
        ];
        for (const value of invalid) {
            expect(() => encode("enhancedGuide", value)).toThrow();
        }
        for (const subset of [-1, 3, (2n ** 64n)]) {
            const value = BERElement.fromSequence([PERSON, criteria, wrap(2, integerElement(subset))]);
            expect(() => encode("enhancedGuide", value)).toThrow(/subset/);
        }
    });
});

describe("RFC 4517 Guide syntax", () => {
    it("round-trips a guide with and without an object class", () => {
        const withObjectClass = decode("guide", " person #sn$EQ");
        expect(hex(withObjectClass)).toBe("3112a0050603550606a109a007a0050603550404");
        expect(encode("guide", withObjectClass)).toBe("person#sn$EQ");
        const withoutObjectClass = decode("guide", "sn$EQ");
        expect(hex(withoutObjectClass)).toBe("310ba109a007a0050603550404");
        expect(encode("guide", withoutObjectClass)).toBe("sn$EQ");
    });

    it("encodes SET components in either order", () => {
        expect(encode("guide", BERElement.fromSet([wrap(1, SN_EQ), PERSON]))).toBe("person#sn$EQ");
    });

    it.each([
        "",
        "#sn$EQ",
        "person#",
        "person# sn$EQ",
        "sn$EQ ",
        "person#sn$EQ#oneLevel",
    ])("rejects %j", (input) => {
        expect(() => decode("guide", input)).toThrow();
        expect(() => decode("guide", Buffer.from(input))).toThrow();
    });

    it("rejects malformed ASN.1 values", () => {
        const invalid = [
            BERElement.fromSet([]),
            BERElement.fromSet([PERSON]),
            BERElement.fromSet([wrap(1, SN_EQ), wrap(2, integerElement(1))]),
            BERElement.fromSet([PERSON, wrap(2, integerElement(1))]),
            BERElement.fromSet([PERSON, wrap(1, SN_EQ), wrap(2, integerElement(1))]),
            BERElement.fromSequence([wrap(1, SN_EQ)]),
        ];
        for (const value of invalid) {
            expect(() => encode("guide", value)).toThrow();
        }
    });

    it("rejects duplicate components", () => {
        expect(() => encode("guide", BERElement.fromSet([wrap(1, SN_EQ), wrap(1, SN_EQ)])))
            .toThrow(/duplicate criteria/);
        expect(() => encode("guide", BERElement.fromSet([PERSON, PERSON, wrap(1, SN_EQ)])))
            .toThrow(/duplicate objectClass/);
        expect(() => encode("guide", BERElement.fromSet([wrap(1, SN_EQ), PERSON, PERSON])))
            .toThrow(/duplicate objectClass/);
    });
});

describe("RFC 4517 guide criteria", () => {
    it.each([
        { matchType: "EQ", tag: 0 },
        { matchType: "SUBSTR", tag: 1 },
        { matchType: "GE", tag: 2 },
        { matchType: "LE", tag: 3 },
        { matchType: "APPROX", tag: 4 },
    ])("maps $matchType to CriteriaItem alternative $tag", ({ matchType, tag }) => {
        const decoded = decode("guide", `sn$${matchType}`);
        const item = decoded.set[0].inner.inner;
        expect(item.tagNumber).toBe(tag);
        expect(item.inner.objectIdentifier.toString()).toBe("2.5.4.4");
        expect(encode("guide", decoded)).toBe(`sn$${matchType}`);
    });

    it("maps ?true and ?false to empty sets", () => {
        expect(hex(decode("guide", "?true"))).toBe("3106a104a1023100");
        expect(hex(decode("guide", "?false"))).toBe("3106a104a2023100");
        expect(encode("guide", fromHex("3106a104a1023100"))).toBe("?true");
        expect(encode("guide", fromHex("3106a104a2023100"))).toBe("?false");
    });

    it("gives & precedence over |", () => {
        const expected = hex(decode("guide", "sn$EQ|(cn$EQ&title$EQ)|sn$GE"));
        expect(hex(decode("guide", "sn$EQ|cn$EQ&title$EQ|sn$GE"))).toBe(expected);
        const criteria = fromHex(expected).set[0].inner;
        expect(criteria.tagNumber).toBe(2);
        expect(criteria.inner.setOf.map((c) => c.tagNumber)).toEqual([0, 1, 0]);
    });

    it.each([
        "sn$EQ&cn$EQ&title$EQ",
        "sn$EQ|cn$EQ|title$EQ",
        "(sn$EQ|cn$EQ)&title$EQ",
        "sn$EQ|(cn$SUBSTR&!title$EQ)",
        "(sn$EQ&cn$EQ)&title$EQ",
        "sn$EQ|(cn$EQ|title$EQ)",
        "!sn$EQ",
        "!!sn$EQ",
        "!(sn$EQ|cn$EQ)",
        "!?true&?false",
        "2.5.4.99$EQ&2.25.9007199254740993$LE",
    ])("round-trips %s", (criteria) => {
        const decoded = decode("guide", criteria);
        const text = encode("guide", decoded);
        expect(text).toBe(criteria);
        expect(hex(decode("guide", text))).toBe(hex(decoded));
        const der = new DERElement();
        der.fromBytes(decoded.toBytes());
        expect(encode("guide", der)).toBe(criteria);
        expect(encode("enhancedGuide", decode("enhancedGuide", `person#${criteria}#oneLevel`)))
            .toBe(`person#${criteria}#oneLevel`);
    });

    it("ignores redundant parentheses", () => {
        expect(encode("guide", decode("guide", "((sn$EQ)&((cn$EQ)))"))).toBe("sn$EQ&cn$EQ");
    });

    it("matches keywords case-insensitively", () => {
        const input = "PERSON#SN$eq&cn$Approx&?TRUE&?False#ONELEVEL";
        expect(encode("enhancedGuide", decode("enhancedGuide", input)))
            .toBe("person#sn$EQ&cn$APPROX&?true&?false#oneLevel");
    });

    it("encodes a single-operand and / or as its operand", () => {
        const guide = (criteria: BERElement) => BERElement.fromSet([wrap(1, criteria)]);
        expect(encode("guide", guide(and(SN_EQ)))).toBe("sn$EQ");
        expect(encode("guide", guide(wrap(3, or(and(SN_EQ, SN_EQ)))))).toBe("!(sn$EQ&sn$EQ)");
        expect(encode("guide", guide(and(or(or(SN_EQ, SN_EQ)))))).toBe("sn$EQ|sn$EQ");
    });

    it.each([
        "sn",
        "sn$",
        "$EQ",
        "sn$EQUALS",
        "sn$ſUBSTR",
        "sn $EQ",
        "sn$EQ & cn$EQ",
        "sn$EQ&",
        "&sn$EQ",
        "sn$EQ||cn$EQ",
        "sn$EQcn$EQ",
        "()",
        "(sn$EQ",
        "sn$EQ)",
        "!",
        "sn!$EQ",
        "?",
        "?maybe",
        "?true?false",
        "sn;lang-en$EQ",
        "2.5.4.04$EQ",
        "2$EQ",
        "sñ$EQ",
        "unknown$EQ",
    ])("rejects %j", (criteria) => {
        expect(() => decode("guide", criteria)).toThrow();
        expect(() => decode("guide", Buffer.from(criteria))).toThrow();
    });

    it("rejects malformed ASN.1 criteria", () => {
        const invalid = [
            wrap(4, oidElement("2.5.4.4")),
            wrap(0, wrap(5, oidElement("2.5.4.4"))),
            wrap(0, wrap(0, integerElement(1))),
            wrap(0, oidElement("2.5.4.4")),
            wrap(1, BERElement.fromSequence([SN_EQ, SN_EQ])),
            and(SN_EQ, oidElement("2.5.4.4")),
            oidElement("2.5.4.4"),
        ];
        for (const criteria of invalid) {
            expect(() => encode("guide", BERElement.fromSet([wrap(1, criteria)]))).toThrow();
        }
    });

    it("requires a resolver for descriptors but not for numeric OIDs", () => {
        expect(() => syntaxDecoders.guide(desc, "sn$EQ")).toThrow();
        const decoded = syntaxDecoders.guide(desc, "2.5.6.6#2.5.4.4$EQ");
        expect(Buffer.from(syntaxEncoders.guide(desc, decoded)).toString()).toBe("2.5.6.6#2.5.4.4$EQ");
    });

    it("rejects names from the caller that would corrupt the syntax", () => {
        const decoded = decode("guide", "sn$EQ");
        expect(() => syntaxEncoders.guide(desc, decoded, { nameOID: () => "sn$EQ|cn" })).toThrow();
    });

    it("limits recursion", () => {
        const deepest = `${"!".repeat(20)}sn$EQ`;
        expect(encode("guide", decode("guide", deepest))).toBe(deepest);
        const tooDeep = [
            `!${deepest}`,
            `${"(".repeat(21)}sn$EQ${")".repeat(21)}`,
            // Each pair of parentheses nests an "and" within an "or".
            `${"sn$EQ|cn$EQ&(".repeat(11)}sn$EQ${")".repeat(11)}`,
            "(".repeat(1_000_000),
            "!".repeat(1_000_000),
        ];
        for (const criteria of tooDeep) {
            expect(() => decode("guide", criteria)).toThrow(/too deep/);
        }
        let criteria = SN_EQ;
        for (let i = 0; i < 21; i++) {
            criteria = wrap(3, criteria);
        }
        expect(() => encode("guide", BERElement.fromSet([wrap(1, criteria)]))).toThrow(/too deep/);
    });
});
