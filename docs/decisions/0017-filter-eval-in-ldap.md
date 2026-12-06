---
status: accepted
date: 2026-12-06
decision-makers: Jonathan M. Wilbur
consulted: N/A
informed: N/A
authored-by-ai: false
nav_order: 17
---
# Filter Evaluation in the LDAP Package

## Context and Problem Statement

The `@wildboar/ldap` package currently provides an `evaluateFilter` function
that--as its name implies--evaluates a filter against an entry. This function
is not used by Meerkat DSA, and looking at the dependents of this package in
NPM, it appears that nobody except me uses it.

A recent AI review of this function turned up eight very serious bugs in
`evaluateFilter` that, taken together, will require nearly re-writing the
function entirely to fix.

Here is a summary of the current known bugs:

1. Substring filtering checks the asserted type instead of the actual
   attribute's permissions
2. Ordering comparisons are reversed relative to the public matcher contract
3. Substring matching ignores sequence order and permits overlapping matches
4. Missing decoders and unknown substring alternatives become FALSE instead of
   Undefined
5. Missing equality matching rules are silently replaced with invented semantics
6. Extensible matching never checks matching-rule applicability to candidate
   attribute types
7. Approximate matching does not fall back to the registered equality rule
8. Non-extensible matching conflates assertion syntax with attribute-value
   syntax

Bugs 1, 2, 4, 5, 6, and 7 should be easy to fix, but 3 and 8 would require
changes to almost every line of code related to filter evaluation; I know
because I had AI fix issue 8, and its proposed fix was huge, and I fixed issue 3
in the `@wildboar/x500` package which also has an `evaluateFilter` (which is far
more complicated). Fixing issue 3 means that the matchers used by
`evaluateFilter` have to take filter item substrings as described
[here](./0004-unified-matching-rules-type.md#substrings-matchers).

In addition to the above, the `evaluateFilter` function in `@wildboar/ldap` does
not support the `matchedValuesOnly` control. Much of the extra functionality
that `@wildboar/x500`'s implementation adds is not applicable to LDAP (e.g.
compound entries, contexts, overspecified filter, etc.). LDAP's `evaluateFilter`

## Considered Options

Broadly speaking, the two options are:

1. Discard `evaluateFilter` and related code entirely
2. Fix the bugs and shortcomings of `evaluateFilter` and related code

Option 1 is pretty self-explanatory. Meerkat DSA does not use the
`@wildboar/ldap` implementation of `evaluateFilter` (it translates the LDAP
request to an X.500 DAP request and processes it with `@wildboar/x500`'s
implementation as though it were a DAP request). Nobody else seems to use this
package. This package's `evaluateFilter` is deeply broken. So there's already a
good case for just getting rid of it.

The other option introduces a huge dilemma: how are LDAP values matched?

The current implementation translates LDAP values into presentation-layer values
(`ASN1Element` from `asn1-ts` or `@wildboar/asn1` on [jsr.io](https://jsr.io)),
then uses simple one-to-one matcher functions that take two such values and
return a `boolean` indicating a match or not.

This one-to-one matching using two `ASN1Element`s is already problematic in its
own right: for one, most attribute types are multi-valued, and so there would be
a huge efficiency gain if the assertion could be decoded once and re-used in
evaluating all values of that attribute. Two, LDAP values are already
represented as `OCTET STRING` encodings (usually UTF-8 strings are encapsulated
in these `OCTET STRING`s), so translating them to `ASN1Element` incurs a
seemingly unnecessary overhead.

It would seem like a trivial fix to make matchers take the `OCTET_STRING`
(which, in the ASN.1 package, is an alias to `Uint8Array`) directly, and many
matching rules would, in fact, be easier to implement. But this would require
the re-implementation of all matching rules I already implemented in
`@wildboar/x500` entirely. Looking at the
[IANA LDAP Registry](https://www.iana.org/assignments/ldap-parameters), it
appears that there are at least 49 matching rules I would have to support, and
full X.500 has many more matching rules that _could_ be supported.

## Decision Outcome

If talking it through hasn't made it obvious yet: I am simply going to discard
this code. I am already looking at a full re-write, and this is code that I
have no plans to use myself.

I can always change my mind and re-introduce it later, and if I do so, here is
some advice to my future self:

1. I think the matchers should take `Uint8Array` to represent LDAP values. An
   LDAP package should make no assumption that its values are to be translated
   to an X.500 directory attribute values / presentation values, even though
   LDAP was originally intended to be a light gateway to X.500 directory
   services. Indeed, most LDAP implementations now store and perform operations
   directly on octet strings as though full X.500 directories never existed.
2. Matchers should not use `(a, b)` signatures: they take an assertion and an
   attribute. The assertion MAY have the same syntax as the values, but MAY not
   as well. Evaluation SHOULD take place over entire attributes at a time to
   amortize any costs of decoding the assertion. See
   [this decision](./0005-match-against-attributes.md).
3. Matchers need to return `UNDEFINED` in some cases (such as malformed
   values).
4. Matchers also need to take `SubstringFilter.substrings` and substrings
   matching rules need to implement translation (if only conceptual) of these
   substrings into a value of the matching rule's assertion syntax as described
   in
   [IETF RFC 4511, Section 4.5.1.7.2](https://www.rfc-editor.org/info/rfc4511/#section-4.5.1.7.2).
   Then the substring matching rule evaluates this assertion against the stored
   value just like an equality matching rule would.
5. `evaluateFilter` will need to track values that matched to provide
   `matchedValuesOnly` support. In the `@wildboar/x500` implementation, filter
   evaluation takes an attribute as a parameter and pushes matched values to it
   if supplied, which seems like a logical approach.
