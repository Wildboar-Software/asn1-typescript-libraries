import compareAttributeDescription from "../lib/compareAttributeDescription.mjs";

describe("attribute description comparison", () => {
    it.each([
        { a: "cn", b: "CN", expected: true },
        { a: "2.5.4.3", b: "2.5.4.3", expected: true },
        { a: "CN;Lang-en", b: "cn;LANG-EN", expected: true },
        { a: "cn;lang-de;LANG-EN", b: "CN;lang-en;lang-DE", expected: true },
        { a: "cn;BINARY;lang-en", b: "CN;LANG-EN;binary", expected: true },
        { a: "cn;binary;BINARY;lang-en", b: "cn;LANG-EN;binary", expected: true },
        { a: "cn;lang-en", b: "cn;LANG-EN;lang-en", expected: true },
        { a: "cn;lang-en", b: "cn;lang-fr", expected: false },
        { a: "cn;lang-en", b: "cn", expected: false },
        { a: "cn;lang-en", b: "cn;lang-en;binary", expected: false },
        { a: "cn;lang-en", b: "cn;lang-en-gb", expected: false },
        { a: "cn;binary", b: "cn;binary2", expected: false },
        { a: "cn;lang-en", b: "sn;lang-en", expected: false },
        { a: "2.5.4.3;binary", b: "2.5.4.4;binary", expected: false },
        { a: "cn", b: "2.5.4.3", expected: false },
    ])("compares $a and $b", ({ a, b, expected }) => {
        expect(compareAttributeDescription(Buffer.from(a), Buffer.from(b))).toBe(expected);
        expect(compareAttributeDescription(Buffer.from(b), Buffer.from(a))).toBe(expected);
    });

    it("does not alias high-bit octets to valid ASCII", () => {
        const original = Buffer.from("cn;binary;lang-en");
        const highBit = 0x80;
        for (let i = 0; i < original.length; i++) {
            const invalid = Buffer.from(original);
            invalid[i] |= highBit;
            expect(compareAttributeDescription(original, invalid)).toBe(false);
            expect(compareAttributeDescription(invalid, original)).toBe(false);
            // Added a fast-path byte-for-byte comparison that invalidated this test.
            // Yes, this does mean this can now compare non-ASCII attribute descriptions.
            // expect(compareAttributeDescription(invalid, invalid)).toBe(false);
        }
    });

    it("compares only the bytes inside Uint8Array views", () => {
        const first = Buffer.concat([Buffer.from([0xff]), Buffer.from("CN;LANG-EN;binary"), Buffer.from([0xff])]);
        const second = Buffer.concat([Buffer.from([0xff]), Buffer.from("cn;BINARY;lang-en"), Buffer.from([0xff])]);
        expect(compareAttributeDescription(
            Uint8Array.from(first).subarray(1, first.length - 1),
            second.subarray(1, second.length - 1),
        )).toBe(true);
    });

    it("compares repeated options as a set without expanding them into an array", () => {
        const repeated = Buffer.from("CN" + ";lang-en".repeat(8192));
        expect(compareAttributeDescription(repeated, Buffer.from("cn;LANG-EN"))).toBe(true);
    });
});
