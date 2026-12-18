/**
 * X.500 directory data structures and utilities
 *
 * This module exports the following:
 *
 * - Data structures for X.500 directory data
 * - Utilities for working with X.500 directory data
 * - Comparators for comparing X.500 directory data
 * - Stringifiers for stringifying X.500 directory data
 * - Types for implementing matching rules
 * - Functions for implementing basic access control
 * - Functions for implementing distributed operations
 * - Functions for evaluating filters and entry information selection
 * - Functions for PKI / PMI verification
 *
 * Below is a very stripped down example of how to use the module to perform a
 * `compare` operation.
 *
 * @example
 * ```typescript
 * const reqData = new CompareArgumentData(
 *     {
 *         rdnSequence: dn, // The DN to compare: defined outside of this example
 *     },
 *     new AttributeValueAssertion(
 *         commonName["&id"],
 *         { utf8String: "hi mom" },
 *     ),
 * );
 * const arg: CompareArgument = {
 *     unsigned: reqData,
 * };
 * const compareArgumentEl = _encode_CompareArgument(arg);
 *
 * const idmPdu: IDM_PDU = {
 *     request: new Request(1, id_opcode_compare, compareArgumentEl),
 * };
 * const idmPduEl = _encode_IDM_PDU(idmPdu);
 * const idmPduBytes = idmPduEl.toBytes();
 *
 * // Frame idmPduBytes and send it to the server
 * // Read response from IDM frame
 * const idmResponseEl = new BERElement();
 * idmResponseEl.fromBytes(idmPduResponseBytes);
 * const outcome = _decode_IDM_PDU(idmResponseEl);
 * if ("result" in outcome) {
 *     // Obviously, in a real application, you would want to
 *     // check that this is the result corresponding to the request.
 *     const result = _decode_CompareResult(outcome.result.result);
 *     const resultData = getOptionallyProtectedValue(result);
 *     if (resultData.matched) {
 *         console.log("we found the 'hi mom' entry");
 *     }
 * }
 *
 * ```
 *
 * @module
 */
