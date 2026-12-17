import { ASN1TagClass, ASN1UniversalType, type ASN1Element } from "@wildboar/asn1";
import type {
    FilterItem_substrings_strings_Item,
} from "../modules/DirectoryAbstractService/FilterItem-substrings-strings-Item.ta.mjs";
import type { Attribute } from "../modules/InformationFramework/Attribute.ta.mjs";
import type { AttributeType } from "../modules/InformationFramework/AttributeType.ta.mjs";
import { AttributeTypeAndValue } from "../modules/InformationFramework/AttributeTypeAndValue.ta.mjs";

/**
 * Flags used by matching rule implementations.
 *
 * Bits 0–15 (the lower 16 bits, `0x0000FFFF`) are reserved for shared flags
 * defined by this library. Bits 16–31 (the upper 16 bits, `0xFFFF0000`) are
 * reserved for private, per-matching-rule usage and must be cleared when
 * forwarding flags across arbitrary matching rules (such as in
 * `evaluateFilter`).
 */
export type MatchFlags = number;

/** Alias for no flags. */
export const MATCH_FLAG_NONE: MatchFlags = 0;
/**
 * Expect assertion to have same syntax as value.
 * Asymmetric syntaxes return an error.
 */
export const MATCH_FLAG_USED_FOR_NAME: MatchFlags =        1 << 0;
/**
 * Assume the assertion is already "normalized," such as by being prepared
 * according to the string preparation procedures described in
 * ITU-T Recommendation X.520 (2019), Section 7.
 *
 * Matchers made by `createEqualityMatcher`, `createOrderingMatcher`, and
 * `createSubstringsMatcher` skip their `AssertionNormalizer` when this flag
 * is set, so the decoded assertion is compared as-is. The assertion should
 * then be the encoding of the output of that rule's normalizer; anything
 * else may produce incorrect results.
 */
export const MATCH_FLAG_ASSERTION_NORMALIZED: MatchFlags = 1 << 1;
/**
 * Assume the value is already "normalized," such as by being prepared
 * according to the string preparation procedures described in
 * ITU-T Recommendation X.520 (2019), Section 7.
 */
export const MATCH_FLAG_VALUE_NORMALIZED: MatchFlags =     1 << 2;
/** Log unusual code paths to stderr for debugging purposes. */
export const MATCH_FLAG_DEBUG: MatchFlags =                1 << 3;
/**
 * Relax limits on iterations or recursion normally used to prevent
 * denial-of-service.
 */
export const MATCH_FLAG_HIGH_WORK_BUDGET: MatchFlags =     1 << 4;
/**
 * Assume the assertion has already been validated. This is different from
 * normalization. It just means that the assertion is encoded as expected,
 * such as by not having prohibited characters, or not having integer
 * values out-of-range.
 */
export const MATCH_FLAG_ASSERTION_VALIDATED: MatchFlags =  1 << 5;
/**
 * Assume the value has already been validated. This is different from
 * normalization. It just means that the value is encoded as expected,
 * such as by not having prohibited characters, or not having integer
 * values out-of-range.
 */
export const MATCH_FLAG_VALUE_VALIDATED: MatchFlags =      1 << 6;
/**
 * Provide matching in constant-time. This greatly increases the time
 * taken to perform matching (which is bad), but constant-time matching
 * prevents timing oracle attacks where nefarious users can "read"
 * values they do not have permission to read by watching subtle changes
 * in match timing. This should generally only be used for evaluating
 * access control decisions that prevent users from reading particular
 * sensitive values and where the restricted user should not be allowed
 * to know what these restricted values are.
 */
export const MATCH_FLAG_CONSTANT_TIME: MatchFlags =        1 << 7;
/**
 * When using ordering matching, return true if the value is greater than the
 * assertion, rather than less than. This is used to provide `greaterOrEqual`
 * in a filter evaluation; in this case, `MATCH_FLAG_ORDERING_OR_EQUAL` must
 * also be set.
 */
export const MATCH_FLAG_ORDERING_GREATER: MatchFlags =     1 << 8;
/**
 * When using ordering matching, return true if the value is equal to the
 * assertion. This is typically used to provide the "or equal" part of
 * `lessOrEqual` or `greaterOrEqual` filter item evaluation.
 */
export const MATCH_FLAG_ORDERING_OR_EQUAL: MatchFlags =    1 << 9;
/**
 * Perform approximate matching, or relax a matching restriction, where an
 * approximate interpretation is defined (typically tolerating a difference
 * of 1 in the rule's natural unit, such as 1 integer value, 1 second, 1 bit,
 * 1 byte, or 1 character edit).
 */
export const MATCH_FLAG_APPROXIMATE: MatchFlags =          1 << 10;
/**
 * Read this matcher's normalized-assertion cache.
 *
 * Each matcher returned by `createEqualityMatcher`,
 * `createOrderingMatcher`, and `createSubstringsMatcher` keeps a
 * `WeakMap` from the assertion `ASN1Element` or the substrings
 * `FilterItem` string list (by object identity) to the assertion
 * after decoding and normalization are finished. When this flag is
 * set and `WeakMap.get` returns a value, that value is used as-is:
 * the decoder, the substrings converter, and the assertion normalizer
 * are not called.
 *
 * A stored `undefined` is not reused, because `get` also returns
 * `undefined` when the key is absent. A different array object with
 * the same substring entries is a different key.
 *
 * A hit also skips validation the decoder would have applied for this
 * call's other flags. The stored value was normalized by the call that
 * wrote it, including when that call set
 * `MATCH_FLAG_ASSERTION_NORMALIZED` or the matcher has no normalizer.
 * The map belongs to that one matcher.
 */
