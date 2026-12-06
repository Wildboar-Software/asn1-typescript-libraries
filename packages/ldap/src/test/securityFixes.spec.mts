import type { Filter } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/Filter.ta.mjs";
import { BERElement, ObjectIdentifier, ASN1ConstructionError, ASN1TagClass } from "@wildboar/asn1";
import { _decode_Filter, _encode_Filter } from "../lib/modules/Lightweight-Directory-Access-Protocol-V3/Filter.ta.mjs";
import destringifyFilter from "../lib/filterFromString.mjs";
import stringifyFilter from "../lib/filterToString.mjs";
import encodeLDAPOID from "../lib/encodeLDAPOID.mjs";
import { integer as decodeIntegerWithContext } from "../lib/syntaxDecoders.mjs";

const decodeInteger = (value: Uint8Array | string) => decodeIntegerWithContext({}, value);

const cn = ObjectIdentifier.fromParts([ 2, 5, 4, 3 ]);
const ou = ObjectIdentifier.fromParts([ 2, 5, 4, 11 ]);

describe("LDAP security regressions", () => {

    describe("stringifyFilter AND/OR joining", () => {
        it("joins multiple AND clauses without comma separators", () => {
            const filter: Filter = {
                and: [
                    { present: encodeLDAPOID(cn) },
                    { present: encodeLDAPOID(ou) },
                ],
            };
            expect(stringifyFilter(filter)).toBe("(&(2.5.4.3=*)(2.5.4.11=*))");
        });

        it("round-trips a multi-clause AND filter through destringifyFilter", () => {
            const filterStr = "(&(2.5.4.3=admin)(2.5.4.11=hr))";
            const parsed = destringifyFilter({
                input: filterStr,
                index: 0,
                filter: { and: [] },
            });
            expect("and" in parsed.filter).toBeTruthy();
            if (!("and" in parsed.filter)) {
                return;
            }
            expect(parsed.filter.and.length).toBe(2);
            expect(stringifyFilter(parsed.filter)).toBe(filterStr);
        });
    });

    describe("destringifyFilter substring final component", () => {
        it("parses a suffix wildcard as a final substring, not initial", () => {
            const parsed = destringifyFilter({
                input: "(2.5.4.3=*admin)",
                index: 0,
                filter: { and: [] },
            });
            expect("substrings" in parsed.filter).toBeTruthy();
            if (!("substrings" in parsed.filter)) {
                return;
            }
            const finalPart = parsed.filter.substrings.substrings.find((s) => ("final" in s));
            expect(finalPart).toBeTruthy();
            expect(parsed.filter.substrings.substrings.some((s) => ("initial" in s))).toBeFalsy();
        });
    });

    describe("filter recursion limits", () => {
        it("rejects excessively nested string filters", () => {
            let filterStr = "(2.5.4.3=admin)";
            for (let i = 0; i < 25; i++) {
                filterStr = `(!${filterStr})`;
            }
            expect(() => destringifyFilter({
                input: filterStr,
                index: 0,
                filter: { and: [] },
            })).toThrow("Filter string nesting too deep.");
        });

        it("rejects excessively nested BER-encoded filters", () => {
            let el = _encode_Filter({ present: encodeLDAPOID(cn) }, () => new BERElement());
            for (let i = 0; i < 25; i++) {
                const wrapper = new BERElement();
                wrapper.inner = el;
                wrapper.tagClass = ASN1TagClass.context;
                wrapper.tagNumber = 2;
                el = wrapper;
            }
            expect(() => _decode_Filter(el)).toThrow(ASN1ConstructionError);
        });
    });

    // describe("RDN delimiter escaping", () => {
    //     it("does not split on a comma escaped by an escaped backslash", () => {
    //         const str = "2.5.4.3=foo\\\\,2.5.4.3=bar";
    //         const decoderGetter = () => [ ObjectIdentifier.fromParts([ 2, 5, 4, 3 ]), utf8Element ];
    //         const decoded = Array.from(destringifyRDNSequence(str, decoderGetter));
    //         expect(decoded.length).toBe(2);
    //         expect(decoded[1][0][1].utf8String).toBe("bar");
    //         expect(decoded[0][0][1].utf8String.startsWith("foo\\")).toBeTruthy();
    //     });
    // });

    describe("syntaxDecoders buffer views", () => {
        it("decodes integer syntax from a subarray without adjacent buffer bytes", () => {
            const backing = Buffer.from("99942");
            const view = backing.subarray(0, 2);
            const el = decodeInteger(view);
            expect(el.integer).toBe(99);
        });
    });
});