export * from "./lib/errors.mjs";
export { ACDFTupleExtended } from "./lib/types/ACDFTupleExtended.mjs";
export { ACDFTuple } from "./lib/types/ACDFTuple.mjs";
export type { ChainedRequest } from "./lib/types/ChainedRequest.mjs";
export type { ChainedResultOrError } from "./lib/types/ChainedResultOrError.mjs";
export type { ChainedResult } from "./lib/types/ChainedResult.mjs";
export type { Chained } from "./lib/types/Chained.mjs";
export type { Error_ } from "./lib/types/Error_.mjs";
export type { ProtectedItem } from "./lib/types/ProtectedItem.mjs";
export type { Request } from "./lib/types/Request.mjs";
export type { ResultOrError } from "./lib/types/ResultOrError.mjs";
export type { Result } from "./lib/types/Result.mjs";
export type { StringDecoder } from "./lib/types/StringDecoder.mjs";
export type { StringEncoder } from "./lib/types/StringEncoder.mjs";
export * from "./lib/types/matching.mjs";
export {
    bacACDF,
    PERMISSION_CATEGORY_ADD,
    PERMISSION_CATEGORY_DISCLOSE_ON_ERROR,
    PERMISSION_CATEGORY_READ,
    PERMISSION_CATEGORY_REMOVE,
    PERMISSION_CATEGORY_BROWSE,
    PERMISSION_CATEGORY_EXPORT,
    PERMISSION_CATEGORY_IMPORT,
    PERMISSION_CATEGORY_MODIFY,
    PERMISSION_CATEGORY_RENAME,
    PERMISSION_CATEGORY_RETURN_DN,
    PERMISSION_CATEGORY_COMPARE,
    PERMISSION_CATEGORY_FILTER_MATCH,
    PERMISSION_CATEGORY_INVOKE,
} from "./lib/bac/bacACDF.mjs";
export type {
    ACDFReturn,
    ACDFSettings,
    BACACDFReturn,
} from "./lib/bac/bacACDF.mjs";
export { deniesAccess } from "./lib/bac/deniesAccess.mjs";
export { discardNonRelevantACDFTuples } from "./lib/bac/discardNonRelevantACDFTuples.mjs";
export { getACDFTuplesFromACIItem } from "./lib/bac/getACDFTuplesFromACIItem.mjs";
export { grantsAccess } from "./lib/bac/grantsAccess.mjs";
export { itemIsProtected } from "./lib/bac/itemIsProtected.mjs";
export { splitGrantsAndDenials } from "./lib/bac/splitGrantsAndDenials.mjs";
export {
    GRANTS_AND_DENIALS_DENIAL_MASK,
    GRANTS_AND_DENIALS_GRANT_MASK,
    grantsAndDenialsHasBit,
    grantsAndDenialsToMask,
    grantsAndDenialsWithoutBit,
} from "./lib/bac/grantsAndDenialsMask.mjs";
export { userWithinACIUserClass } from "./lib/bac/userWithinACIUserClass.mjs";
export { compareAlgorithmIdentifier } from "./lib/comparators/compareAlgorithmIdentifier.mjs";
export { compareAuthenticationLevel } from "./lib/comparators/compareAuthenticationLevel.mjs";
export { default as compareAuthorityKeyIdentifier } from "./lib/comparators/compareAuthorityKeyIdentifier.mjs";
export { compareElements } from "./lib/comparators/compareElements.mjs";
export { default as compareGeneralSubtrees } from "./lib/comparators/compareGeneralSubtrees.mjs";
export { compareGeneralSubtree } from "./lib/comparators/compareGeneralSubtree.mjs";
export {
    compareNameConstraintsSyntax,
    type CompareNameConstraintsSyntaxOptions,
} from "./lib/comparators/compareNameConstraintsSyntax.mjs";
export { default as compareNSAPs } from "./lib/comparators/compareNSAPs.mjs";
export { compareRoleSpecCertIdentifier } from "./lib/comparators/compareRoleSpecCertIdentifier.mjs";
export { compareTarget } from "./lib/comparators/compareTarget.mjs";
export { codeToString } from "./lib/stringifiers/codeToString.mjs";
export { directoryStringToString } from "./lib/stringifiers/directoryStringToString.mjs";
export { IPV4_AFI_IDI } from "./lib/distributed/IPV4_AFI_IDI.mjs";
export * from "./lib/distributed/ipv4.mjs";
export { naddrToURI } from "./lib/distributed/naddrToURI.mjs";
export * from "./lib/distributed/uri.mjs";
export { checkNameForm } from "./lib/utils/checkNameForm.mjs";
export { compareCode } from "./lib/utils/compareCode.mjs";
export { dateIsBetweenDayTimeBand } from "./lib/utils/dateIsBetweenDayTimeBand.mjs";
export { defaultEntryInformationSelection } from "./lib/utils/defaultEntryInformationSelection.mjs";
export { determineStructuralObjectClass } from "./lib/utils/determineStructuralObjectClass.mjs";
export { gnWithinGeneralSubtree, evaluateSRVNameConstraints } from "./lib/utils/gnWithinGeneralSubtree.mjs";
export { dnWithinSubtreeSpecification } from "./lib/utils/dnWithinSubtreeSpecification.mjs";
export { dnWithinSubtree } from "./lib/utils/dnWithinSubtree.mjs";
export { evaluateContextAssertion } from "./lib/utils/evaluateContextAssertion.mjs";
export type { EvaluateFilterReturn, EvaluateFilterSettings } from "./lib/utils/evaluateFilter.mjs";
export { evaluateFilter, MatchedEntryInfo } from "./lib/utils/evaluateFilter.mjs";
export { getOverspecFilter } from "./lib/utils/getOverspecFilter.mjs";
export { isArgumentSigned } from "./lib/utils/isArgumentSigned.mjs";
export { getAttributeSize } from "./lib/utils/getAttributeSize.mjs";
export { getAttributeTypesFromFilterItem } from "./lib/utils/getAttributeTypesFromFilterItem.mjs";
export { getAttributeTypesFromFilter } from "./lib/utils/getAttributeTypesFromFilter.mjs";
export { getDateFromTime } from "./lib/utils/getDateFromTime.mjs";
export { getMatchingRulesFromFilter } from "./lib/utils/getMatchingRulesFromFilter.mjs";
export { getOptionallyProtectedValue } from "./lib/utils/getOptionallyProtectedValue.mjs";
export { iterateListResultSubordinates } from "./lib/utils/iterateListResultSubordinates.mjs";
export { iterateSearchResultEntries } from "./lib/utils/iterateSearchResultEntries.mjs";
export { iterateListResults } from "./lib/utils/iterateListResults.mjs";
export { iterateSearchResults } from "./lib/utils/iterateSearchResults.mjs";
export { mergePOQ } from "./lib/utils/mergePOQ.mjs";
export {
    asDITAscending,
    asDITDescending,
    getRDNFromDITDescending,
    toDITAscending,
    toDITDescending,
    type RDNSequenceAscending,
    type RDNSequenceDescending,
} from "@wildboar/dn";
export { groupByOID } from "./lib/utils/groupByOID.mjs";
export { isModificationOperation } from "./lib/utils/isModificationOperation.mjs";
export { objectClassesWithinRefinement } from "./lib/utils/objectClassesWithinRefinement.mjs";
export { selectFromEntry } from "./lib/utils/selectFromEntry.mjs";
export { splitIntoMastersAndShadows } from "./lib/utils/splitIntoMastersAndShadows.mjs";
export { validateObjectClasses } from "./lib/utils/validateObjectClasses.mjs";
export { validateTelephoneNumber } from "./lib/utils/validateTelephoneNumber.mjs";
export { prepString } from "./lib/utils/prepString.mjs";
export type { TimingSafeEqual } from "./lib/matching/constantTime.mjs";
export { setTimingSafeEqual } from "./lib/matching/constantTime.mjs";
export * as attributes from "./lib/collections/attributes.mjs";
export * as objectClasses from "./lib/collections/objectClasses.mjs";
export * as contexts from "./lib/collections/contexts.mjs";
export * as matchingRules from "./lib/collections/matchingRules.mjs";
export * as ldapSyntaxes from "./lib/collections/ldapSyntaxes.mjs";
export * as nameForms from "./lib/collections/nameForms.mjs";
export type { X500DirectoryErrorCoded } from './lib/dap/errors.mjs';
export {
    AbandonError,
    AbandonFailedError,
    AttributeError,
    NameError,
    ReferralError,
    SecurityError,
    ServiceError,
    UpdateError,
    UnknownOperationError,
} from "./lib/dap/errors.mjs";
export type { ExtensionInfo, Operations } from './lib/dap/extensions.mjs';
export {
    EXT_BIT_SUBENTRIES,
    EXT_BIT_COPY_SHALL_DO,
    EXT_BIT_ATTRIBUTE_SIZE_LIMIT,
    EXT_BIT_EXTRA_ATTRIBUTES,
    EXT_BIT_MODIFY_RIGHTS_REQUEST,
    EXT_BIT_PAGED_RESULTS_REQUEST,
    EXT_BIT_MATCHED_VALUES_ONLY,
    EXT_BIT_EXTENDED_FILTER,
    EXT_BIT_TARGET_SYSTEM,
    EXT_BIT_USE_ALIAS_ON_UPDATE,
    EXT_BIT_NEW_SUPERIOR,
    EXT_BIT_MANAGE_DSA_IT,
    EXT_BIT_USE_OF_CONTEXTS,
    EXT_BIT_PARTIAL_NAME_RESOLUTION,
    EXT_BIT_OVERSPEC_FILTER,
    EXT_BIT_SELECTION_ON_MODIFY,
    EXT_BIT_SECURITY_OPERATION_CODE,
    EXT_BIT_SECURITY_ATTRIBUTE_CERTIFICATION_PATH,
    EXT_BIT_SECURITY_ERROR_PROTECTION,
    EXT_BIT_SERVICE_ADMINISTRATION,
    EXT_BIT_ENTRY_COUNT,
    EXT_BIT_HIERARCHY_SELECTIONS,
    EXT_BIT_RELAXATION,
    EXT_BIT_FAMILY_GROUPING,
    EXT_BIT_FAMILY_RETURN,
    EXT_BIT_DN_ATTRIBUTES,
    EXT_BIT_FRIEND_ATTRIBUTES,
    EXT_BIT_ABANDON_OF_PAGED_RESULTS,
    EXT_BIT_PAGED_RESULTS_ON_THE_DSP,
    EXT_BIT_REPLACE_VALUES,
    extensions,
} from './lib/dap/extensions.mjs';
export { sort as sortEntries } from './lib/dap/sort.mjs';
export { getAttributeTypeFromEntryModification } from "./lib/dap/getAttributeTypeFromEntryModification.mjs";
export { getListEntryCount } from "./lib/dap/getListEntryCount.mjs";
export { getSearchEntryCount } from "./lib/dap/getSearchEntryCount.mjs";
export { aaaIsImproperSubset, checkAttributeAssignments, checkIfAllValuesAreAllowed } from "./lib/pmi/aaaIsImproperSubset.mjs";
export { applyMappingsToAttributes } from "./lib/pmi/applyAttributeMappings.mjs";
export { chooseEntry } from "./lib/utils/chooseEntry.mjs";
export { chooseSubordinate } from "./lib/utils/chooseSubordinate.mjs";
export { compareEntries } from "./lib/utils/compareEntries.mjs";
export { compareSubordinates } from "./lib/utils/compareSubordinates.mjs";
export { dedupeEntries } from "./lib/utils/dedupeEntries.mjs";
export { dedupeSubordinates } from "./lib/utils/dedupeSubordinate.mjs";
export { getTargetObjectFromRequest } from "./lib/utils/getTargetObjectFromRequest.mjs";
export * from './lib/errors.mjs';