export const MATCH_FLAG_READ_ASSERTION_CACHE: MatchFlags = 1 << 11;
/**
 * Store this call's normalized assertion in the matcher's cache.
 *
 * The assertion is decoded, or converted from a substrings
 * `FilterItem` list, then normalized, and only then saved. The
 * `WeakMap` key is that `ASN1Element` or that array. When the matcher
 * was created with no `assertionNormalizer`, the decoded or converted
 * value is already normalized and that is what is stored. When
 * `MATCH_FLAG_ASSERTION_NORMALIZED` is set, the normalizer is skipped
 * and that value is stored as the normalized assertion.
 *
 * The entry is written only after that preparation returns. A thrown
 * decoder, substrings converter, or normalizer leaves the map
 * unchanged. When the read flag is also set and `get` returns a
 * value, preparation is skipped, so this flag does not replace that
 * entry. Without the read flag, a successful preparation replaces any
 * entry for the same key.
 */
export const MATCH_FLAG_WRITE_ASSERTION_CACHE: MatchFlags = 1 << 12;

/**
 * The assertion is known to contain only printable ASCII (U+0020..U+007E).
 * Equality matchers also set this from universal PrintableString,
 * VisibleString, and ObjectDescriptor tags, and retain it in the cache.
 * A matcher that transforms the assertion must clear the flag if that
 * transformation may produce characters outside this range.
 */
export const MATCH_FLAG_ASSERTION_PRINTABLE: MatchFlags = 1 << 13;

/**
 * The stored value is known to contain only printable ASCII (U+0020..U+007E).
 * Callers passing a decoded string may set this when its syntax guarantees it.
 */
export const MATCH_FLAG_VALUE_PRINTABLE: MatchFlags = 1 << 14;

/**
 * A substring within a substrings matching assertion.
 */
export type AssertedSubstring<T> = 
    | { initial: T }
    | { any_: T }
    | { final: T }
    | { control: Attribute }
    ;

/**
 * A type representing an implementation of an X.500 directory matching rule.
 * 
 * The `assertion` may be:
 * 
 * 1. An encoding of the assertion syntax specified by the matching rule
 *    definition.
 * 2. An encoding that can be converted to the assertion syntax specified by
 *    the matching rule definition.
 * 3. Any compatible encoded ASN.1 value if the matching rule does not specify
 *    an assertion syntax.
 * 4. The individual strings (or control attributes) specified in the
 *    `substrings` alternative of a `FilterItem`.
 * 
 * The value may be:
 * 
 * 1. An `AttributeTypeAndValue` or
 * 2. An entire `Attribute.
 * 
 * An `AttributeTypeAndValue` is evaluated as a single stored value with no
 * contexts. All values of an `Attribute` are evaluated until a match is
 * found, unless the `MATCH_FLAG_CONSTANT_TIME` flag is used--implementations
 * are expected to (but might not) evaluate all attribute values, even if one
 * is known to match.
 * 
 * `getEqualityMatcher` is a function that takes an attribute type and returns
 * the corresponding value equality matcher. This is generally so that
 * distinguished names within a value can be matched, such as in a
 * `NameAndOptionalUID`.
 * 
 * `flags` contains flags that modulate matching behavior, generally in ways
 * that do not make the matching incorrect, such as enabling debugging output,
 * performing constant-time matching, skipping string preparation, or reusing
 * a normalized assertion from the matcher's cache. These flags are generally
 * used for enhanced security or performance.
 * 
 * `matchedValues` is an out parameter. If provided, it will be populated with
 * values that matched the assertion. If `valuesWithContext` is absent, values
 * that match will be pushed to the `values` array. This is basically only
 * useful if the caller does not want the context values. Pass in an empty
 * array for `valuesWithContext` if you want to preserve the context values.
 * 
 * Functions of this type signature return:
 * 
 * 1. `true`, which corresponds to a `TRUE` evaluation of the match, or
 * 2. `false`, which corresponds to a `FALSE` evaluation of the match, or
 * 3. `undefined`, which corresponds to a `UNDEFINED` evaluation of the match.
 * 
 * Malformed values are expected to be treated as `UNDEFINED` match outcomes.
 * Malformed assertions are expected to throw errors; the caller shall assume
 * that thrown errors mean that the assertion is malformed.
 *
 * An ordering matcher may expose `sorter` for comparing two encoded values
 * directly without reconstructing an ordering from boolean match results.
 * `assertionSyntaxDiffersFromValueSyntax` marks a rule whose assertions
 * cannot generally be formed directly from stored values. An absent marker
 * does not establish that the syntaxes are identical; custom matchers should
 * set it when their assertion and value syntaxes differ.
 */
