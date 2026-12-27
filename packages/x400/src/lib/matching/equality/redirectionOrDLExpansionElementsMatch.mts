import {
    createEqualityMatcher,
    type Matcher,
    type TypedEquationFunction,
} from "@wildboar/x500";
import type { ORAddressAndOptionalDirectoryName } from "../../modules/MTSAbstractService/ORAddressAndOptionalDirectoryName.ta.mjs";
import {
    decodePreparedORNameAssertion,
    MATCH_FLAG_ELEMENTS_MATCH,
    matchPreparedORNameElement,
    normalizePreparedORName,
} from "./oRNameMatch.mjs";
import { oRNameElementsMatchTyped } from "./oRNameElementsMatch.mjs";
import { matchRedirectionOrDLExpansionHistory } from "./redirectionOrDLExpansionMatchCommon.mjs";

export
const redirectionOrDLExpansionElementsMatchTyped: TypedEquationFunction<ORAddressAndOptionalDirectoryName> =
    matchRedirectionOrDLExpansionHistory(oRNameElementsMatchTyped);

export
const redirectionOrDLExpansionElementsMatch: Matcher = createEqualityMatcher(
    decodePreparedORNameAssertion("redirectionOrDLExpansionElementsMatch"),
    matchRedirectionOrDLExpansionHistory(matchPreparedORNameElement(MATCH_FLAG_ELEMENTS_MATCH)),
    undefined,
    true,
    normalizePreparedORName,
);

export default redirectionOrDLExpansionElementsMatch;
