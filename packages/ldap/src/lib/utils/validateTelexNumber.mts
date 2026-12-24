import { isPrintableString } from "@wildboar/asn1";

/** ITU-T X.520 `ub-telex-number`. */
export const UB_TELEX_NUMBER = 14;
/** ITU-T X.520 `ub-country-code`. */
export const UB_COUNTRY_CODE = 4;
/** ITU-T X.520 `ub-answerback`. */
export const UB_ANSWERBACK = 8;

/**
 * Check one Telex Number PrintableString field against its X.520 size bound.
 */
export function validateTelexField(
    value: string,
    max: number,
    name: string,
): void {
    if (
        value.length === 0
        || value.length > max
        || !isPrintableString(value)
    ) {
        throw new Error(`Invalid LDAP Telex Number ${name}.`);
    }
}

/**
 * Check the three required Telex Number PrintableString fields.
 */
export function validateTelexNumber(
    telexNumber: string,
    countryCode: string,
    answerback: string,
): void {
    validateTelexField(telexNumber, UB_TELEX_NUMBER, "telexNumber");
    validateTelexField(countryCode, UB_COUNTRY_CODE, "countryCode");
    validateTelexField(answerback, UB_ANSWERBACK, "answerback");
}
