import {
    createEqualityMatcher,
    type Matcher,
    type TypedEquationFunction,
} from "@wildboar/x500";
import type { ORAddressAndOptionalDirectoryName } from "../../modules/MTSAbstractService/ORAddressAndOptionalDirectoryName.ta.mjs";
import {
    decodePreparedORNameAssertion,
    matchPreparedORNameElement,
    normalizePreparedORName,
    oRNameMatchTyped,
} from "./oRNameMatch.mjs";
import { matchRedirectionOrDLExpansionHistory } from "./redirectionOrDLExpansionMatchCommon.mjs";

export
const redirectionOrDLExpansionMatchTyped: TypedEquationFunction<ORAddressAndOptionalDirectoryName> =
    matchRedirectionOrDLExpansionHistory(oRNameMatchTyped);

export
const redirectionOrDLExpansionMatch: Matcher = createEqualityMatcher(
    decodePreparedORNameAssertion("redirectionOrDLExpansionMatch"),
    matchRedirectionOrDLExpansionHistory(matchPreparedORNameElement(0)),
    undefined,
    true,
    normalizePreparedORName,
);

export default redirectionOrDLExpansionMatch;
