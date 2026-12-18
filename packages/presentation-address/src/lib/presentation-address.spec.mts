import { describe, it, expect } from "vitest";
import { PresentationAddress, type PresentationAddressStrings } from "./presentation-address.mjs";
import { Buffer } from "node:buffer";
import { X213NetworkAddress } from "@wildboar/nsap-address";
import assert from "node:assert";

describe("PresentationAddress", () => {

    it("should be able to create a PresentationAddress", () => {
        const paddr = new PresentationAddress(
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            [
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example.com") ]),
            ],
        );
        expect(paddr).toBeDefined();
        expect(paddr.pSelector).toEqual(new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]));
        expect(paddr.sSelector).toEqual(new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]));
        expect(paddr.tSelector).toEqual(new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]));
        expect(paddr.nAddresses).toHaveLength(1);
        expect(paddr.toRfc1278String()).toEqual('"1234"/"1234"/"1234"/URL+0001+https://example.com');
        expect(paddr.toASN1String()).toBe("{ pSelector '31323334'H, sSelector '31323334'H, tSelector '31323334'H, nAddresses { 'FF000168747470733A2F2F6578616D706C652E636F6D'H } }");
        expect(paddr.toString()).toEqual('"1234"/"1234"/"1234"/URL+0001+https://example.com');
        expect(paddr.toJSON()).toEqual({
            pSelector: '31323334',
            sSelector: '31323334',
            tSelector: '31323334',
            nAddresses: [ 'ff000168747470733a2f2f6578616d706c652e636f6d' ],
        });
        expect(paddr.toHexadecimalJER()).toEqual({
            pSelector: '31323334',
            sSelector: '31323334',
            tSelector: '31323334',
            nAddresses: [ 'ff000168747470733a2f2f6578616d706c652e636f6d' ],
        });
        expect(paddr.toBase64JER()).toEqual({
            pSelector: 'MTIzNA==',
            sSelector: 'MTIzNA==',
            tSelector: 'MTIzNA==',
            nAddresses: [ '/wABaHR0cHM6Ly9leGFtcGxlLmNvbQ==' ],
        });
    });

    it("should be able to serialize a PresentationAddress to an interoperable string", () => {
        const paddr = new PresentationAddress(
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            [
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example.com") ]),
            ],
        );
        const s = paddr.toMostInteroperableString();
        expect(s).toEqual("'31323334'H/'31323334'H/'31323334'H/NS+FF000168747470733A2F2F6578616D706C652E636F6D");
    });

    it("checks network addresses again after they are mutated", () => {
        const paddr = new PresentationAddress(
            undefined, undefined, undefined, [new Uint8Array([0xaa, 0x31, 0x06])],
        );
        expect(paddr.toMostInteroperableString()).toBe("NS+AA3106");
        paddr.nAddresses.push(new Uint8Array());
        expect(() => paddr.toMostInteroperableString())
            .toThrow("RFC 1278 network address at index 1 must not be empty");
        paddr.nAddresses.pop();
        expect(paddr.toMostInteroperableString()).toBe("NS+AA3106");
    });

    it("stringifies multiple non-empty network addresses", () => {
        const paddr = new PresentationAddress(
            undefined,
            undefined,
            undefined,
            [new Uint8Array([0xaa, 0x31, 0x06]), new Uint8Array([0xab, 0x31, 0x07])],
        );
        const encoded = paddr.toMostInteroperableString();
        expect(encoded).toBe("NS+AA3106_NS+AB3107");
        const parsed = PresentationAddress.fromRfc1278String(encoded);
        assert.ok(parsed instanceof PresentationAddress);
        expect(parsed.isNaivelyExactly(paddr)).toBe(true);
    });

    it("preserves selector positions and writes empty selectors as empty slots", () => {
        const naddr = new Uint8Array([0xaa, 0x31, 0x06]);
        const paddr = new PresentationAddress(
            Buffer.from("PPPP"), undefined, Buffer.from("TTTT"), [naddr],
        );
        expect(paddr.toRfc1278String()).toBe('"PPPP"//"TTTT"/NS+AA3106');
        expect(paddr.toMostInteroperableString()).toBe("'50505050'H//'54545454'H/NS+AA3106");

        const empty = new PresentationAddress(
            undefined, undefined, new Uint8Array(), [naddr],
        );
        expect(empty.toRfc1278String()).toBe("/NS+AA3106");
        expect(empty.toMostInteroperableString()).toBe("/NS+AA3106");
    });

    it("round-trips all selector combinations, using empty slots for absent lower layers", () => {
        const naddr = new Uint8Array([0xaa, 0x31, 0x06]);
        const choices = (value: string) => [
            undefined,
            new Uint8Array(),
            Buffer.from(value),
        ];
        const hex = (value: Uint8Array | undefined) => (
            value === undefined ? undefined : Buffer.from(value).toString("hex")
        );
        for (const p of choices("PPPP")) {
            for (const s of choices("SSSS")) {
                for (const t of choices("TTTT")) {
                    const original = new PresentationAddress(p, s, t, [naddr]);
                    const expectedS = p !== undefined ? (s ?? new Uint8Array()) : s;
                    const expectedT = (p !== undefined || s !== undefined)
                        ? (t ?? new Uint8Array())
                        : t;
                    for (const encoded of [
                        original.toRfc1278String(),
                        original.toRfc1278String(true),
                        original.toMostInteroperableString(),
                        original.toString(),
                    ]) {
                        const parsed = PresentationAddress.fromRfc1278String(encoded);
                        assert.ok(parsed instanceof PresentationAddress, `Failed to parse ${encoded}: ${parsed}`);
                        expect(hex(parsed.pSelector)).toBe(hex(p));
                        expect(hex(parsed.sSelector)).toBe(hex(expectedS));
                        expect(hex(parsed.tSelector)).toBe(hex(expectedT));
                        expect(parsed.nAddresses.map(hex)).toEqual([hex(naddr)]);
                    }
                }
            }
        }
    });

    // This covers creation from hexadecimal JER.
    it("can be created from JSON", () => {
        const paddr = PresentationAddress.fromHexadecimalJER({
            pSelector: '31323334',
            sSelector: '31323334',
            tSelector: '31323334',
            nAddresses: [ 'ff000168747470733a2f2f6578616d706c652e636f6d' ],
        });
        expect(paddr).toBeDefined();
        expect(paddr.pSelector).toEqual(Buffer.from([ 0x31, 0x32, 0x33, 0x34 ]));
        expect(paddr.sSelector).toEqual(Buffer.from([ 0x31, 0x32, 0x33, 0x34 ]));
        expect(paddr.tSelector).toEqual(Buffer.from([ 0x31, 0x32, 0x33, 0x34 ]));
        expect(paddr.nAddresses).toHaveLength(1);
        expect(paddr.toRfc1278String()).toEqual('"1234"/"1234"/"1234"/URL+0001+https://example.com');
    });

    it("can be created from base64 JER", () => {
        const paddr = PresentationAddress.fromBase64JER({
            pSelector: 'MTIzNA==',
            sSelector: 'MTIzNA==',
            tSelector: 'MTIzNA==',
            nAddresses: [ '/wABaHR0cHM6Ly9leGFtcGxlLmNvbQ==' ],
        });
        expect(paddr).toBeDefined();
        expect(paddr.pSelector).toEqual(Buffer.from([ 0x31, 0x32, 0x33, 0x34 ]));
        expect(paddr.sSelector).toEqual(Buffer.from([ 0x31, 0x32, 0x33, 0x34 ]));
        expect(paddr.tSelector).toEqual(Buffer.from([ 0x31, 0x32, 0x33, 0x34 ]));
        expect(paddr.nAddresses).toHaveLength(1);
        expect(paddr.toRfc1278String()).toEqual('"1234"/"1234"/"1234"/URL+0001+https://example.com');
    });

    it.each(["", "#63", "'ab'H", '"selector"', "NS+AA3106"])(
        "does not split a slashless token %j as a selector",
        (input) => {
            expect(PresentationAddress.splitRfc1278String(input)).toEqual({
                pSelector: undefined,
                sSelector: undefined,
                tSelector: undefined,
                nAddresses: [input],
            });
        },
    );

    it("recognizes selector slots only when followed by a slash", () => {
        expect(PresentationAddress.splitRfc1278String("#63/")).toEqual({
            pSelector: undefined,
            sSelector: undefined,
            tSelector: "#63",
            nAddresses: [""],
        });
        expect(PresentationAddress.splitRfc1278String("/'ab'H/#63/NS+AA3106")).toEqual({
            pSelector: "",
            sSelector: "'ab'H",
            tSelector: "#63",
            nAddresses: ["NS+AA3106"],
        });
        expect(PresentationAddress.splitRfc1278String('"selector"/#63')).toEqual({
            pSelector: undefined,
            sSelector: undefined,
            tSelector: '"selector"',
            nAddresses: ["#63"],
        });
    });

    it("rejects unrecognized selector tokens before network addresses", () => {
        for (const input of [
            "foo/NS+AA3106",
            "/foo/NS+AA3106",
            "#63/foo/NS+AA3106",
        ]) {
            expect(PresentationAddress.fromRfc1278String(input)).toBe("malformed");
        }
        expect(PresentationAddress.splitRfc1278String("foo/NS+AA3106")).toEqual({
            pSelector: undefined,
            sSelector: undefined,
            tSelector: "foo",
            nAddresses: ["NS+AA3106"],
        });
    });

    it("preserves slashes in URL and macro network addresses", () => {
        const url = "URL+0001+https://example.com/path";
        expect(PresentationAddress.splitRfc1278String(`#63/${url}`)).toEqual({
            pSelector: undefined,
            sSelector: undefined,
            tSelector: "#63",
            nAddresses: [url],
        });
        expect(PresentationAddress.splitRfc1278String(url).nAddresses).toEqual([url]);
        expect(PresentationAddress.splitRfc1278String(`NS+AA3106_${url}`).nAddresses)
            .toEqual(["NS+AA3106", url]);
        expect(PresentationAddress.splitRfc1278String("Leeds=22/path").nAddresses)
            .toEqual(["Leeds=22/path"]);
        const parsed = PresentationAddress.fromRfc1278String(`#63/${url}`);
        assert.ok(parsed instanceof PresentationAddress);
        expect(parsed.tSelector).toEqual(Buffer.from([0, 63]));
        expect(parsed.nAddresses[0]).toEqual(new Uint8Array([0xff, 0x00, 0x01, ...Buffer.from("https://example.com/path")]));
    });

    it.each([
        ["hex", "01", ["not-hex", "0102ZZZZ", "abc", " 01", "01\n", "01é"]],
        ["base64", "AQ==", ["!!!invalid!!!", "AQ", "AQ=", "AQ===", "AQ==\n", "AQ-_", "AR==", "AA=A"]],
    ] as const)("rejects malformed %s JER octets in every field", (encoding, valid, invalid) => {
        for (const value of invalid) {
            for (const selector of ["pSelector", "sSelector", "tSelector"] as const) {
                expect(() => PresentationAddress.fromJER({
                    [selector]: value,
                    nAddresses: [valid],
                }, encoding)).toThrow(SyntaxError);
            }
            expect(() => PresentationAddress.fromJER({
                nAddresses: [valid, value],
            }, encoding)).toThrow(SyntaxError);
        }
    });

    it("rejects invalid JER structures and field types", () => {
        for (const input of [
            null,
            [],
            {},
            { nAddresses: [] },
            { nAddresses: "01" },
            { nAddresses: [1] },
            { nAddresses: new Array<string>(1) },
            { nAddresses: ["01"], pSelector: null },
            { nAddresses: ["01"], sSelector: 42 },
            { nAddresses: ["01"], tSelector: false },
        ]) {
            expect(() => PresentationAddress.fromHexadecimalJER(
                input as unknown as PresentationAddressStrings,
            )).toThrow(TypeError);
        }
        expect(() => PresentationAddress.fromBase64JER({ nAddresses: [] })).toThrow(TypeError);
        expect(() => PresentationAddress.fromHexadecimalJER({ nAddresses: ["not-hex"] })).toThrow(SyntaxError);
        expect(() => PresentationAddress.fromBase64JER({ nAddresses: ["!!!invalid!!!"] })).toThrow(SyntaxError);
        expect(() => PresentationAddress.fromJER({ nAddresses: ["01"] }, "utf8" as never)).toThrow(TypeError);
    });

    it("round-trips valid hexadecimal and base64 JER, including empty octets", () => {
        const original = new PresentationAddress(
            new Uint8Array(),
            Buffer.from([0x00, 0xff]),
            undefined,
            [Buffer.from([0xaa, 0xbb, 0xcc]), new Uint8Array()],
        );
        for (const decoded of [
            PresentationAddress.fromHexadecimalJER(original.toHexadecimalJER()),
            PresentationAddress.fromBase64JER(original.toBase64JER()),
        ]) {
            expect(decoded.pSelector).toEqual(Buffer.alloc(0));
            expect(decoded.sSelector).toEqual(Buffer.from([0x00, 0xff]));
            expect(decoded.tSelector).toBeUndefined();
            expect(decoded.nAddresses).toEqual([Buffer.from([0xaa, 0xbb, 0xcc]), Buffer.alloc(0)]);
        }
        const mixedCase = PresentationAddress.fromHexadecimalJER({ nAddresses: ["aAbBcC"] });
        expect(mixedCase.nAddresses[0]).toEqual(Buffer.from([0xaa, 0xbb, 0xcc]));
    });

    it("can be created from RFC 1278 string", () => {
        const input = "#65534/'030842'H/X121+234219200300+d123456_TELEX+00728722+RFC-1006+03+10.0.0.6+65535+65534";
        const paddr = PresentationAddress.fromString(input);
        expect(paddr).toBeDefined();
        assert.notEqual(typeof paddr, "string", `Error was ${paddr}`);
        assert.ok(typeof paddr === "object");
        expect(paddr.pSelector).toBeUndefined();
        expect(paddr.sSelector).toEqual(Buffer.from([ 0xFF, 0xFE ]));
        expect(paddr.tSelector).toEqual(Buffer.from([ 0x03, 0x08, 0x42 ]));
        expect(paddr.nAddresses).toHaveLength(2);
        const naddr1 = new X213NetworkAddress(paddr.nAddresses[0]);
        assert.deepEqual(naddr1.getOctets(), new Uint8Array([0x36, 0x00, 0x23, 0x42, 0x19, 0x20, 0x03, 0x00, 0x12, 0x34, 0x56]));
        const naddr2 = new X213NetworkAddress(paddr.nAddresses[1]);
        assert.deepEqual(naddr2.getOctets(), new Uint8Array([0x54, 0x00, 0x72, 0x87, 0x22, 0x03, 0x01, 0x00, 0x00, 0x00, 0x00, 0x06, 0x65, 0x53, 0x56, 0x55, 0x34]));
    });

    it("can be created from RFC 1278 strings using ascii selectors", () => {
        const input = "\"zxcv\"/X121+234219200300+d123456";
        const paddr = PresentationAddress.fromRfc1278String(input);
        expect(paddr).toBeDefined();
        assert.notEqual(typeof paddr, "string", `Error was ${paddr}`);
        assert.ok(typeof paddr === "object");
        expect(paddr.pSelector).toBeUndefined();
        expect(paddr.sSelector).toBeUndefined();
        expect(paddr.tSelector).toEqual(Buffer.from("zxcv", "ascii"));
        expect(paddr.nAddresses).toHaveLength(1);
        const naddr1 = new X213NetworkAddress(paddr.nAddresses[0]);
        assert.deepEqual(naddr1.getOctets(), new Uint8Array([0x36, 0x00, 0x23, 0x42, 0x19, 0x20, 0x03, 0x00, 0x12, 0x34, 0x56]));
    });


    it("handles no selectors", () => {
        const input = "X121+234219200300+d123456_TELEX+00728722+RFC-1006+03+10.0.0.6+65535+65534";
        const paddr = PresentationAddress.fromRfc1278String(input);
        expect(paddr).toBeDefined();
        assert.notEqual(typeof paddr, "string", `Error was ${paddr}`);
        assert.ok(typeof paddr === "object");
        expect(paddr.pSelector).toBeUndefined();
        expect(paddr.sSelector).toBeUndefined();
        expect(paddr.tSelector).toBeUndefined();
        expect(paddr.nAddresses).toHaveLength(2);
        const naddr1 = new X213NetworkAddress(paddr.nAddresses[0]);
        assert.deepEqual(naddr1.getOctets(), new Uint8Array([0x36, 0x00, 0x23, 0x42, 0x19, 0x20, 0x03, 0x00, 0x12, 0x34, 0x56]));
        const naddr2 = new X213NetworkAddress(paddr.nAddresses[1]);
        assert.deepEqual(naddr2.getOctets(), new Uint8Array([0x54, 0x00, 0x72, 0x87, 0x22, 0x03, 0x01, 0x00, 0x00, 0x00, 0x00, 0x06, 0x65, 0x53, 0x56, 0x55, 0x34]));
    });

    it("handles empty selectors", () => {
        const input = "/X121+234219200300+d123456";
        const paddr = PresentationAddress.fromRfc1278String(input);
        expect(paddr).toBeDefined();
        assert.notEqual(typeof paddr, "string", `Error was ${paddr}`);
        assert.ok(typeof paddr === "object");
        expect(paddr.pSelector).toBeUndefined();
        expect(paddr.sSelector).toBeUndefined();
        expect(paddr.tSelector).toEqual(new Uint8Array([]));
        expect(paddr.nAddresses).toHaveLength(1);
        const naddr1 = new X213NetworkAddress(paddr.nAddresses[0]);
        assert.deepEqual(naddr1.getOctets(), new Uint8Array([0x36, 0x00, 0x23, 0x42, 0x19, 0x20, 0x03, 0x00, 0x12, 0x34, 0x56]));
    });

    it("handles malformed lone double-quote selector", () => {
        const input = "/\"/X121+234219200300+d123456";
        const paddr = PresentationAddress.fromRfc1278String(input);
        assert.ok(typeof paddr === "string");
    });

    it("handles malformed unterminated double-quote selector", () => {
        const input = "/\"asdf/X121+234219200300+d123456";
        const paddr = PresentationAddress.fromRfc1278String(input);
        assert.ok(typeof paddr === "string");
    });

    it("handles malformed prohibited character double-quote selector", () => {
        const input = "/\"așdf\"/X121+234219200300+d123456";
        const paddr = PresentationAddress.fromRfc1278String(input);
        assert.ok(typeof paddr === "string");
    });

    it.each(["", "a,b", "abc\n", "a b"])(
        "rejects invalid quoted selector %j at every position",
        (value) => {
            for (const input of [
                `"${value}"/NS+AA3106`,
                `"${value}"//NS+AA3106`,
                `"${value}"///NS+AA3106`,
            ]) {
                expect(PresentationAddress.fromRfc1278String(input)).toBe("malformed");
            }
        },
    );

    it("uses the RFC 1278 other-character repertoire for quoted selectors", () => {
        const allowed = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-.";
        const naddr = new Uint8Array([0xaa, 0x31, 0x06]);
        for (let byte = 0; byte <= 0xff; byte++) {
            const char = String.fromCharCode(byte);
            const isAllowed = allowed.includes(char);
            const quoted = `"A${char}B"/NS+AA3106`;
            const parsed = PresentationAddress.fromRfc1278String(quoted);
            if (isAllowed) {
                assert.ok(parsed instanceof PresentationAddress, `Failed to parse ${JSON.stringify(quoted)}`);
                expect(parsed.tSelector).toEqual(Buffer.from([0x41, byte, 0x42]));
            } else {
                expect(parsed, `Unexpected acceptance of byte ${byte}`).toBe("malformed");
            }

            const selector = Buffer.from([0x41, byte, 0x42]);
            const original = new PresentationAddress(undefined, undefined, selector, [naddr]);
            const encoded = original.toRfc1278String();
            const expectedSelector = isAllowed
                ? `"A${char}B"`
                : `'${selector.toString("hex").toUpperCase()}'H`;
            expect(encoded).toBe(`${expectedSelector}/NS+AA3106`);
            const roundTrip = PresentationAddress.fromRfc1278String(encoded);
            assert.ok(roundTrip instanceof PresentationAddress, `Failed to parse ${encoded}`);
            expect(roundTrip.tSelector).toEqual(selector);
        }
    });

    it.each(["+", "-", "."])("accepts %s as a one-character quoted selector", (value) => {
        const parsed = PresentationAddress.fromRfc1278String(`"${value}"/NS+AA3106`);
        assert.ok(parsed instanceof PresentationAddress);
        expect(parsed.tSelector).toEqual(Buffer.from(value));
    });

    it("handles malformed lone single-quote selector", () => {
        const input = "'///X121+234219200300+d123456";
        const paddr = PresentationAddress.fromRfc1278String(input);
        assert.ok(typeof paddr === "string");
    });

    it("handles unterminated single-quote selector", () => {
        const input = "'zxcv///X121+234219200300+d123456";
        const paddr = PresentationAddress.fromRfc1278String(input);
        assert.ok(typeof paddr === "string");
    });

    it("handles malformed hexadecimal selector", () => {
        const input = "/'himom'H//X121+234219200300+d123456";
        const paddr = PresentationAddress.fromRfc1278String(input);
        assert.ok(typeof paddr === "string");
    });

    it.each([
        "aZZZZ",
        "0102GGGG",
        "GG0102",
        "01GG02",
        "abc",
        "010",
        "01\n",
        "0102\n",
        "",
    ])("rejects malformed hexadecimal selector %j at every position", (hex) => {
        for (const input of [
            `'${hex}'H/NS+AA3106`,
            `'${hex}'H//NS+AA3106`,
            `'${hex}'H///NS+AA3106`,
        ]) {
            expect(PresentationAddress.fromRfc1278String(input)).toBe("malformed");
        }
    });

    it("decodes complete hexadecimal selectors at each position", () => {
        const paddr = PresentationAddress.fromRfc1278String(
            "'00'H/'aBcD'H/'Ff10'H/NS+AA3106",
        );
        assert.ok(paddr instanceof PresentationAddress);
        expect(paddr.pSelector).toEqual(Buffer.from([0x00]));
        expect(paddr.sSelector).toEqual(Buffer.from([0xab, 0xcd]));
        expect(paddr.tSelector).toEqual(Buffer.from([0xff, 0x10]));
    });

    it("detects malformed decimal / GOSIP selector", () => {
        const input = "#9himom//X121+234219200300+d123456";
        const paddr = PresentationAddress.fromRfc1278String(input);
        assert.ok(typeof paddr === "string");
    });

    it("detects too large decimal / GOSIP selector", () => {
        const input = "#99999//X121+234219200300+d123456";
        const paddr = PresentationAddress.fromRfc1278String(input);
        assert.ok(typeof paddr === "string");
    });

    it("handles unrecognized selector syntax", () => {
        const input = "/%himom%/X121+234219200300+d123456";
        const paddr = PresentationAddress.fromRfc1278String(input);
        assert.ok(typeof paddr === "string");
    });

    it("handles no N-addresses", () => {
        const input = "//";
        const paddr = PresentationAddress.fromRfc1278String(input);
        expect(paddr).toBeDefined();
        assert.equal(typeof paddr, "string");
    });

    it("handles empty N-addresses", () => {
        const input = "//_X121+234219200300+d123456";
        const paddr = PresentationAddress.fromRfc1278String(input);
        expect(paddr).toBeDefined();
        assert.equal(typeof paddr, "string");
    });

    it("compares N-addresses as sets regardless of duplicate counts", () => {
        const a = new Uint8Array([0x00, 0xff]);
        const aView = new Uint8Array([0x80, 0x00, 0xff, 0x80]).subarray(1, 3);
        const b = new Uint8Array([0x00, 0x7f]);
        const c = new Uint8Array([0x00, 0xfe]);
        const address = (values: Uint8Array[]) => new PresentationAddress(
            undefined, undefined, undefined, values,
        );
        const cases: [Uint8Array[], Uint8Array[], boolean, boolean][] = [
            [[a], [aView], true, true],
            [[a, aView], [a], true, true],
            [[a], [a, aView], true, true],
            [[a, aView, b], [b, a, b], true, true],
            [[a, aView], [a, b], true, false],
            [[a, b], [a, aView], false, false],
            [[a, aView, c], [a, b, b], false, false],
            [[], [], false, false],
            [[], [a], false, false],
            [[a], [], false, false],
        ];
        for (const [left, right, subset, exact] of cases) {
            const first = address(left);
            const second = address(right);
            expect(first.isNaivelySubsetOf(second)).toBe(subset);
            expect(first.isNaivelyExactly(second)).toBe(exact);
            expect(second.isNaivelyExactly(first)).toBe(exact);
        }

        const first = address([a, aView]);
        const differentSelector = new PresentationAddress(
            undefined, undefined, new Uint8Array(), [a],
        );
        expect(first.isNaivelySubsetOf(differentSelector)).toBe(false);
        expect(first.isNaivelyExactly(differentSelector)).toBe(false);
    });

    it("can compare correctly with isNaivelyExactly", () => {
        const paddr1 = new PresentationAddress(
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            [
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example.com") ]),
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example2.com") ]),
            ],
        );
        const paddr2 = new PresentationAddress(
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            [
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example2.com") ]),
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example.com") ]),
            ],
        );
        const paddr3 = new PresentationAddress(
            undefined,
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            [
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example.com") ]),
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example2.com") ]),
            ],
        );
        const paddr4 = new PresentationAddress(
            new Uint8Array([ 0x31, 0x32, 0x33 ]),
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            [
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example.com") ]),
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example2.com") ]),
            ],
        );
        const paddr5 = new PresentationAddress(
            undefined,
            undefined,
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            [
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example.com") ]),
            ],
        );
        const paddr6 = new PresentationAddress(
            undefined,
            undefined,
            undefined,
            [
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example.com") ]),
            ],
        );
        const paddr7 = new PresentationAddress(
            undefined,
            undefined,
            undefined,
            [],
        );

        // Differing ordering of N-addresses should be considered equal.
        expect(paddr1.isNaivelyExactly(paddr2)).toBe(true);
        // Differing selector presence should be considered not equal.
        expect(paddr1.isNaivelyExactly(paddr3)).toBe(false);
        // Differing selector values should be considered not equal.
        expect(paddr1.isNaivelyExactly(paddr4)).toBe(false);
        paddr2.nAddresses.push(new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example3.com") ]));
        expect(paddr1.isNaivelyExactly(paddr2)).toBe(false);
        paddr2.nAddresses.pop();
        paddr2.nAddresses.pop();
        expect(paddr1.isNaivelyExactly(paddr2)).toBe(false);
        paddr1.nAddresses.shift();
        expect(paddr1.isNaivelyExactly(paddr2)).toBe(true);

        {
            paddr1.nAddresses.push(new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example4.com") ]));
            paddr2.nAddresses.push(new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example3.com") ]));
            expect(paddr1.isNaivelyExactly(paddr2)).toBe(false);
            expect(paddr2.isNaivelyExactly(paddr1)).toBe(false);
            paddr1.nAddresses.pop();
            paddr2.nAddresses.pop();
        }

        expect(paddr3.isNaivelyExactly(paddr5)).toBe(false);
        expect(paddr3.isNaivelyExactly(paddr6)).toBe(false);
        expect(paddr5.isNaivelyExactly(paddr6)).toBe(false);

        // Identity tests
        expect(paddr1.isNaivelyExactly(paddr1)).toBe(true);
        expect(paddr2.isNaivelyExactly(paddr2)).toBe(true);
        expect(paddr3.isNaivelyExactly(paddr3)).toBe(true);
        expect(paddr4.isNaivelyExactly(paddr4)).toBe(true);
        expect(paddr5.isNaivelyExactly(paddr5)).toBe(true);
        expect(paddr6.isNaivelyExactly(paddr6)).toBe(true);
    });

    it("can compare correctly with isNaivelySubsetOf", () => {
        const paddr1 = new PresentationAddress(
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            [
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example.com") ]),
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example2.com") ]),
            ],
        );
        const paddr2 = new PresentationAddress(
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            [
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example2.com") ]),
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example.com") ]),
            ],
        );
        const paddr3 = new PresentationAddress(
            undefined,
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            [
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example.com") ]),
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example2.com") ]),
            ],
        );
        const paddr4 = new PresentationAddress(
            new Uint8Array([ 0x31, 0x32, 0x33 ]),
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            [
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example.com") ]),
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example2.com") ]),
            ],
        );
        const paddr5 = new PresentationAddress(
            undefined,
            undefined,
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            [
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example.com") ]),
            ],
        );
        const paddr6 = new PresentationAddress(
            undefined,
            undefined,
            undefined,
            [
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example.com") ]),
            ],
        );
        const paddr7 = new PresentationAddress(
            undefined,
            undefined,
            undefined,
            [],
        );
        // Differing ordering of N-addresses should be considered equal.
        expect(paddr1.isNaivelySubsetOf(paddr2)).toBe(true);
        // Differing selector presence should be considered not equal.
        expect(paddr1.isNaivelySubsetOf(paddr3)).toBe(false);
        // Differing selector values should be considered not equal.
        expect(paddr1.isNaivelySubsetOf(paddr4)).toBe(false);
        paddr2.nAddresses.push(new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example3.com") ]));
        // paddr2 has all of paddr1's N-addresses plus one more, which should match.
        expect(paddr1.isNaivelySubsetOf(paddr2)).toBe(true);
        // The reverse is not true.
        expect(paddr2.isNaivelySubsetOf(paddr1)).toBe(false);

        {
            paddr1.nAddresses.push(new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example4.com") ]));
            expect(paddr1.isNaivelySubsetOf(paddr2)).toBe(false);
            expect(paddr2.isNaivelySubsetOf(paddr1)).toBe(false);
            paddr1.nAddresses.pop();
        }

        paddr2.nAddresses.pop(); // Now paddr2 === paddr1
        paddr2.nAddresses.pop(); // Now paddr2 has one less N-address than paddr1, which should not match.
        expect(paddr1.isNaivelySubsetOf(paddr2)).toBe(false);
        paddr1.nAddresses.shift(); // Now paddr1 === paddr2
        expect(paddr1.isNaivelySubsetOf(paddr2)).toBe(true);

        expect(paddr3.isNaivelySubsetOf(paddr5)).toBe(false);
        expect(paddr3.isNaivelySubsetOf(paddr6)).toBe(false);
        expect(paddr5.isNaivelySubsetOf(paddr6)).toBe(false);
        expect(paddr6.isNaivelySubsetOf(paddr7)).toBe(false);
        expect(paddr7.isNaivelySubsetOf(paddr6)).toBe(false);
        expect(paddr7.isNaivelySubsetOf(paddr7)).toBe(false);
    });

    it("should be able to serialize a PresentationAddress to and from X.690 encodings", () => {
        const paddr = new PresentationAddress(
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            new Uint8Array([ 0x31, 0x32, 0x33, 0x34 ]),
            [
                new Uint8Array([ 0xFF, 0x00, 0x01, ...Buffer.from("https://example.com") ]),
            ],
        );
        const bytes = paddr.toX690Bytes();
        // expect(s).toEqual("'31323334'H/'31323334'H/'31323334'H/NS+FF000168747470733A2F2F6578616D706C652E636F6D");
        const decoded = PresentationAddress.fromX690Bytes(bytes);
        expect(decoded.isNaivelyExactly(paddr)).toBe(true);
    });

    it("owns its decoded bytes by default and accepts an immutable input view", () => {
        // One nAddress, followed by an open extension whose octets are retained.
        const bytes = Buffer.from("ff300ba30531030401aa84021234ff", "hex");
        const view = bytes.subarray(1, -1);
        const owned = PresentationAddress.fromX690Bytes(view);
        const borrowed = PresentationAddress.fromX690Bytes(view, true);
        expect(borrowed._unrecognizedExtensionsList[0].value).toEqual(owned._unrecognizedExtensionsList[0].value);
        expect(borrowed.isNaivelyExactly(owned)).toBe(true);
        // Only use the owned result after reusing the input buffer.
        view.fill(0);
        expect([...owned.nAddresses[0]]).toEqual([0xaa]);
        expect([...owned._unrecognizedExtensionsList[0].value]).toEqual([0x12, 0x34]);
    });

});