export
type Matcher = ((
    assertion: ASN1Element | FilterItem_substrings_strings_Item[],
    valueOrValues: AttributeTypeAndValue | Attribute,
    getEqualityMatcher?: (attributeType: AttributeType) => Matcher | undefined,
    flags?: number,
    matchedValues?: Attribute,
) => boolean | undefined) & {
    sorter?: Sorter;
    assertionSyntaxDiffersFromValueSyntax?: boolean;
};

/** Matching rule implementation for an equality matching rule. */
export type EqualityMatcher = Matcher;
/** Matching rule implementation for an ordering matching rule. */
export type OrderingMatcher = Matcher;
/** Matching rule implementation for a substrings matching rule. */
export type SubstringsMatcher = Matcher;

/**
 * Matching rule implementation for a context matching rule.
 * 
 * `assertion` is an assertion of the syntax specified by the context type.
 * 
 * `values` are the values of the context.
 * 
 * `getEqualityMatcher` is a function that takes an attribute type and returns
 * the corresponding value equality matcher. This is generally so that
 * distinguished names within a value can be matched, such as in a
 * `NameAndOptionalUID`.
 * 
 * `flags` contains flags that modulate matching behavior, generally in ways
 * that do not make the matching incorrect, such as enabling debugging output,
 * performing constant-time matching, skipping string preparation, etc. These
 * flags are generally used for enhanced security or performance.
 * 
 * Functions of this type signature return a `boolean` that indicates whether
 * the values match the assertion. There is no `undefined` return value.
 */
export
type ContextMatcher = (
    assertion: ASN1Element,
    values: IterableIterator<ASN1Element>,
    getEqualityMatcher?: (attributeType: AttributeType) => Matcher | undefined,
    flags?: number,
) => boolean;

/**
 * A function that decodes (and optionally validates) an assertion from its
 * ASN.1 encoding. Any `ASN1Decoder` from `@wildboar/asn1/functional` is also
 * an `AssertionDecoder`.
 * 
 * `flags` are the flags passed to the matcher. Decoders use
 * `MATCH_FLAG_ASSERTION_VALIDATED` to skip validation of the assertion.
 * 
 * Malformed assertions are expected to throw errors.
 */
export
type AssertionDecoder<A> = (el: ASN1Element, flags: number) => A;

/**
 * A function that converts the strings of a `substrings` filter item into a
 * typed assertion. `flags` are used as in {@link AssertionDecoder}.
 */
export
type SubstringsConverter<A> = (
    strings: FilterItem_substrings_strings_Item[],
    flags: number,
) => A;

/**
 * A function that normalizes a decoded assertion so that it is ready to be
 * compared with values, such as by performing the string preparation
 * procedures described in ITU-T Recommendation X.520 (2019), Section 7.
 *
 * `assertion` is the output of a matching rule's assertion decoder or
 * substrings converter. The return value has the same type, so a decoded
 * assertion that is already normalized can be used without calling this.
 *
 * `element` is the encoded assertion, if the assertion was decoded from one.
 * It is only used for error reporting. It is absent when the assertion came
 * from the `strings` of a substrings `FilterItem`.
 *
 * An assertion that cannot be normalized is malformed, so functions of this
 * type are expected to throw.
 */
export
type AssertionNormalizer<A> = (assertion: A, element?: ASN1Element) => A;

/**
 * A function that takes a typed assertion that is prepared for matching
 * already. The `value` is the value to be matched against the assertion.
 * 
 * `getEqualityMatcher` is a function that takes an attribute type and returns
 * the corresponding value equality matcher. This is generally so that
 * distinguished names within a value can be matched, such as in a
 * `NameAndOptionalUID`.
 * 
 * `flags` contains flags that modulate matching behavior, generally in ways
 * that do not make the matching incorrect, such as enabling debugging output,
 * performing constant-time matching, skipping string preparation, etc. These
 * flags are generally used for enhanced security or performance.
 * 
 * Functions of this type signature return:
 * 
 * 1. `true`, which corresponds to a `TRUE` evaluation of the match, or
 * 2. `false`, which corresponds to a `FALSE` evaluation of the match, or
 * 3. `undefined`, which corresponds to a `UNDEFINED` evaluation of the match.
 * 
 * Malformed values are expected to throw errors.
 */
export
type TypedEquationFunction<A> = (
    assertion: A,
    value: ASN1Element,
    getEqualityMatcher?: (attributeType: AttributeType) => Matcher | undefined,
    flags?: number,
) => boolean | undefined;

/**
 * A function that takes a typed assertion that is prepared for matching
 * already. The `value` is the value to be matched against the assertion.
 * 
 * `getEqualityMatcher` is a function that takes an attribute type and returns
 * the corresponding value equality matcher. This is generally so that
 * distinguished names within a value can be matched, such as in a
 * `NameAndOptionalUID`.
 * 
 * `flags` contains flags that modulate matching behavior, generally in ways
 * that do not make the matching incorrect, such as enabling debugging output,
 * performing constant-time matching, skipping string preparation, etc. These
 * flags are generally used for enhanced security or performance.
 * 
 * Functions of this type signature return a `number` that, if returned as the
 * predicate of Javascript's `Array.sort()`, would sort the values in ascending
 * order according to the logic of the ordering matching rule. For example, if
 * this is an implementation of `integerOrderingMatch`, the `number` returned
 * would sort the integers in ascending order. This may return `undefined`,
 * which corresponds to the `UNDEFINED` outcome of the match.
 * `MATCH_FLAG_ORDERING_GREATER` and `MATCH_FLAG_ORDERING_OR_EQUAL` select
 * boolean matching predicates; they must not change this numeric ordering.
 * 
 * Malformed values are expected to throw errors.
 * 
 * @human
 */
