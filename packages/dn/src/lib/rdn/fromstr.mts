import { ParsedAttributeTypeAndValue } from "../ParsedAttributeTypeAndValue.mjs";
import isEscaped from "../isEscaped.mjs";
import decomposeAtav from "../atav/fromstr.mjs";

const plus = "+".charCodeAt(0);

export function* decomposeRDN (
    rdn: string,
): Generator<ParsedAttributeTypeAndValue, void, undefined> {
    let start = 0;
    for (let i = 0; i <= rdn.length; i++) {
        const atEnd = i === rdn.length;
        if (
            !atEnd
            && !(
                (rdn.charCodeAt(i) === plus)
                && !isEscaped(rdn, i)
            )
        ) {
            continue;
        }
        const atav = rdn.slice(start, i);
        yield decomposeAtav(atav);
        start = i + 1;
    }
}

export default decomposeRDN;
