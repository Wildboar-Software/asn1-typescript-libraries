import { Buffer } from "node:buffer";
import { bytesToHex, hexToBytes } from "./hex.mjs";

/** Encoding used for octet-valued fields in JER. */
export type JEROctetEncoding = "hex" | "base64";

/** Options shared by GeneralName JER encoding and decoding. */
export type GeneralNameJEROptions = {
    octetStringEncoding?: JEROctetEncoding | undefined;
};

export function encodeJEROctets(bytes: Uint8Array, encoding: JEROctetEncoding): string {
    if (encoding === "hex") {
        return bytesToHex(bytes);
    }
    return Buffer.from(bytes).toString("base64");
}

export function decodeJEROctets(value: unknown, encoding: JEROctetEncoding): Uint8Array {
    if (typeof value !== "string") {
        throw new SyntaxError("JER octets must be a string");
    }
    if (encoding === "hex") {
        if (!/^(?:[0-9a-fA-F]{2})*$/.test(value)) {
            throw new SyntaxError("invalid JER hexadecimal octets");
        }
        return hexToBytes(value);
    }
    if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) {
        throw new SyntaxError("invalid JER base64 octets");
    }
    const bytes = Buffer.from(value, "base64");
    if (bytes.toString("base64") !== value) {
        throw new SyntaxError("non-canonical JER base64 octets");
    }
    return Uint8Array.from(bytes);
}

export function jerOctetEncoding(options?: GeneralNameJEROptions): JEROctetEncoding {
    const encoding = options?.octetStringEncoding ?? "hex";
    if (encoding !== "hex" && encoding !== "base64") {
        throw new TypeError("unsupported JER octet encoding");
    }
    return encoding;
}
