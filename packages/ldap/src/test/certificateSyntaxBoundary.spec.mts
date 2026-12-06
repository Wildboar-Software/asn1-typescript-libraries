import { certificate, certificateList, certificatePair, supportedAlgorithm } from "../lib/syntaxDecoders.mjs";

describe("RFC 4523 BER syntax boundaries", () => {
    it.each([
        ["certificate", certificate],
        ["certificateList", certificateList],
        ["certificatePair", certificatePair],
        ["supportedAlgorithm", supportedAlgorithm],
    ])("%s consumes exactly one BER value", (_name, decode) => {
        const backing = Uint8Array.of(0xff, 0x30, 0x00, 0xff);
        const input = backing.subarray(1, 3);
        expect(Buffer.from(decode({}, input).toBytes())).toEqual(Buffer.from([0x30, 0x00]));
        expect(() => decode({}, Uint8Array.of(0x30, 0x00, 0x00))).toThrow();
        expect(() => decode({}, Uint8Array.of(0x30, 0x00, 0x30, 0x00))).toThrow();
        expect(() => decode({}, Uint8Array.of(0x30, 0x02, 0x01))).toThrow();
        expect(() => decode({}, new Uint8Array())).toThrow();
    });
});