export
type TypedOrderingFunction<A> = (
    assertion: A,
    value: A | ASN1Element,
    getEqualityMatcher?: (attributeType: AttributeType) => Matcher | undefined,
    flags?: number,
) => number | undefined;

/**
 * An ascending comparison of an encoded assertion and encoded value.
 * The result is negative, zero, or positive as the assertion sorts before,
 * equal to, or after the value; `undefined` means indeterminate.
 * Direction and inclusive-bound flags do not reverse or otherwise change the
 * result. For descending order, negate the result at the call site.
 * Malformed assertions or values may throw.
 */
export type Sorter = TypedOrderingFunction<ASN1Element>;

/**
 * @internal
 * @human
 */
function valueErrorMessage(
    hasContexts: boolean,
    i: number,
    attrtype: AttributeType,
    e: unknown,
): string {
    const oid: string = attrtype.dotDelimitedNotation;
    return (
        "@wildboar/x500: debug: value matching error: value "
        + (hasContexts ? "with contexts" : "(without contexts)")
        + ` at index ${i} of attribute type ${oid}: ${e}`
    );
}

/**
 * @summary Use an ordering matcher as an equality matcher.
 * @description
 * 
 * Utility higher-order function that allows an ordering matcher to be used as
 * an equality matcher.
 * 
 * This function responds to the `MATCH_FLAG_ORDERING_GREATER` and
 * `MATCH_FLAG_ORDERING_OR_EQUAL` flags, so it can be used in both `lessOrEqual`
 * and `greaterOrEqual` filter item evaluation.
 * 
 * Malformed values are expected to throw errors.
 *
 * @param valueMatcher function that returns a `number` that, if returned as the
 * predicate of Javascript's `Array.sort()`, would sort the values in ascending
 * order according to the logic of the ordering matching rule. For example, if
 * this is an implementation of `integerOrderingMatch`, the `number` returned
 * would sort the integers in ascending order. This may return `undefined`,
 * which corresponds to the `UNDEFINED` outcome of the match.
 * @returns function that takes a typed assertion and a value and returns a
 * `boolean` that indicates whether the value matches the assertion.
 * @function
 * @human
 */
export
function useOrderingAsEquality<A>(
    valueMatcher: TypedOrderingFunction<A>,
): TypedEquationFunction<A> {
    return function (
        assertion: A,
        value: ASN1Element,
        getEqualityMatcher?: (attributeType: AttributeType) => Matcher | undefined,
        flags: number = 0,
    ): boolean | undefined {
        const greaterThan = (flags & MATCH_FLAG_ORDERING_GREATER);
        const orEqual = (flags & MATCH_FLAG_ORDERING_OR_EQUAL);
        const result = valueMatcher(
            assertion,
            value,
            getEqualityMatcher,
            flags,
        );
        if (result === undefined) {
            return undefined;
        }
        if (orEqual && (result === 0)) {
            return true;
        }
        return (
            greaterThan
                ? (result < 0)
                : (result > 0)
        );
    };
}

/**
 * @summary Create an equality matcher.
 * @description
 * 
 * Create an equality matcher function from a function for decoding the assertion,
 * a function that compares the decoded assertion with a single value, an optional
 * function that converts a list of substrings into a typed assertion, and an
 * optional function that normalizes the typed assertion.
 * 
 * The returned function uses the `MATCH_FLAG_ASSERTION_NORMALIZED` flag: if this
 * flag is set, `assertionNormalizer` is not called, and the decoded assertion is
 * trusted to be normalized already.
 * 
 * The returned function uses the `MATCH_FLAG_CONSTANT_TIME` flag: if this flag is
 * set, the matcher iterates over all values, even if a match is found.
 * 
 * The returned function also uses the `MATCH_FLAG_DEBUG` flag: if this flag is
 * set, the matcher will log debugging information to the console when an error is
 * thrown while matching a value.
 *
 * The returned function uses `MATCH_FLAG_READ_ASSERTION_CACHE` and
 * `MATCH_FLAG_WRITE_ASSERTION_CACHE`. It keeps a `WeakMap` from an
 * assertion `ASN1Element` or a substrings `FilterItem` list to the
 * assertion after decoding and normalization. The write flag stores
 * that value. The read flag uses it and skips the decoder, the
 * substrings converter, and `assertionNormalizer`. With no
 * `assertionNormalizer`, the decoded or converted value is the
 * normalized assertion. The cache belongs to the returned matcher.
 *
 * If `assertionSyntaxDiffersFromValueSyntax` is `true`, the returned function
 * uses `MATCH_FLAG_USED_FOR_NAME` to reject the comparison as UNDEFINED. X.501
 * requires equality rules used for naming to have identical assertion and value
 * syntaxes. The matcher is also marked with
 * `assertionSyntaxDiffersFromValueSyntax` for consumers that compare values.
 * 
 * All parameters of the returned function are used as they are described,
 * including the `matchedValues` parameter, to which the matched values are
 * pushed, if provided. `flags` is also passed to `assertionDecoder` and
 * `subtringsConverter`, except that an assertion-cache hit calls
 * neither `assertionDecoder`, `subtringsConverter`, nor
 * `assertionNormalizer`.
 * 
 * @param assertionDecoder function that decodes something from an ASN.1 encoding
 * @param valueMatcher function that takes a typed assertion and a value and returns a
 * `boolean` that indicates whether the value matches the assertion, or `undefined`.
 * @param subtringsConverter function that converts a list of substrings into a
 *  typed assertion. The returned matcher cannot be used for substrings matching if
 *  this argument is not provided.
 * @param assertionSyntaxDiffersFromValueSyntax whether this rule normally compares
 *  an assertion syntax with a different attribute-value syntax.
 * @param assertionNormalizer function that normalizes the output of
 *  `assertionDecoder` or `subtringsConverter`, such as by preparing strings.
 *  It is skipped when `MATCH_FLAG_ASSERTION_NORMALIZED` is set.
 * @returns function that takes an assertion and a value and returns a
 * `boolean` that indicates whether the value matches the assertion, or `undefined`.
 * @function
 * @human
 */
