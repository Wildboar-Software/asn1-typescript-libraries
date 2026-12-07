import { ASN1UniversalType, ObjectIdentifier, type ASN1Element } from "@wildboar/asn1";
import { BER, _encodeInteger, _encodeSequence, _encodeUTF8String } from "@wildboar/asn1/functional";
import {
    AttributeTypeAndValue,
    escapeDistinguishedValue,
    nameToKey,
    relativeDistinguishedNameToKey,
    type StringifyAttributeTypeAndValue,
} from "@wildboar/dn";
import { describe, expect, it } from "vitest";
import { compareGeneralName } from "./compareGeneralName.mjs";
import type { GeneralName } from "./GeneralName.ta.mjs";
import { GeneralNameTrie } from "./GeneralNameTrie.mjs";
import { generalNameToKey } from "./generalNameToKey.mjs";

const type = ObjectIdentifier.fromString("1.2.3");
const otherType = ObjectIdentifier.fromString("1.2.4");

function name(value: ASN1Element, attributeType = type): GeneralName {
    return { directoryName: { rdnSequence: [[new AttributeTypeAndValue(attributeType, value)]] } };
}

const stringifyAtav: StringifyAttributeTypeAndValue = (atav, escape) => {
    if (!atav.type_.isEqualTo(type)) return undefined;
    let value: string;
    if (atav.value.tagNumber === ASN1UniversalType.utf8String) {
        value = `text:${atav.value.utf8String.toLowerCase()}`;
    } else if (atav.value.tagNumber === ASN1UniversalType.integer) {
        value = `integer:${atav.value.integer.toString()}`;
    } else {
        return undefined;
    }
    return `${atav.type_.toString()}=${escape ? escapeDistinguishedValue(value) : value}`;
};

