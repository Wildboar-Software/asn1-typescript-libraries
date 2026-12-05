---
status: accepted
date: 2026-12-04
decision-makers: Jonathan M. Wilbur
consulted: N/A
informed: N/A
authored-by-ai: false
nav_order: 16
---
# LDAP Syntax Encoder and Decoder APIs

## Context and Problem Statement

Though it is not necessary for use of LDAP in the abstract, LDAP's original
purpose as a simpler interface to X.500 directories necessitates their ability
to translate attribute values, distinguished names, and assertions from string
and string-like syntaxes used in LDAP to the presentation-layer values used by
X.500 directories, and vice versa. For each LDAP syntax, we have to define both
an encoder and a decoder that translates the LDAP syntax to and from these.

## Considered Options

At a bare minimum, each encoder and decoder needs to satisfy an interface like:

```typescript
import type { ASN1Element, OCTET_STRING } from "@wildboar/asn1";

type LDAPSyntaxEncoder = (value: ASN1Element) => OCTET_STRING;
type LDAPSyntaxDecoder = (value: OCTET_STRING) => ASN1Element;
```

There are a few "sub-decisions" related to this API:

- Whether we pass in the attribute type or matching rule, and whether this takes
  the form of the `OBJECT IDENTIFIER`, the `string` descriptor, and what we do
  about options, such as `lang-en` or `binary`.
- Whether LDAP values should be represented as `OCTET_STRING` (`Uint8Array`),
  `string`, or `OCTET_STRING | string`.
- Whether, and how, to pass in functions for resolving object identifiers
  to names and vice versa.
- Whether, and how, to pass in functions for resolving named `INTEGER` values,
  `ENUMERATED` variants, and named bits in `BIT STRING` types.
- Whether the API should take flags of some kind.

## Decision Outcome

Regarding whether or not to pass in attribute types or matching rules, it was
decided to do this for decoding. Decoders might need to know the attribute type
or matching rule they are decoding for so that they can translate `ENUMERATED`
variants and such (although another feature might provide that). There is a less
strong case for doing this with encoders, but we will do this for the sake of
uniformity. It also means that debugging can be more informative. There will be
an object passed in that contains both the `OBJECT IDENTIFIER` (if it can be
resolved), the descriptor (if one is used), and any attribute options (e.g.
`lang-en` or `binary`). Even though options should be unique (or maybe are
_required_ to be), we are going to keep them as arrays; they are often few in
number so the overhead of populating a `Set` may be quite high.

Regarding the decision on how to represent LDAP values, they will be represented
as `OCTET_STRING | string` when passed in as a parameter, but always encoded to
an `OCTET_STRING`. The reason for `OCTET_STRING` being the sole LDAP-encoded
type is simply that `OCTET_STRING` is the correct ASN.1 type for it. When
decoding, however, some subsets of LDAP values may have to be decoded as LDAP
values of their own. Consider the `NameAndOptionalUID` syntax: it contains a
distinguished name and every distinguished value of it has to be decoded
according to its LDAP syntax. If we first parsed this data structure to a
string, then needed to parse subsets of it according to yet further LDAP syntaxes,
we would have to re-encode the substrings into `Uint8Array` just to pass it in
to the LDAP decoder function. If the LDAP decoder function already takes a
string, there is no such overhead incurred.

When parsing / decoding LDAP values, we need to be able to resolve object
identifiers from their names. This actually MUST be namespaced. Per
[IETF RFC 4512](https://www.rfc-editor.org/info/rfc4512/), §6.2 explicitly
requires implementations to accommodate descriptor collisions between different
kinds of schema elements. Therefore, a simple OID-to-name function is not
enough: it needs to also take a "namespace" parameter to isolate results to
schema elements of a particular type, such as algorithm identifiers, attribute
types, certificate policies, security categories, etc. This namespace parameter
will be an information object class name of the thing sought, such as
`ATTRIBUTE` or `OBJECT-CLASS`. Typescript provides the `Uppercase` intrinsic
where we can at least enforce uppercasing of these strings at compile time.

Also, when parsing / decoding LDAP values, we need to be able to resolve
`ENUMERATED` variants, named `INTEGER` values, and named bits from a
`BIT STRING` to their numerical values. I propose a separate function that takes
a type name, a number name, and returns a `number`. I think returning a `bigint`
from this function is a little heavy-handed.

When parsing / decoding LDAP values, we also need to be able to resolve
attribute types to the corresponding LDAP syntax (and hence, decoders) of
their values, so we can parse LDAP distinguished names (and possibly other
things). So we'll need a function that takes an attribute type and returns an
LDAP decoder.

We will group all of these "lookup" functions into a single `options` object.
The encoder will take an `options` object that is essentially the reverse of
this, but it is generally advised to encode values in a self-describing way.

The decoder and encoder will both simply throw an error if they fail.

Decoders MUST NOT mutate the input `Uint8Array` (`OCTET_STRING`). Encoders MUST
produce a `Uint8Array` (`OCTET_STRING`) that is an owned reference; in other
words, the value returned is owned by the caller and MUST be able to be mutated
without affecting the inputs; usually this means copying entire buffers,
unfortunately.

That said, the type signatures for these will look like this:

```typescript
import type { ASN1Element, OBJECT_IDENTIFIER, OCTET_STRING } from "@wildboar/asn1";

type InfoObjectClassName = Uppercase<string>;

interface DescInfo {
    readonly oid?: OBJECT_IDENTIFIER;
    readonly descriptor?: string;
    readonly options?: Lowercase<string>[];
};

interface LDAPSyntaxDecoderOptions {
    resolveOID?: (name: string, namespace?: InfoObjectClassName) => OBJECT_IDENTIFIER | undefined,
    resolveNamedNumber?: (typeName: string, numName: string) => number | undefined,
    getAttributeDecoder?: (attrDesc: DescInfo) => LDAPSyntaxDecoder | undefined,
};

interface LDAPSyntaxEncoderOptions {
    nameOID?: (oid: OBJECT_IDENTIFIER) => string | undefined,
    nameNumber?: (typeName: string, num: number) => string | undefined,
    getAttributeEncoder?: (attrDesc: DescInfo) => LDAPSyntaxEncoder | undefined,
};

type LDAPSyntaxDecoder = (
    desc: DescInfo,
    value: OCTET_STRING | string,
    options: LDAPSyntaxDecoderOptions = {},
) => ASN1Element;

type LDAPSyntaxEncoder = (
    desc: DescInfo,
    value: ASN1Element,
    options: LDAPSyntaxEncoderOptions = {},
) => OCTET_STRING;
```