export
function createEqualityMatcher<A>(
    assertionDecoder: AssertionDecoder<A>,
    valueMatcher: TypedEquationFunction<A>,
    subtringsConverter?: SubstringsConverter<A>,
    assertionSyntaxDiffersFromValueSyntax: boolean = false,
    assertionNormalizer?: AssertionNormalizer<A>,
): Matcher {
    // Per returned matcher. Values are normalized assertions, keyed by
    // the assertion element or the filter substrings array.
    const assertionCache = new WeakMap<
        ASN1Element | FilterItem_substrings_strings_Item[],
        { value: A; printable: boolean }
    >();
    const matcher: Matcher = function (
        assertion: ASN1Element | FilterItem_substrings_strings_Item[],
        valueOrValues: AttributeTypeAndValue | Attribute,
        getEqualityMatcher?: (attributeType: AttributeType) => Matcher | undefined,
        flags: number = 0,
        matchedValues?: Attribute,
    ): boolean | undefined {
        let decodedAssertion: A;
        let printableAssertion = Boolean(flags & MATCH_FLAG_ASSERTION_PRINTABLE);
        const cached = (flags & MATCH_FLAG_READ_ASSERTION_CACHE)
            ? assertionCache.get(assertion)
            : undefined;
        if (cached !== undefined && cached.value !== undefined) {
            decodedAssertion = cached.value;
            printableAssertion = cached.printable;
        } else if (Array.isArray(assertion)) {
            if (!subtringsConverter) {
                const oid = valueOrValues.type_.dotDelimitedNotation;
                throw new Error(
                    "substrings cannot be used to construct non-substrings "
                    + `matching assertion for attribute type ${oid}`
                );
            }
            decodedAssertion = subtringsConverter(assertion, flags);
            if (assertionNormalizer && !(flags & MATCH_FLAG_ASSERTION_NORMALIZED)) {
                decodedAssertion = assertionNormalizer(decodedAssertion, undefined);
            }
            if (flags & MATCH_FLAG_WRITE_ASSERTION_CACHE) {
                assertionCache.set(assertion, { value: decodedAssertion, printable: printableAssertion });
            }
        } else {
            printableAssertion ||= assertion.tagClass === ASN1TagClass.universal && (
                assertion.tagNumber === ASN1UniversalType.printableString
                || assertion.tagNumber === ASN1UniversalType.visibleString
                || assertion.tagNumber === ASN1UniversalType.objectDescriptor
            );
            decodedAssertion = assertionDecoder(assertion, flags);
            // No normalizer means the decoded value is already normalized.
            // MATCH_FLAG_ASSERTION_NORMALIZED means the caller normalized it.
            if (assertionNormalizer && !(flags & MATCH_FLAG_ASSERTION_NORMALIZED)) {
                decodedAssertion = assertionNormalizer(decodedAssertion, assertion);
            }
            if (flags & MATCH_FLAG_WRITE_ASSERTION_CACHE) {
                assertionCache.set(assertion, { value: decodedAssertion, printable: printableAssertion });
            }
        }
        const valueFlags = printableAssertion ? flags | MATCH_FLAG_ASSERTION_PRINTABLE : flags;
        if (
            assertionSyntaxDiffersFromValueSyntax
            && (flags & MATCH_FLAG_USED_FOR_NAME)
        ) {
            if (flags & MATCH_FLAG_DEBUG) {
                const oid = valueOrValues.type_.dotDelimitedNotation;
                console.error(
                    `@wildboar/x500: debug: matching rule with heterogeneous syntax cannot be used for name matching on attribute type ${oid}`,
                );
            }
            return undefined;
        }
        const constantTime = (flags & MATCH_FLAG_CONSTANT_TIME);
        let allUndefined: boolean = true;
        let deferredResult: boolean | undefined = false;
        // Distinguished values are a single AVA. Do not wrap them in an
        // Attribute: DN/AVA comparison is the matching hot path.
        if (("value" in valueOrValues) || (valueOrValues instanceof AttributeTypeAndValue)) {
            const value = valueOrValues.value;
            try {
                const result = valueMatcher(
                    decodedAssertion,
                    value,
                    getEqualityMatcher,
                    valueFlags,
                );
                if (result === true && matchedValues) {
                    matchedValues.values.push(value);
                }
                return result;
            } catch (e) {
                if (flags & MATCH_FLAG_DEBUG) {
                    console.error(valueErrorMessage(false, 0, valueOrValues.type_, e));
                }
                return undefined;
            }
        }
        const attr: Attribute = valueOrValues;
        for (let i = 0; i < attr.values.length; i++) {
            const value = attr.values[i];
            try {
                const result = valueMatcher(
                    decodedAssertion,
                    value,
                    getEqualityMatcher,
                    valueFlags,
                );

                if (result !== undefined) {
                    allUndefined = false;
                }
                
                if (result === true) {
                    if (matchedValues) {
                        matchedValues.values.push(value);
                    } else if (constantTime) {
                        // TODO: Review: is it a good idea to cycle through all values in constant time?
                        // or should this just be per-value?
                        deferredResult = true;
                    } else {
                        return true;
                    }
                } else if (deferredResult !== true) {
                    // UNDEFINED takes precedence over FALSE as a reflection of
                    // the fact that the value _could_ have matched, but we are
                    // unsure. A TRUE already found must stay TRUE.
                    deferredResult = (deferredResult === undefined) ? undefined : result;
                }
            } catch (e) {
                const debug = (flags & MATCH_FLAG_DEBUG);
                if (debug) {
                    console.error(valueErrorMessage(false, i, attr.type_, e));
                }
                deferredResult = deferredResult || undefined;
                continue;
            }
        }
        const vwcs = attr.valuesWithContext ?? [];
        for (let i = 0; i < vwcs.length; i++) {
            const vwc = vwcs[i];
            const value = vwc.value;
            try {
                const result = valueMatcher(
                    decodedAssertion,
                    value,
                    getEqualityMatcher,
                    valueFlags,
                );

                if (result !== undefined) {
                    allUndefined = false;
                }
                
                if (result === true) {
                    if (matchedValues) {
                        if (matchedValues.valuesWithContext) {
                            matchedValues.valuesWithContext.push(vwc);
                        } else {
                            matchedValues.values.push(value);
                        }
                    } else if (constantTime) {
                        // TODO: Review: is it a good idea to cycle through all values in constant time?
                        // or should this just be per-value?
                        deferredResult = true;
                    } else {
                        return true;
                    }
                } else if (deferredResult !== true) {
                    // UNDEFINED takes precedence over FALSE as a reflection of
                    // the fact that the value _could_ have matched, but we are
                    // unsure. A TRUE already found must stay TRUE.
                    deferredResult = (deferredResult === undefined) ? undefined : result;
                }
            } catch (e) {
                const debug = (flags & MATCH_FLAG_DEBUG);
                if (debug) {
                    console.error(valueErrorMessage(true, i, attr.type_, e));
                }
                deferredResult = deferredResult || undefined;
                continue;
            }
        }
        if (allUndefined) {
            return undefined;
        }
        if (
            matchedValues
            && (
                (matchedValues.values.length > 0)
                || (matchedValues.valuesWithContext?.length)
            )
        ) {
            return true;
        }
        return deferredResult;
    };
    if (assertionSyntaxDiffersFromValueSyntax) {
        matcher.assertionSyntaxDiffersFromValueSyntax = true;
    }
    return matcher;
}

