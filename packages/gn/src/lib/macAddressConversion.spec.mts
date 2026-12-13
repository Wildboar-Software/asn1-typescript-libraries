import { describe, expect, it } from "vitest";
import { compareGeneralName } from "./compareGeneralName.mjs";
import { generalNameFromString } from "./generalNameFromString.mjs";
import { generalNameToString } from "./generalNameToString.mjs";
import { generalNameFromJSON, generalNameToJER, generalNameToJSON } from "./generalNameToJSON.mjs";

describe("MACAddress conversions", () => {
    it.each([
        ["00:24:98:7B:19:02", "00:24:98:7b:19:02"],
        ["AC-DE-48-00-11-22-33-44", "ac:de:48:00:11:22:33:44"],
        ["00005e000000ffffff000000", "00:00:5e:00:00:00:ff:ff:ff:00:00:00"],
        ["00000000000000000000000000000000", "00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00"],
    ])("round trips %s", (input, output) => {
        const value = generalNameFromString(`otherName:MACAddress:${input}`);
        expect(generalNameToString(value)).toBe(`otherName:MACAddress:${output}`);
        expect(compareGeneralName(value, generalNameFromString(generalNameToString(value)))).toBe(true);
        expect(compareGeneralName(value, generalNameFromJSON(generalNameToJSON(value)))).toBe(true);
        expect(generalNameToJER(value)).toEqual({
            otherName: { "type-id": "1.3.6.1.5.5.7.8.12", value: output.replace(/:/g, "") },
        });
    });

    it.each(["00:24-98:7b:19:02", "0:24:98:7b:19:02", "0024987b19", "0024987b190z", ""])(
        "rejects malformed input %j", (value) => {
            expect(() => generalNameFromString(`otherName:MACAddress:${value}`)).toThrow(SyntaxError);
        },
    );
});
