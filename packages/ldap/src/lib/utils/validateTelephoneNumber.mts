const ASCII_PLUS = 0x2b;
const ASCII_SPACE = 0x20;
const ASCII_HYPHEN = 0x2d;
const ASCII_ZERO = 0x30;
const ASCII_NINE = 0x39;

/** Read an ASCII syntax character without allocating a converted string. */
function codeUnit(value: Uint8Array | string, index: number): number {
    return typeof value === "string" ? value.charCodeAt(index) : value[index];
}

/**
 * Validate an LDAP Telephone Number (RFC 4517, Section 3.3.31).
 *
 * A telephone number may start with a PLUS sign, after which it may
 * contain only digits and the separators SPACE and HYPHEN. Separators
 * may not lead the number (including immediately following the PLUS
 * sign), trail the number, or occur adjacent to another separator:
 * every separator must be surrounded by digits. This also requires
 * at least one digit.
 */
export
function validateTelephoneNumber(value: Uint8Array | string): void {
    let index = 0;
    if (codeUnit(value, 0) === ASCII_PLUS) {
        index = 1;
    }
    if (index >= value.length) {
        throw new Error("Invalid LDAP Telephone Number.");
    }
    let previousWasSeparator = true;
    for (let i = index; i < value.length; i++) {
        const char = codeUnit(value, i);
        if ((char >= ASCII_ZERO) && (char <= ASCII_NINE)) {
            previousWasSeparator = false;
            continue;
        }
        if (
            (char !== ASCII_SPACE)
            && (char !== ASCII_HYPHEN)
        ) {
            throw new Error("Invalid LDAP Telephone Number character.");
        }
        if (
            previousWasSeparator
            || (i === (value.length - 1))
        ) {
            throw new Error("Invalid LDAP Telephone Number separator.");
        }
        previousWasSeparator = true;
    }
}

export default validateTelephoneNumber;