/**
 * @summary Create an ordering matcher that can be used like an equality matcher.
 * @description
 *
 * `MATCH_FLAG_READ_ASSERTION_CACHE` and `MATCH_FLAG_WRITE_ASSERTION_CACHE`
 * apply as they do for {@link createEqualityMatcher}: the returned matcher
 * keeps a `WeakMap` from the assertion element to its normalized value.
 * When present, `sorter` has its own separate assertion cache and honors the
 * same read, write, and assertion-normalization flags. It always compares in
 * ascending order. The greater-than and or-equal flags are removed before
 * calling its assertion decoder and value matcher.
 *
 * @param assertionDecoder function that decodes something from an ASN.1 encoding
 * @param valueMatcher function that takes a typed assertion and a value and returns a
 * `number` that, if returned as the predicate of Javascript's `Array.sort()`, would
 * sort the values in ascending order according to the logic of the ordering matching
 * rule. For example, if this is an implementation of `integerOrderingMatch`, the
 * `number` returned would sort the integers in ascending order. This may return
 * `undefined`, which corresponds to the `UNDEFINED` outcome of the match.
 * @param assertionNormalizer function that normalizes the output of
 *  `assertionDecoder`. It is skipped when `MATCH_FLAG_ASSERTION_NORMALIZED`
 *  is set.
 * @param assertionSyntaxDiffersFromValueSyntax Whether assertion and value
 *  syntaxes differ. Such a matcher is marked accordingly and has no `sorter`.
 * @returns A matcher, with a `sorter` when the syntaxes do not differ.
 * @function
 * @human
 */
