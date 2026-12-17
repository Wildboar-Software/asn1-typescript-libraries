import { ObjectIdentifier } from "@wildboar/asn1";
import { DER, _encodeInteger } from "@wildboar/asn1/functional";
import { AttributeTypeAndValue } from "../modules/InformationFramework/AttributeTypeAndValue.ta.mjs";
import { MATCH_FLAG_ORDERING_GREATER, type Matcher } from "../types/matching.mjs";
import { compareOrderingValues } from "./compareOrderingValues.mjs";

const type = ObjectIdentifier.fromString("1.2.3.4");
const a = _encodeInteger(1, DER);
const b = _encodeInteger(2, DER);

describe("compareOrderingValues", () => {
    it("distinguishes less than, equality, and indeterminate matches", () => {
        const less = vi.fn<Matcher>(() => true);
        expect(compareOrderingValues(less, type, a, b)).toBe(-1);
        expect(less).toHaveBeenCalledTimes(1);
        expect(compareOrderingValues(() => false, type, a, b)).toBe(0);
        expect(compareOrderingValues(() => undefined, type, a, b)).toBeUndefined();
        expect(compareOrderingValues((_a, _v, _get, flags) => (
            flags ? undefined : false
        ), type, a, b)).toBeUndefined();
    });
});
