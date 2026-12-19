import { describe, expect, it } from "vitest";
import nameFromString from "./fromstr.mjs";
import nameToInteropString from "./tointerop.mjs";
import nameToString from "./tostr.mjs";

describe("nameFromString()", () => {
    it("parses a string with the rdnSequence prefix", () => {
        const name = nameFromString("rdnSequence:c=US,o=Co+cn=Bob");
        expect(name.rdnSequence).toHaveLength(2);
        expect(name.rdnSequence[1]).toHaveLength(2);
        expect(name.rdnSequence[0][0].value.printableString).toBe("US");
    });

    it("reverses nameToString()", () => {
        const str = "rdnSequence:c=US,o=Co";
        expect(nameToString(nameFromString(str))).toBe(str);
    });

    it("reverses nameToInteropString()", () => {
        const name = nameFromString("rdnSequence:c=US,cn=Bob");
        const interop = nameToInteropString(name);
        expect(nameToString(nameFromString(interop))).toBe("rdnSequence:c=US,cn=Bob");
    });

    it("parses the root DSE", () => {
        expect(nameFromString("rdnSequence:")).toEqual({ rdnSequence: [] });
    });

    it("rejects a missing or unknown alternative", () => {
        expect(() => nameFromString("c=US")).toThrow(SyntaxError);
        expect(() => nameFromString("")).toThrow(SyntaxError);
        expect(() => nameFromString("other:c=US")).toThrow(SyntaxError);
        expect(() => nameFromString("rdnSequence :c=US")).toThrow(SyntaxError);
    });
});