export
function createOrderingMatcher<A>(
    assertionDecoder: AssertionDecoder<A>,
    valueMatcher: TypedOrderingFunction<A>,
    assertionNormalizer?: AssertionNormalizer<A>,
    assertionSyntaxDiffersFromValueSyntax?: false,
): Matcher & { sorter: Sorter };
export
function createOrderingMatcher<A>(
    assertionDecoder: AssertionDecoder<A>,
    valueMatcher: TypedOrderingFunction<A>,
    assertionNormalizer: AssertionNormalizer<A> | undefined,
    assertionSyntaxDiffersFromValueSyntax: boolean,
): Matcher;
export
function createOrderingMatcher<A>(
    assertionDecoder: AssertionDecoder<A>,
    valueMatcher: TypedOrderingFunction<A>,
    assertionNormalizer?: AssertionNormalizer<A>,
    assertionSyntaxDiffersFromValueSyntax: boolean = false,
): Matcher {
    const matcher = createEqualityMatcher(
        assertionDecoder,
        useOrderingAsEquality(valueMatcher),
        undefined,
        assertionSyntaxDiffersFromValueSyntax,
        assertionNormalizer,
    );
    if (assertionSyntaxDiffersFromValueSyntax) {
        return matcher;
    }
    const assertionCache = new WeakMap<ASN1Element, { value: A; printable: boolean }>();
    const sorter: Sorter = (assertion, value, getEqualityMatcher, flags = 0) => {
        flags &= ~(MATCH_FLAG_ORDERING_GREATER | MATCH_FLAG_ORDERING_OR_EQUAL);
        let decodedAssertion: A;
        let printableAssertion = Boolean(flags & MATCH_FLAG_ASSERTION_PRINTABLE);
        const cached = (flags & MATCH_FLAG_READ_ASSERTION_CACHE)
            ? assertionCache.get(assertion)
            : undefined;
        if (cached !== undefined && cached.value !== undefined) {
            decodedAssertion = cached.value;
            printableAssertion = cached.printable;
        } else {
            printableAssertion ||= assertion.tagClass === ASN1TagClass.universal && (
                assertion.tagNumber === ASN1UniversalType.printableString
                || assertion.tagNumber === ASN1UniversalType.visibleString
                || assertion.tagNumber === ASN1UniversalType.objectDescriptor
            );
            decodedAssertion = assertionDecoder(assertion, flags);
            if (assertionNormalizer && !(flags & MATCH_FLAG_ASSERTION_NORMALIZED)) {
                decodedAssertion = assertionNormalizer(decodedAssertion, assertion);
            }
            if (flags & MATCH_FLAG_WRITE_ASSERTION_CACHE) {
                assertionCache.set(assertion, {
                    value: decodedAssertion,
                    printable: printableAssertion
                });
            }
        }
        const valueFlags = printableAssertion
            ? flags | MATCH_FLAG_ASSERTION_PRINTABLE
            : flags
            ;
        return valueMatcher(decodedAssertion, value, getEqualityMatcher, valueFlags);
    };
    return Object.assign(matcher, { sorter });
}

/**
 * @summary Create a substrings matcher that can be used like an equality matcher.
 * @description
 *
 * `MATCH_FLAG_READ_ASSERTION_CACHE` and `MATCH_FLAG_WRITE_ASSERTION_CACHE`
 * apply to an encoded assertion and to a `FilterItem` substrings list
 * as they do for {@link createEqualityMatcher}. The cached value is
 * the normalized assertion. The list is keyed by object identity.
 *
 * @param assertionDecoder function that decodes something from an ASN.1 encoding
 * @param valueMatcher function that takes a typed assertion and a value and returns a
 * `boolean` that indicates whether the value matches the assertion, or `undefined`.
 * @param subtringsConverter function that converts a list of substrings into a
 *  typed assertion.
 * @param assertionNormalizer function that normalizes the output of
 *  `assertionDecoder` or `subtringsConverter`. It is skipped when
 *  `MATCH_FLAG_ASSERTION_NORMALIZED` is set.
 * @returns function that takes an assertion and a value and returns a
 * `boolean` that indicates whether the value matches the assertion, or `undefined`.
 * @function
 * @human
 */
export
function createSubstringsMatcher<A>(
    assertionDecoder: AssertionDecoder<A>,
    valueMatcher: TypedEquationFunction<A>,
    subtringsConverter: SubstringsConverter<A>,
    assertionNormalizer?: AssertionNormalizer<A>,
): Matcher {
    return createEqualityMatcher(
        assertionDecoder,
        valueMatcher,
        subtringsConverter,
        false,
        assertionNormalizer,
    );
}

/**
 * @returns 1 when `haystack` contains `needle` at `start`, otherwise 0.
 * The loop always runs `needle.length` times. Out-of-range positions still
 * read a haystack character, so a needle that overhangs does not skip the reads.
 * 
 * This returns an integer instead of a boolean so it can be used in branchless
 * programming.
 * 
 * @internal
 * @author Cursor Grok 4.7 High
 */
function ctEqualAt (haystack: string, start: number, needle: string): number {
    const n = needle.length;
    const hlen = haystack.length;
    let mismatch = (start >= 0 && (start + n) <= hlen) ? 0 : 1;
    for (let j = 0; j < n; j++) {
        const pos = start + j;
        const inPos = (pos >= 0 && pos < hlen) ? 1 : 0;
        const hc = hlen === 0 ? 0 : haystack.charCodeAt(inPos ? pos : 0);
        mismatch |= (hc ^ needle.charCodeAt(j)) | (inPos ^ 1);
    }
    return mismatch === 0 ? 1 : 0;
}

