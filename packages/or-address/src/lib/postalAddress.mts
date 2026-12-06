import { ub_pds_physical_address_lines } from "./modules/PkiPmiExternalDataTypes/ub-pds-physical-address-lines.va.mjs";

export function validatePostalLineCount(lines: readonly string[]): void {
    if (lines.length > ub_pds_physical_address_lines) {
        throw new RangeError("There must be no more than 6 postal address lines");
    }
}

/** Split CRLF or LFCR lines; bare CR and LF are accepted for compatibility. */
export function splitPostalAddressLines(value: string): string[] {
    const lines = value.split(/\r\n|\n\r|\r|\n/);
    validatePostalLineCount(lines);
    return lines;
}
