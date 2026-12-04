---
status: accepted
date: 2026-12-03
decision-makers: Jonathan M. Wilbur
consulted: N/A
informed: N/A
authored-by-ai: false
nav_order: 15
---
# Unicode Version for String Preparation of Directory Strings

I don't know that much about Unicode, so understand what I am about to write is
liable to being somewhat incorrect or imprecise in my choice of words.

## Context and Problem Statement

ITU-T Recommendation X.520 specifically requires adherence to
[IETF RFC 3454](https://datatracker.ietf.org/doc/html/rfc3454) for case-folding,
which, in turn, requires the use of Unicode version 3.2.0 exactly. However, this
RFC has been obsoleted by newer versions that aren't tied to any specific
version of Unicode and basically describe a general framework for
implementations to define their own "profiles" for case folding. Newer Unicode
versions do add support for more case foldings or mappings, and many more new
characters.

## Considered Options

The choice here is between Unicode 3.2 and therefore adhering strictly to what
the specification requires, or using whatever the newest version of Unicode is
and presumably having a bigger character repertoire and better comparison of
strings that are _basically_ the same according to human intuition.

I was also somewhat concerned about the possibility of users being able to
"hide" directory strings in the directory by using characters that do not map as
expected. If a user, for example, used Fraktur characters (and if Fraktur isn't
mapped or case-folded like other characters), they could insert a string in
Fraktur such as "hello" in the directory that would not turn up in a search if
the search used a normal ASCII "hello" as the asserted value.

## Decision Outcome

Unicode 3.2, because:

- It complies with the specification (ITU-T Recommendation X.520)
- Not only does the specification require Unicode 3.2.0, but it also requires
  directories to prohibit characters that are unmapped! That very forcefully
  prohibits forward compatibility with newer Unicode versions.
- Directory names are part of object identity. We cannot have a more modern
  implementation thinking that two DNs are duplicate while an older version
  thinks they are distinct.
- Unicode 3.2 is still explicitly required by
  [IETF RFC 5280](https://www.rfc-editor.org/info/rfc5280/) for X.509 PKI, even
  despite the updates for internationalization.
- The Unicode 3.2.0 NPM package is 5.7 kB when minified, whereas Unicode 18.0.0
  is 15.1 kB when minified: about three times larger! The difference is two
  times when both are compressed with gzip. So there is a small size advantage,
  but it's really small, considering that `asn1-ts` is 108.5 kB when minified.

An update to Unicode 18.0.0 won't really fix my problem with un-searchable
strings, because there are still plenty of identical-looking characters that are
_not_ mapped to the same thing, such as the Cyrillic A and an ASCII A. Using
newer versions would allow some strings that are _intuitively_ the same to
match, but at the expense of names in PKI and PMI not matching and directory
entries appearing to be duplicate spuriously. Note that CPython suffered a
(fairly mild) vulnerability CVE-2026-17084 from accidentally using mismatching
Unicode versions.

I confirmed that there are existing implementations in other modern languages,
such as Rust or Go that specifically use Unicode 3.2.0, so it seems like there
is not a huge risk of this becoming some cryptic version of Unicode. IDNA 2003
specifically uses version 3.2.0, so there's value in this version in particular,
although IDNA 2003 was obsoleted by IDNA 2008, which uses some newer version.

According to ChatGPT, Unicode does not maintain older releases, so there will
probably never be a version 3.3 or 3.2.1 to consider upgrading to.
