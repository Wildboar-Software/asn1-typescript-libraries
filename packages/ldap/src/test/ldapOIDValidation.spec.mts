import { ObjectIdentifier } from "@wildboar/asn1";
import decodeLDAPOID from "../lib/decodeLDAPOID.mjs";
import encodeLDAPOID from "../lib/encodeLDAPOID.mjs";

describe("LDAPOID numeric conversion", () => {
    it.each([
        "0.0", "0.39", "1.0", "1.39", "2.0", "2.40", "2.5.4.3",
        "1.3.6.1.4.1.1466.115.121.1.17",
        "2.999999999999999",
        "2.1000000000000000",
        "2.25.9007199254740991",
        "2.25.9007199254740992",
        "2.25.9007199254740993",
        "2.9007199254740911",
        "2.9007199254740912",
        "2.9007199254740990",
        "2.9007199254740991",
        "2.9007199254740992",
        "2.9007199254740993",
        "2.9007199254740991.1",
        "2.9007199254740991.9007199254740993",
        "2.9999999999999999999999999999999999999999.1",
    ])("round-trips exact arcs in %s", (text) => {
        const decoded = decodeLDAPOID(Buffer.from(text, "ascii"));
        expect(decoded.nodesBigAndSmall.join(".")).toBe(text);
        expect(Buffer.from(encodeLDAPOID(decoded)).toString("ascii")).toBe(text);
    });

    it("does not alias neighboring large arcs", () => {
        const first = decodeLDAPOID(Buffer.from("2.25.9007199254740992"));
        const second = decodeLDAPOID(Buffer.from("2.25.9007199254740993"));
        expect(Buffer.from(first.toBytes())).not.toEqual(Buffer.from(second.toBytes()));

        const firstLeading = decodeLDAPOID(Buffer.from("2.9007199254740991"));
        const secondLeading = decodeLDAPOID(Buffer.from("2.9007199254740992"));
        expect(Buffer.from(firstLeading.toBytes())).not.toEqual(Buffer.from(secondLeading.toBytes()));
    });

    it("preserves every second arc around the combined-arc safe-integer boundary", () => {
        const rootTwoOffset = 80n; // X.690 combines root 2 with the second arc.
        const first = BigInt(Number.MAX_SAFE_INTEGER) - rootTwoOffset - 2n;
        const last = BigInt(Number.MAX_SAFE_INTEGER) + 2n;
        for (let second = first; second <= last; second++) {
            const text = `2.${second}.5`;
            const decoded = decodeLDAPOID(Buffer.from(text));
            expect(Buffer.from(encodeLDAPOID(decoded)).toString("ascii")).toBe(text);
        }
    });

    it("encodes large arcs without using the number-only notation getter", () => {
        const text = "2.25.9007199254740993";
        const oid = ObjectIdentifier.fromStringWithBigArcs(text);
        expect(Buffer.from(encodeLDAPOID(oid)).toString("ascii")).toBe(text);
    });

    it.each(["2.5.4.3", "2.999999999999999"])("uses the number-based parser for %s", (text) => {
        const parseSmallArcs = vi.spyOn(ObjectIdentifier, "fromString");
        const parseBigArcs = vi.spyOn(ObjectIdentifier, "fromStringWithBigArcs");
        try {
            expect(decodeLDAPOID(Buffer.from(text)).nodesBigAndSmall.join(".")).toBe(text);
            expect(parseSmallArcs).toHaveBeenCalledWith(text);
            expect(parseBigArcs).not.toHaveBeenCalled();
        } finally {
            parseSmallArcs.mockRestore();
            parseBigArcs.mockRestore();
        }
    });

    it("encodes a large second arc from an independently encoded OID", () => {
        const text = "2.9007199254740991";
        const ber = Buffer.from("908080808080804f", "hex");
        const oid = ObjectIdentifier.fromBytes(ber);
        expect(Buffer.from(encodeLDAPOID(oid)).toString("ascii")).toBe(text);
        expect(Buffer.from(decodeLDAPOID(Buffer.from(text)).toBytes())).toEqual(ber);
    });

    it("preserves a very large decimal arc", () => {
        const text = `2.25.${"9".repeat(1024)}`;
        expect(Buffer.from(encodeLDAPOID(decodeLDAPOID(Buffer.from(text)))).toString("ascii")).toBe(text);
    });

    it("rejects an invalid large second arc", () => {
        expect(() => decodeLDAPOID(Buffer.from(`1.${"9".repeat(1024)}.3`))).toThrow();
    });

    it("decodes only bytes in a Uint8Array view", () => {
        const backing = Buffer.concat([Buffer.from([0xff]), Buffer.from("2.5.4.3"), Buffer.from([0xff])]);
        const view = Uint8Array.from(backing).subarray(1, backing.length - 1);
        expect(decodeLDAPOID(view).nodesBigAndSmall).toEqual([2, 5, 4, 3]);
    });

    it.each([
        "", "2", ".1", "2.", "2..3", "02.5", "2.05", "0.00",
        "-1.2", "1.-2", "+1.2", "2. 5", "2.5.",
        "2.5.4.3garbage", "2.5.4.3\n", "2.5.4.3\r\n", "2.5.4.3\0",
        "3.0", "0.40", "1.40",
    ])("rejects invalid numeric OID text %j", (text) => {
        expect(() => decodeLDAPOID(Buffer.from(text, "utf-8"))).toThrow();
    });

    it("rejects high-bit variants at every input position", () => {
        const highBit = 0x80;
        const valid = Buffer.from("2.5.4.3");
        for (let i = 0; i < valid.length; i++) {
            const invalid = Buffer.from(valid);
            invalid[i] |= highBit;
            expect(() => decodeLDAPOID(invalid)).toThrow();
        }
        expect(() => decodeLDAPOID(Uint8Array.from(valid, (octet) => octet | highBit))).toThrow();
    });
});
