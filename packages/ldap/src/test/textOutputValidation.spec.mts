import { AttributeValueAssertion } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/AttributeValueAssertion.ta.mjs";
import { MatchingRuleAssertion } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/MatchingRuleAssertion.ta.mjs";
import { ModifyRequest_changes_change } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/ModifyRequest-changes-change.ta.mjs";
import { PartialAttribute } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/PartialAttribute.ta.mjs";
import { SubstringFilter } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/SubstringFilter.ta.mjs";
import stringifyFilter from "../lib/filterToString.mjs";
import { formatLdifAttribute } from "../lib/textual.mjs";

const bytes = (s: string): Buffer => Buffer.from(s);

describe("LDAP text identifier validation", () => {
    it.each(["cn\ninjected", "cn)(admin=*", "cn;bad\nx", "", "cn;", "1.02.3"])(
        "rejects invalid attribute descriptions in filters and LDIF: %j",
        (invalid) => {
            const type = bytes(invalid);
            const ava = new AttributeValueAssertion(type, bytes("x"));
            expect(() => ava.toString()).toThrow();
            expect(() => stringifyFilter({ equalityMatch: ava })).toThrow();
            expect(() => stringifyFilter({ present: type })).toThrow();
            expect(() => stringifyFilter({ greaterOrEqual: ava })).toThrow();
            expect(() => stringifyFilter({ lessOrEqual: ava })).toThrow();
            expect(() => stringifyFilter({ approxMatch: ava })).toThrow();
            expect(() => new SubstringFilter(type, [{ any_: bytes("x") }]).toString()).toThrow();
            expect(() => new MatchingRuleAssertion(undefined, type, bytes("x")).toString()).toThrow();
            expect(() => formatLdifAttribute(invalid, bytes("x"))).toThrow();
            expect(() => new PartialAttribute(type, [bytes("x")]).toString()).toThrow();
            expect(() => new ModifyRequest_changes_change(1, new PartialAttribute(type, [])).toString()).toThrow();
        },
    );

    it.each(["bad\nrule", "x):=y", "", "1.02.3"])("rejects an invalid matching rule: %j", (rule) => {
        expect(() => new MatchingRuleAssertion(bytes(rule), undefined, bytes("x")).toString()).toThrow();
    });

    it("rejects malformed UTF-8 and extensible filters without an identifier", () => {
        expect(() => stringifyFilter({ present: Uint8Array.of(0xff) })).toThrow();
        expect(() => new MatchingRuleAssertion(undefined, undefined, bytes("x")).toString()).toThrow();
    });

    it("preserves valid descriptors, options, numeric OIDs, and escaped values", () => {
        expect(stringifyFilter({ equalityMatch: new AttributeValueAssertion(bytes("cn;lang-en"), bytes("a*b")) }))
            .toBe("(cn;lang-en=a\\2ab)");
        expect(new MatchingRuleAssertion(bytes("2.5.13.2"), bytes("2.5.4.3;binary"), bytes("x")).toString())
            .toBe("(2.5.4.3;binary:2.5.13.2:=x)");
        expect(formatLdifAttribute("cn;lang-en", bytes("Alice"))).toBe("cn;lang-en: Alice");
    });
});
