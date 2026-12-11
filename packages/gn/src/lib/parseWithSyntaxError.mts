import { ASN1Error, ASN1NotImplementedError, ASN1RecursionError } from "@wildboar/asn1";

/** Translate expected errors from a delegated input parser, preserving the cause. */
export function parseWithSyntaxError<T>(message: string, parse: () => T): T {
    try {
        return parse();
    } catch (error) {
        if (error instanceof SyntaxError) {
            throw error;
        }
        // Some dependency parsers use a plain Error for input constraints.
        if (
            (error instanceof ASN1Error
                && !(error instanceof ASN1NotImplementedError)
                && !(error instanceof ASN1RecursionError))
            || error instanceof RangeError
            || (error instanceof Error && error.constructor === Error)
        ) {
            throw new SyntaxError(message, { cause: error });
        }
        throw error;
    }
}
