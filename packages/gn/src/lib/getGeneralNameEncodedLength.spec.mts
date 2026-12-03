import { External, ObjectIdentifier } from "@wildboar/asn1";
import {
    BER,
    DER,
    _encodePrintableString,
    _encodeUTF8String,
} from "@wildboar/asn1/functional";
import { AttributeTypeAndValue } from "@wildboar/dn";
import { BuiltInStandardAttributes, ORAddress } from "@wildboar/or-address";
import { describe, expect, it } from "vitest";
import { EDIPartyName } from "./EDIPartyName.ta.mjs";
import { _encode_GeneralName, type GeneralName } from "./GeneralName.ta.mjs";
import { getGeneralNameEncodedLength } from "./getGeneralNameEncodedLength.mjs";
import { hexToBytes } from "./hex.mjs";

function expectLength(gn: GeneralName): void {
    const encoded = _encode_GeneralName(gn, DER).toBytes().length;
    expect(getGeneralNameEncodedLength(gn)).toBe(encoded);
}

describe("getGeneralNameEncodedLength", () => {
    it.each([
        [126, "7e"],
        [127, "7f"],
        [128, "8180"],
    ] as const)("matches a DNS name encoding with %s content octets", (size, lengthHex) => {
        const domain = `${"a".repeat(62)}.${"b".repeat(62)}.${"c".repeat(size - 126)}`;
        expect(domain.length).toBe(size);
        const name: GeneralName = { dNSName: domain };
        const bytes = _encode_GeneralName(name, BER).toBytes();
        expect(Buffer.from(bytes.subarray(1, 1 + lengthHex.length / 2)).toString("hex")).toBe(lengthHex);
        expect(getGeneralNameEncodedLength(name)).toBe(bytes.length);
    });

    it("matches nested directory and EDI names around the 127-octet boundary", () => {
        for (const size of [116, 118, 120, 127, 128]) {
            expectLength({
                directoryName: {
                    rdnSequence: [[
                        new AttributeTypeAndValue(
                            ObjectIdentifier.fromString("2.5.4.3"),
                            _encodeUTF8String("a".repeat(size), BER),
                        ),
                    ]],
                },
            });
            expectLength({
                ediPartyName: new EDIPartyName(undefined, { uTF8String: "a".repeat(size) }),
            });
        }
    });

    it("matches the real encoding of every alternative", () => {
        expectLength({ rfc822Name: "user@example.com" });
        expectLength({ dNSName: "example.com" });
        expectLength({ uniformResourceIdentifier: "https://example.com/a" });
        expectLength({ iPAddress: new Uint8Array([192, 0, 2, 1]) });
        expectLength({ iPAddress: hexToBytes("c0000200ffffff00") });
        expectLength({ registeredID: ObjectIdentifier.fromString("1.2.3.4") });
        expectLength({
            directoryName: {
                rdnSequence: [[
                    new AttributeTypeAndValue(
                        ObjectIdentifier.fromString("2.5.4.3"),
                        _encodePrintableString("Bob", BER),
                    ),
                ]],
            },
        });
        expectLength({
            ediPartyName: new EDIPartyName(
                { uTF8String: "Assigner" },
                { printableString: "Acme" },
            ),
        });
        expectLength({
            otherName: new External(
                ObjectIdentifier.fromString("1.2.3"),
                undefined,
                undefined,
                _encodeUTF8String("hi", BER),
            ),
        });
        expectLength({
            x400Address: new ORAddress(new BuiltInStandardAttributes(
                { iso_3166_alpha2_code: "US" },
                undefined,
                undefined,
                undefined,
                undefined,
                "Wildboar",
            )),
        });
    });
});