describe("directory-name key formatter", () => {
    it("forwards the formatter to DN and distinguishes different value types", () => {
        const a = name(_encodeUTF8String("Alice", BER));
        const b = name(_encodeUTF8String("alice", BER));
        const integer = name(_encodeInteger(1, BER));
        const text = name(_encodeUTF8String("1", BER));

        expect(generalNameToKey(a, stringifyAtav)).toBe(generalNameToKey(b, stringifyAtav));
        expect(generalNameToKey(integer, stringifyAtav)).not.toBe(generalNameToKey(text, stringifyAtav));
        if (!("directoryName" in a)) throw new Error("expected directoryName");
        expect(generalNameToKey(a, stringifyAtav))
            .toBe(`directoryName:${nameToKey(a.directoryName, stringifyAtav)}`);
    });

    it("falls back to the DN heuristic when the formatter returns undefined", () => {
        const unknown = name(_encodeUTF8String("Alice", BER), otherType);
        expect(generalNameToKey(unknown, stringifyAtav)).toBe(generalNameToKey(unknown));

        const mixed: GeneralName = {
            directoryName: {
                rdnSequence: [[
                    new AttributeTypeAndValue(type, _encodeUTF8String("Alice", BER)),
                    new AttributeTypeAndValue(otherType, _encodeUTF8String("Bob", BER)),
                ]],
            },
        };
        if (!("directoryName" in mixed)) throw new Error("expected directoryName");
        expect(generalNameToKey(mixed, stringifyAtav))
            .toBe(`directoryName:${nameToKey(mixed.directoryName, stringifyAtav)}`);
        expect(generalNameToKey(mixed, stringifyAtav)).toContain("1.2.4=bob");
    });

    it("can give equal keys to sequence values that the default heuristic separates", () => {
        const value = (text: string): ASN1Element => _encodeSequence([
            _encodeInteger(1, BER),
            _encodeUTF8String(text, BER),
        ], BER);
        const a = name(value("Alice"));
        const b = name(value("alice"));
        const sequenceFormatter: StringifyAttributeTypeAndValue = (atav, escape) => {
            if (!atav.type_.isEqualTo(type) || atav.value.tagNumber !== ASN1UniversalType.sequence) {
                return undefined;
            }
            const [integer, text] = atav.value.sequence;
            if (integer?.tagNumber !== ASN1UniversalType.integer
                || text?.tagNumber !== ASN1UniversalType.utf8String) return undefined;
            const normalized = JSON.stringify([integer.integer.toString(), text.utf8String.toLowerCase()]);
            return `${atav.type_.toString()}=${escape ? escapeDistinguishedValue(normalized) : normalized}`;
        };
        expect(compareGeneralName(a, b)).toBe(true);
        expect(generalNameToKey(a)).not.toBe(generalNameToKey(b));
        expect(generalNameToKey(a, sequenceFormatter)).toBe(generalNameToKey(b, sequenceFormatter));
    });

    it("preserves default behavior, including use as an array callback in JavaScript", () => {
        const names: GeneralName[] = [
            { dNSName: "EXAMPLE.COM" },
            name(_encodeUTF8String("Alice", BER)),
        ];
        const mapStyle = generalNameToKey as unknown as (value: GeneralName, index: number) => string;
        expect(names.map(mapStyle)).toEqual(names.map((n) => generalNameToKey(n)));
        const unexpected: StringifyAttributeTypeAndValue = () => {
            throw new Error("formatter should not be called");
        };
        expect(generalNameToKey(names[0]!, unexpected)).toBe("dNSName:example.com");
    });

    it("uses the same formatter for trie insertion, lookup, and descent", () => {
        const trie = new GeneralNameTrie<string>(stringifyAtav);
        const a = name(_encodeUTF8String("Alice", BER));
        const b = name(_encodeUTF8String("alice", BER));
        const unknown = name(_encodeUTF8String("Alice", BER), otherType);
        expect(trie.setValue(a, "found")).toBe(true);
        expect(trie.getValue(b)).toBe("found");
        expect(Array.from(trie.descendValues(b))).toEqual(["found"]);
        expect(trie.setValue(unknown, "fallback")).toBe(true);
        expect(trie.getValue(unknown)).toBe("fallback");
        expect(trie.setValue({ dNSName: "example.com" }, "dns")).toBe(true);
    });

    it("uses fallback for unknown attributes in later RDNs", () => {
        const trie = new GeneralNameTrie<string>(stringifyAtav);
        const root: GeneralName = { directoryName: { rdnSequence: [] } };
        const parent = name(_encodeUTF8String("Alice", BER));
        const child: GeneralName = {
            directoryName: {
                rdnSequence: [
                    [new AttributeTypeAndValue(type, _encodeUTF8String("Alice", BER))],
                    [new AttributeTypeAndValue(otherType, _encodeUTF8String("Child", BER))],
                ],
            },
        };
        expect(trie.setValue(root, "root")).toBe(true);
        expect(trie.setValue(parent, "parent")).toBe(true);
        expect(trie.setValue(child, "child")).toBe(true);
        expect(Array.from(trie.descendValues(child))).toEqual(["root", "parent", "child"]);
    });

    it("propagates formatter errors", () => {
        const broken: StringifyAttributeTypeAndValue = () => {
            throw new Error("broken formatter");
        };
        const value = name(_encodeUTF8String("value", BER));
        expect(() => generalNameToKey(value, broken)).toThrow("broken formatter");
        expect(() => new GeneralNameTrie<string>(broken).setValue(value, "value"))
            .toThrow("broken formatter");
    });

    it("keeps embedded separators, literal escapes, and RDN boundaries distinct", () => {
        const format: StringifyAttributeTypeAndValue = (atav) =>
            `${atav.type_.toString()}=${atav.value.utf8String.replaceAll("\\", "\\\\")}`;
        const rdn = (value: string) => [new AttributeTypeAndValue(type, _encodeUTF8String(value, BER))];
        const parent: GeneralName = { directoryName: { rdnSequence: [rdn("a")] } };
        const child: GeneralName = { directoryName: { rdnSequence: [rdn("a"), rdn("b")] } };
        const embedded: GeneralName = {
            directoryName: { rdnSequence: [rdn("a\x1F1.2.3=b")] },
        };
        const literal: GeneralName = {
            directoryName: { rdnSequence: [rdn("a\\1F1.2.3=b")] },
        };
        const trie = new GeneralNameTrie<string>(format);
        expect(trie.setValue(parent, "parent")).toBe(true);
        expect(trie.setValue(child, "child")).toBe(true);
        expect(trie.setValue(embedded, "embedded")).toBe(true);
        expect(trie.setValue(literal, "literal")).toBe(true);
        expect(trie.getValue(parent)).toBe("parent");
        expect(trie.getValue(child)).toBe("child");
        expect(trie.getValue(embedded)).toBe("embedded");
        expect(trie.getValue(literal)).toBe("literal");
        expect(Array.from(trie.descendValues(child))).toEqual(["parent", "child"]);
        expect(Array.from(trie.descendValues(embedded))).toEqual(["embedded"]);
        expect(Array.from(trie.descendValues(literal))).toEqual(["literal"]);
    });

    it("distinguishes separator and backslash runs at all positions", () => {
        const format: StringifyAttributeTypeAndValue = (atav) =>
            `${atav.type_.toString()}=${atav.value.utf8String.replaceAll("\\", "\\\\")}`;
        const values = [
            "\x1F", "\x1F\x1F", "\\", "\\1F", "\\\\1F", "\\u001f",
            "\x1Fa", "a\x1F", "a\x1F\x1F", "\\\x1F", "\x1F\\", '"a"',
        ];
        const trie = new GeneralNameTrie<number>(format);
        const names = values.map((value) => name(_encodeUTF8String(value, BER)));
        names.forEach((value, i) => expect(trie.setValue(value, i)).toBe(true));
        names.forEach((value, i) => {
            expect(trie.getValue(value)).toBe(i);
            expect(Array.from(trie.descendValues(value))).toEqual([i]);
        });
    });

    it("sorts multi-valued RDN keys while preserving attribute types", () => {
        const one = new AttributeTypeAndValue(type, _encodeUTF8String("A,B+C", BER));
        const two = new AttributeTypeAndValue(otherType, _encodeUTF8String("same", BER));
        const left: GeneralName = { directoryName: { rdnSequence: [[one, two]] } };
        const right: GeneralName = { directoryName: { rdnSequence: [[two, one]] } };
        expect(generalNameToKey(left, stringifyAtav)).toBe(generalNameToKey(right, stringifyAtav));
        expect(generalNameToKey(name(_encodeUTF8String("same", BER), type), stringifyAtav))
            .not.toBe(generalNameToKey(name(_encodeUTF8String("same", BER), otherType), stringifyAtav));
        expect(relativeDistinguishedNameToKey([one, two], stringifyAtav))
            .toBe(relativeDistinguishedNameToKey([two, one], stringifyAtav));
    });
});