export {
    checkAttributeCombination,
    type CheckAttributeCombinationOptions,
} from "./lib/service/checkAttributeCombination.mjs";
export {
    checkContextCombination,
} from "./lib/service/checkContextCombination.mjs";
export {
    checkForDisallowedContexts,
} from "./lib/service/checkForDisallowedContexts.mjs";
export {
    checkForDisallowedSearchValues,
} from "./lib/service/checkForDisallowedSearchValues.mjs";
export {
    checkOfControlsAndHierarchySelections,
} from "./lib/service/checkOfControlsAndHierarchySelections.mjs";
export {
    checkOfMatchingUse,
} from "./lib/service/checkOfMatchingUse.mjs";
export {
    checkOfRequestAttributeProfiles,
} from "./lib/service/checkOfRequestAttributeProfiles.mjs";
export {
    generalCheckOfSearchFilter,
} from "./lib/service/generalCheckOfSearchFilter.mjs";
export {
    getAttributeTypeNegationFromFilter,
} from "./lib/service/getAttributeTypeNegationFromFilter.mjs";
export {
    getEffectiveControlsFromSearchRule,
} from "./lib/service/getEffectiveControlsFromSearchRule.mjs";
export {
    getRequiredAttributesFromAttributeCombination,
} from "./lib/service/getRequiredAttributesFromAttributeCombination.mjs";
export {
    getRequiredContextsFromContextCombination,
} from "./lib/service/getRequiredContextsFromContextCombination.mjs";