/**
 * Earliest index of `needle` at or after `from` and ending at or before `end`.
 * One alignment is tried per haystack index, including indexes where `needle`
 * overhangs the end. Stopping at `haystack.length - needle.length` would skip
 * the loop entirely whenever the needle is longer than the haystack, so
 * shortening that needle until the loop starts would reveal the haystack length.
 * Returns -1 on a miss.
 * 
 * @internal
 * @author Cursor Grok 4.7 High
 */
function ctIndexOf (
    haystack: string,
    needle: string,
    from: number,
    end: number,
): number {
    const needleLength = needle.length;
    const haystackLength = haystack.length;
    let earliestIndex = -1;
    for (let index = 0; index <= haystackLength; index++) {
        const needleMatchesHere = ctEqualAt(haystack, index, needle);
        const startsAtOrAfterWindow = index >= from ? 1 : 0;
        const endsAtOrBeforeWindow = (index + needleLength) <= end ? 1 : 0;
        const noEarlierMatch = earliestIndex < 0 ? 1 : 0;
        const useThisIndex = needleMatchesHere
            & startsAtOrAfterWindow
            & endsAtOrBeforeWindow
            & noEarlierMatch;
        // useThisIndex is 1 or 0, so this sets earliestIndex to index on the
        // first in-window hit and leaves it unchanged on every other iteration.
        earliestIndex += useThisIndex * (index - earliestIndex);
    }
    return earliestIndex;
}

/**
 * Same partition as the early-exit substring walk. Each component scans the
 * whole prepared string, so a miss does not return early and does not shrink
 * the amount of work left for the next component.
 * 
 * @internal
 * @author Cursor Grok 4.7 High
 */
function matchSubstringsConstantTime (
    prepared: string,
    assertion: AssertedSubstring<string>[],
): boolean {
    let cursor = 0;
    let end = prepared.length;
    let matched = 1;
    for (let i = 0; i < assertion.length; i++) {
        const subass = assertion[i];
        if ("any_" in subass) {
            const needle = subass.any_;
            const found = ctIndexOf(prepared, needle, cursor, end);
            const hit = found >= 0 ? 1 : 0;
            matched &= hit;
            cursor += hit * (found + needle.length - cursor);
        } else if ("initial" in subass) {
            const needle = subass.initial;
            const hit = ctEqualAt(prepared, cursor, needle)
                & ((cursor + needle.length) <= end ? 1 : 0);
            matched &= hit;
            cursor += hit * needle.length;
        } else if ("final" in subass) {
            const needle = subass.final;
            const start = end - needle.length;
            const hit = ctEqualAt(prepared, start, needle)
                & (start >= cursor ? 1 : 0);
            matched &= hit;
            end -= hit * needle.length;
        }
    }
    return matched === 1;
}

/**
 * Same partition as slicing the remainder after each `initial` /
 * `any` / `final` piece, but the haystack is never copied. `any`
 * searches from `start` and must end at or before `end`, so a
 * previously matched `final` still cannot be reused.
 *
 * `MATCH_FLAG_CONSTANT_TIME` scans every alignment of every piece.
 */
export
function matchStringSubstrings (
    prepared: string,
    assertion: AssertedSubstring<string>[],
    flags: number = 0,
): boolean {
    if (flags & MATCH_FLAG_CONSTANT_TIME) {
        return matchSubstringsConstantTime(prepared, assertion);
    }
    let start = 0;
    let end = prepared.length;
    for (let i = 0; i < assertion.length; i++) {
        const subass = assertion[i];
        if ("any_" in subass) {
            const needle = subass.any_;
            const idx = prepared.indexOf(needle, start);
            if (idx < 0 || (idx + needle.length) > end) {
                return false;
            }
            start = idx + needle.length;
        } else if ("initial" in subass) {
            const needle = subass.initial;
            const next = start + needle.length;
            if (next > end || !prepared.startsWith(needle, start)) {
                return false;
            }
            start = next;
        } else if ("final" in subass) {
            const needle = subass.final;
            const finalStart = end - needle.length;
            if (finalStart < start || !prepared.startsWith(needle, finalStart)) {
                return false;
            }
            end = finalStart;
        }
    }
    return true;
}

/**
 * @summary Create a function that performs substrings matching on a string-typed value.
 * @description
 * 
 * Create a function that performs substrings matching on a string-typed value.
 * 
 * This function uses the `MATCH_FLAG_CONSTANT_TIME` flag: if this flag is
 * set, the matcher iterates over all substrings, even if a match is found.
 * 
 * @param valuePrepper function that takes a ASN.1 encoding and decodes it as
 *  a string that is prepared for matching.
 * @returns A function that performs substrings matching on a string-typed value.
 * @function
 * @human
 */
export
function getStringSubstringsMatcher (
    valuePrepper: (value: ASN1Element) => string,
): TypedEquationFunction<AssertedSubstring<string>[]> {
    return function (
        assertion: AssertedSubstring<string>[],
        value: ASN1Element,
        _getEqualityMatcher?: (attributeType: AttributeType) => Matcher | undefined,
        flags: number = 0,
    ): boolean | undefined {
        return matchStringSubstrings(valuePrepper(value), assertion, flags);
    };
}
