# X.509 / PKIX General Names

This package is for the X.509 `GeneralName` type and the things you do with one:
compare it, use it as a map key, print it, and turn it into JSON. It is ESM-only
and published both on [npmjs.com](https://www.npmjs.com/) and [jsr.io](https://jsr.io/).
It depends on `@wildboar/asn1`, `@wildboar/dn`, `@wildboar/or-address`, and
`@wildboar/teletex`.

`GeneralName` is the name form used by subject alternative names, issuer
alternative names, and name constraints. The definitions this package follows
are ITU-T X.509 and [IETF RFC 5280](https://www.rfc-editor.org/rfc/rfc5280).
An `iPAddress` is either one address (section 4.2.1.6: 4 octets for IPv4, 16
for IPv6, displayed per [RFC 5952](https://www.rfc-editor.org/rfc/rfc5952)) or
a name-constraint range (section 4.2.1.10: 8 octets for IPv4, 32 for IPv6, the
address followed by a mask, in the style of
[RFC 4632](https://www.rfc-editor.org/rfc/rfc4632)). An X.400 address is printed
with `ORAddress.toString()`, which is the form in
[RFC 1685](https://www.rfc-editor.org/rfc/rfc1685).

`GeneralName` is a `CHOICE`, so the operations are functions. `EDIPartyName` is a
class, and the same operations are methods on it. `GeneralNames` is an array of
`GeneralName`: this package only encodes and decodes it. Anything else is
`names.map(generalNameToString)` or the same idea.

For a `GeneralName` the package provides:

- `generalNameToString` and `generalNameFromString`
- `generalNameToASN1String` (textual ASN.1 value notation)
- `generalNameToJSON`, `generalNameFromJSON`, `generalNameToJER`, and `generalNameFromJER`
- `compareGeneralName` for one-to-one comparison
- `generalNameToKey` for a efficient many-to-many comparison, deduplication,
  or usage in a `Map`
- `getGeneralNameEncodedLength`, the definite BER length without encoding
  (an X.400 address is the exception: it is encoded, because
  `@wildboar/or-address` has no length calculator)
- `_encode_GeneralName` and `_decode_GeneralName`
- `GeneralNameTrie`, a prefix trie of DNS names, directory names, and object
  identifiers

For DNS names, the trie strips a leading `*.`: `*.example.com` and
`example.com` use the same node, which applies to the base and all descendants.
A lone `*` denotes the DNS root. This is not TLS wildcard identity matching.
The optional second constructor argument supplies input budgets, for example
`new GeneralNameTrie(undefined, { maxDNSCodeUnits: 512, maxRDNs: 100, maxATAVs: 200, maxOIDBytes: 1024 })`.
Each budget defaults to 255. The DNS limit counts input UTF-16 code units before
IDN conversion, not encoded DNS octets, so some longer Unicode inputs require a
higher limit. The ATAV budget applies to the whole DN, not each RDN. These
budgets do not bound the size of individual ATAV values; validate
untrusted input separately.

`generalNameFromString` is a best effort, not an inverse of
`generalNameToString`. It accepts `rfc822Name`, `dNSName`,
`uniformResourceIdentifier`, `iPAddress` (including a prefix such as
`192.0.2.0/24`), `registeredID`, `directoryName` (an RFC 4514 name), and
`x400Address`, and `otherName:type:value` for `UPN`, `XMPPAddr`, `SRVName`,
`NAIRealm`, `SmtpUTF8Mailbox`, `AcpNodeName`, `BundleEID`, `MACAddress`, and
`HardwareModuleName:{ hwType:oid, hwSerialNum:hex }`. The alternative name
and the `otherName` type name are matched without regard to case.
Other-name text containing control characters, quotes or backslashes is
JSON-quoted for display and can be parsed back in that form. Unknown or
malformed values use a bounded hexadecimal diagnostic preview.
`ediPartyName`, `PermanentIdentifier`, `SIM`, an unknown alternative, and a
malformed value throw `SyntaxError`. A malformed `registeredID`, or a
`HardwareModuleName` `hwType` that is not a valid object identifier, throws
the `Error` from `ObjectIdentifier.fromStringWithBigArcs`. Translated parser
errors are retained as the `SyntaxError`'s `cause`.

For valid names, `generalNameFromJSON` reverses `generalNameToJSON`, except for
an X.400 address whose JSON has a non-empty `extension-attributes`.
`ORAddress.toJSON()` does not keep those values, so this throws `SyntaxError`
instead of dropping them. In JER, supported `otherName` values use their ASN.1
schemas, while unsupported open values are
marked with `_diagnosticBER`. X.400 output remains diagnostic rather than
guaranteed JER. Expected OID and ASN.1 parsing errors for malformed JSON are
reported as `SyntaxError`; translated errors are retained as the `cause`.

`generalNameToJER` uses hexadecimal for octets by default. To use base64, pass
`{ octetStringEncoding: "base64" }` to both it and `generalNameFromJER`:

```typescript
const options = { octetStringEncoding: "base64" } as const;
const jer = generalNameToJER(name, options);
const restored = generalNameFromJER(jer, options);
```

Base64 corresponds to a JER `BASE64` encoding instruction, not the default for
these ASN.1 types. Parsing requires canonical padded base64 and cannot infer the
encoding. The option covers IP addresses, supported otherName octets and EDI
Teletex strings. Diagnostic BER, directory names and X.400 output are unchanged;
`generalNameFromJER` rejects those diagnostic alternatives.

Comparison follows RFC 5280. The local-part of an email address is exact and
the domain is case-insensitive. A DNS name is case-insensitive. A URI's scheme
and host are case-insensitive and the rest is exact, so a `mailto:` URI (which
has no host) only ignores case in the scheme. An `iPAddress` is compared as
bytes, including the 8- and 32-octet range form. Directory-name keys use the
`@wildboar/dn` heuristic by default; they need not agree with
`compareGeneralName`, even without a custom equality matcher. X.400 addresses
use O/R-address matching in both directions. Alternative-repertoire matches can
be non-transitive, so `generalNameToKey` retains a DER-based X.400 key that does
not reproduce this comparison. Key-based callers, including unordered X.500
name and distribution-point comparisons, do not use semantic X.400 matching.

For an `XmppAddr` otherName, comparison and keys use X.520 `prepString` with
case folding for the localpart, guarded runtime IDNA conversion for the
domainpart, and `prepString` without case folding for the resourcepart.
The domain is normalized to lowercase A-labels without a trailing root dot.
Unsafe URL syntax, unconvertible domains, and default-ignorable characters
other than context-checked join controls are rejected. This is an approximation,
not full XMPP address preparation.
Malformed or unpreparable XmppAddr values do not compare equal, and key
generation throws `SyntaxError`. Rebuild any persisted XmppAddr keys after
upgrading. Other otherName types, except the types described below, still use
opaque ASN.1 value comparison.

`UPN` values compare as decoded strings exactly,
without case folding or other normalization. Their string contents are not
validated, and the decoder can replace malformed input. Rebuild persisted UPN
keys after upgrading.

`BundleEID` comparison and keys use the same approximate URI normalization as
`uniformResourceIdentifier`, plus RFC 9758's equivalent `ipn` forms. Different
URI schemes remain distinct, including the `dtn` and `ipn` null EIDs. WHATWG
URL normalization can merge distinct inputs; it does not implement all possible
scheme-specific rules. This does not validate the EID, establish that it is a
node ID, or perform certificate authentication. Rebuild persisted BundleEID
keys after upgrading.

`AcpNodeName` comparison and keys fold ASCII case in the ACP address, routing
subdomain and domain. Extensions compare exactly. RFC 8994 does not define
equality for the whole name, so this is a component-wise policy, not an ACP
domain-membership or certificate-trust check. It does not validate the name's
syntax. Rebuild persisted AcpNodeName keys after upgrading.

`HardwareModuleName` compares its hardware-type OID and serial octets. `SIM`
compares its hash algorithm, random value and PEPSI octets; SHA-1 and SHA-2
algorithm identifiers specified in RFC 4055 treat absent and NULL parameters
as equivalent. Other algorithm parameters use ASN.1 element comparison.
Matching SIM values does not verify the protected identity.

`MACAddress` values compare octet-for-octet. This also compares constraint
encodings exactly; it does not perform MAC name-constraint matching or validate
certificate profiles. Rebuild persisted keys for these three forms after upgrading.
String conversion prints colon-separated octets and accepts colon-separated,
hyphen-separated or unseparated hex for 6, 8, 12 or 16 octets.

The X.402 `mta-name` otherName has schema-based JSON and JER output. JSON can
be read back, but its structured form does not preserve the original BER
encoding. Its schema-based JER can also be read with `generalNameFromJER`.
Comparison and keys normalize the domain components using `@wildboar/or-address`
and compare the MTA name exactly. This is a partial policy: X.402 does not define
complete equality for the entire name, and DCC-to-country mappings are
approximate. Rebuild persisted `mta-name` keys after upgrading.

`NAIRealm` values compare as decoded text without case folding or IDNA conversion;
`compareGeneralName` and keys treat `*` literally. For valid NAI realms, this is
byte-exact. The ASN.1 decoder can replace malformed UTF-8; callers must validate
the encoding and realm syntax separately. Rebuild persisted NAIRealm keys after
upgrading.

Two valid UTF-8 `SmtpUTF8Mailbox` values compare octet for octet, without case
folding or Unicode normalization. The decoder can replace malformed UTF-8;
callers must validate encoding, mailbox syntax and certificate profiles. To
also compare one against an `rfc822Name`, opt in:

```typescript
compareGeneralName(left, right, { matchSmtpUTF8MailboxToRfc822Name: true });
```

The opt-in compares the localpart exactly without validating its syntax, and
compares DNS domains using guarded runtime IDNA conversion. It applies mappings
and does not enforce RFC 8398's domain constraints or fully validate IDNA2008;
callers must validate certificate profiles separately. Address literals are not
supported, and this comparison does not evaluate name constraints. RFC 8398
requires an SmtpUTF8Mailbox in a subjectAltName to have a non-ASCII localpart.
For cross-form keys, pass the same option to `generalNameToKey`. Such keys can
also merge distinct same-form mailbox values whose domains normalize alike.
Rebuild persisted keys after changing key options or upgrading.

`SRVName` comparison and keys are ASCII case-insensitive and otherwise exact.
Names have `_service.domain` form with no `_protocol` component; service-only
and domain-only name-constraint forms are also accepted for equality. Domain
names must already be ASCII (IDNs as A-labels). Invalid values do not match and
cannot be keyed. This does not evaluate name-constraint membership or verify
that a service name is registered. Rebuild persisted SRVName keys after upgrading.

`PermanentIdentifier` follows RFC 4043. If the assigner or identifier is
absent, pass certificate names for each operand:

```typescript
compareGeneralName(left, right, {
    permanentIdentifier: {
        left: { issuer: leftIssuer, subject: leftSubject },
        right: { issuer: rightIssuer, subject: rightSubject },
    },
});
```

Names use X.500 order (root RDN first). Missing context, an absent or ambiguous
deepest subject `serialNumber`, and differing assigner-presence cases do not
match. Explicit identifiers compare decoded code points exactly; callers must
validate UTF-8 because the decoder can replace malformed input. Two subject
serial numbers use case-ignore preparation. For a mixed explicit/subject-serial pair,
this implementation compares the values exactly; RFC 4043 does not specify
that mixed case. Issuer DNs use `compareName` and its heuristic fallback
unless a directory-attribute matcher is supplied as the third argument and the
options as the fourth. Matching issuer DNs alone does not prove the certificates
have the same issuing CA; callers must perform appropriate trust/path checks.
`generalNameToKey` only supports PermanentIdentifiers with both fields explicit;
context-dependent cases require pairwise comparison and throw `SyntaxError`
when keyed. Rebuild any persisted PermanentIdentifier keys after upgrading.

For schema-aware directory-name keys, pass a `StringifyAttributeTypeAndValue`
callback to `generalNameToKey` or the `GeneralNameTrie` constructor. It returns
the complete, escaped attribute-type-and-value key, consistent with the
intended equality rule. Returning `undefined` uses the DN heuristic for that
attribute. A trie's callback and its results must remain stable for its
lifetime. Trie RDN keys are escaped so they may contain U+001F and backslashes.
When mapping names in TypeScript, use `names.map((name) => generalNameToKey(name))`;
the optional second parameter is not an array index.

## OTHER-NAME support

The columns refer to `generalNameToString` / `generalNameFromString`,
`compareGeneralName`, `generalNameToKey`, `generalNameToJSON` /
`generalNameFromJSON`, and `generalNameToJER` / `generalNameFromJER`.
“Key” means a comparison key, not a cryptographic hash. Entries describe
supported, well-formed values; **Partial** is explained below.

| OTHER-NAME | OID | Specification | Print | Parse | Compare | Key | To JSON | From JSON | To JER | From JER |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| UPN | `1.3.6.1.4.1.311.20.2.3` | [MS-WCCE §2.2.2.7.5](https://learn.microsoft.com/en-us/openspecs/windows_protocols/ms-wcce/ea9ef420-4cbf-44bc-b093-c4175139f90f) | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| PermanentIdentifier | `1.3.6.1.5.5.7.8.3` | [RFC 4043](https://www.rfc-editor.org/rfc/rfc4043#section-2) | Yes | No | Partial¹ | Partial¹ | Yes | Yes | Yes | Yes |
| HardwareModuleName | `1.3.6.1.5.5.7.8.4` | [RFC 4108](https://www.rfc-editor.org/rfc/rfc4108#section-5) | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| XmppAddr | `1.3.6.1.5.5.7.8.5` | [RFC 6120](https://www.rfc-editor.org/rfc/rfc6120#section-13.7.1.4) | Yes | Yes | Partial² | Partial² | Yes | Yes | Yes | Yes |
| SIM | `1.3.6.1.5.5.7.8.6` | [RFC 4683](https://www.rfc-editor.org/rfc/rfc4683#section-5.1) | Partial³ | No | Yes³ | Yes³ | Yes | Yes | Partial³ | Partial³ |
| SRVName | `1.3.6.1.5.5.7.8.7` | [RFC 4985](https://www.rfc-editor.org/rfc/rfc4985) | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| NAIRealm | `1.3.6.1.5.5.7.8.8` | [RFC 7585](https://www.rfc-editor.org/rfc/rfc7585#section-2.2) | Yes | Yes | Yes⁴ | Yes⁴ | Yes | Yes | Yes | Yes |
| SmtpUTF8Mailbox | `1.3.6.1.5.5.7.8.9` | [RFC 8398](https://www.rfc-editor.org/rfc/rfc8398) | Yes | Yes | Yes⁵ | Yes⁵ | Yes | Yes | Yes | Yes |
| AcpNodeName | `1.3.6.1.5.5.7.8.10` | [RFC 8994](https://www.rfc-editor.org/rfc/rfc8994#section-6.2.2) | Yes | Yes | Partial⁶ | Partial⁶ | Yes | Yes | Yes | Yes |
| BundleEID | `1.3.6.1.5.5.7.8.11` | [RFC 9174](https://www.rfc-editor.org/rfc/rfc9174#section-4.4.2.1), [RFC 9758](https://www.rfc-editor.org/rfc/rfc9758) | Yes | Yes | Partial⁶ | Partial⁶ | Yes | Yes | Yes | Yes |
| MACAddress | `1.3.6.1.5.5.7.8.12` | [RFC 10031](https://www.rfc-editor.org/rfc/rfc10031#section-3) | Yes | Yes | Yes⁷ | Yes⁷ | Yes | Yes | Yes | Yes |
| mta-name | `2.6.5.6.0` | [ITU-T X.402](https://www.itu.int/rec/T-REC-X.402-199906-I/en), Annex A.5.1 | Diagnostic | No | Partial⁶ | Partial⁶ | Yes | Yes | Yes | Yes |

1. PermanentIdentifier comparison may require issuer or subject context. Keys
   require both fields to be explicit; mixed identifier sources use a
   conservative exact comparison.
2. XmppAddr uses an approximation of XMPP preparation, not complete XMPP or
   IDNA validation.
3. SIM printing and JER support only absent or NULL algorithm parameters;
   other parameters are diagnostic. Comparing SIM values does not verify the
   protected identity.
4. NAIRealm equality and keys treat `*` literally; directional wildcard
   identity matching is not implemented.
5. Matching `SmtpUTF8Mailbox` against `rfc822Name` is opt-in. With the
   corresponding key option enabled, keys can merge distinct same-form values.
6. AcpNodeName and mta-name use documented component-wise policies;
   BundleEID uses approximate URI normalization. See the details above.
7. MACAddress equality is octet-exact; name-constraint membership is not
   implemented.

For JSON, open values generally use reversible `#`-prefixed BER; mta-name
also has structured JSON. JER cells mean schema-based output and parsing;
malformed or unsupported open values may instead produce a diagnostic that
`generalNameFromJER` cannot parse. Unknown OTHER-NAME types use opaque ASN.1
comparison and keys, BER-based JSON, and diagnostic string/JER output.
`generalNameToASN1String` provides generic element notation for otherNames, not
form-specific printing or parsing. None of these operations establishes
certificate trust.

## Showcase

The output of each statement is shown in the trailing comments.

```typescript
import { External, ObjectIdentifier } from "@wildboar/asn1";
import { BER, DER, _encodeUTF8String } from "@wildboar/asn1/functional";
import { BuiltInStandardAttributes, ORAddress } from "@wildboar/or-address";
import {
    EDIPartyName,
    GeneralNameTrie,
    _encode_GeneralName,
    compareGeneralName,
    generalNameFromJSON,
    generalNameFromString,
    generalNameToASN1String,
    generalNameToJSON,
    generalNameToJER,
    generalNameToKey,
    generalNameToString,
    getGeneralNameEncodedLength,
} from "@wildboar/gn";

const email = generalNameFromString("rfc822Name:User@Example.COM");
console.log(generalNameToString(email));
// rfc822Name:User@Example.COM
console.log(generalNameToKey(email));
// rfc822Name:User@example.com
console.log(compareGeneralName(email, generalNameFromString("rfc822Name:User@example.com")));
// true

const dns = generalNameFromString("dNSName:www.Example.COM");
console.log(generalNameToKey(dns));
// dNSName:www.example.com

const uri = generalNameFromString("uniformResourceIdentifier:HTTPS://User@Example.com:443/Path");
console.log(generalNameToKey(uri));
// uniformResourceIdentifier:https://User@example.com:443/Path

// RFC 5280's class-C name constraint: the octets C0 00 02 00 FF FF FF 00.
const ip = generalNameFromString("iPAddress:192.0.2.0/24");
console.log(generalNameToString(ip));
// iPAddress:192.0.2.0/24
console.log(generalNameToASN1String(ip));
// iPAddress : 'C0000200FFFFFF00'H
console.log(JSON.stringify(generalNameToJSON(ip)));
// {"iPAddress":"c0000200ffffff00"}

const directory = generalNameFromString("directoryName:CN=Bob,C=US");
console.log(generalNameToString(directory));
// directoryName:cn=Bob,c=US
console.log(generalNameToASN1String(directory));
// directoryName : rdnSequence : { { { type { 2 5 4 3 }, value "Bob" } }, { { type { 2 5 4 6 }, value "US" } } }
console.log(generalNameToString(generalNameFromJSON(generalNameToJSON(directory))));
// directoryName:cn=Bob,c=US

console.log(compareGeneralName(
    { ediPartyName: new EDIPartyName(undefined, { printableString: "Acme" }) },
    { ediPartyName: new EDIPartyName(undefined, { uTF8String: "acme" }) },
));
// true

const x400 = {
    x400Address: new ORAddress(new BuiltInStandardAttributes(
        undefined, undefined, undefined, undefined, undefined, "Wildboar",
    )),
};
console.log(generalNameToString(x400));
// x400Address:O=Wildboar
console.log(JSON.stringify(generalNameToJSON(x400)));
// {"x400Address":{"built-in-standard-attributes":{"organization-name":"Wildboar"}}}
console.log(generalNameToString(generalNameFromJSON(generalNameToJSON(x400))));
// x400Address:O=Wildboar

const upn = {
    otherName: new External(
        ObjectIdentifier.fromString("1.3.6.1.4.1.311.20.2.3"),
        undefined,
        undefined,
        _encodeUTF8String("user@example.com", BER),
    ),
};
console.log(generalNameToString(upn));
// otherName:UPN:user@example.com
console.log(JSON.stringify(generalNameToJER(upn)));
// {"otherName":{"type-id":"1.3.6.1.4.1.311.20.2.3","value":"user@example.com"}}

console.log(getGeneralNameEncodedLength(email));
// 18
console.log(_encode_GeneralName(email, DER).toBytes().length);
// 18

const trie = new GeneralNameTrie<string>();
trie.setValue({ dNSName: "example.com" }, "zone");
trie.setValue({ dNSName: "www.example.com" }, "host");
console.log(JSON.stringify(Array.from(trie.descendValues({ dNSName: "www.example.com" }))));
// ["zone","host"]
```

## AI Usage Statement

This package was mostly written by AI: specifically Grok 4.7 in the Cursor IDE.
Planning was done by Claude Opus 5.5 in the Cursor IDE.
All of the code was carefully reviewed and critiqued by a real human.
