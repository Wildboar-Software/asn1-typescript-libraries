# Lightweight Directory Access Protocol (LDAP) in TypeScript

ASN.1 data structures based on the ASN.1 definitions in
[IETF RFC 4511](https://datatracker.ietf.org/doc/html/rfc4511/), which defines
the Lightweight Directory Access Protocol (LDAP).

See the
[documentation](https://github.com/Wildboar-Software/asn1-typescript-libraries/blob/master/docs/all.md)
that applies to this library and others to learn how to use this module.

Includes functions for implementing the LDAP syntaxes defined in
[IETF RFC 4517](https://datatracker.ietf.org/doc/html/rfc4517) and functions
for converting LDAP data structures to strings for transfer over the wire.

## LDAP syntax codecs

Syntax decoders and encoders take a `DescInfo` describing the attribute type or
matching rule, the value, and an optional options object containing schema
lookups. Decoders accept either a string or octets; encoders return octets.
String input is interpreted as UTF-8. Use octets for arbitrary binary values.

The `certificate`, `certificateList`, `certificatePair`, and
`supportedAlgorithm` decoders only parse one complete BER element. They do
not validate the expected ASN.1 schema, signatures, certificate chains, or
trust; use an appropriate certificate validator before making trust decisions.

```typescript
import { syntaxDecoders, syntaxEncoders, type DescInfo } from "@wildboar/ldap";

const desc: DescInfo = { descriptor: "uidNumber" };
const value = syntaxDecoders.integer(desc, "123");
const ldapValue = syntaxEncoders.integer(desc, value);
```

OID syntax values may also be schema descriptors. Supply `resolveOID` to
resolve them case-insensitively; return `undefined` for unknown or ambiguous
names. The generic OID decoder supplies no namespace, so the resolver must
use the caller's schema context when necessary.

```typescript
import { ObjectIdentifier } from "@wildboar/asn1";
import { syntaxDecoders } from "@wildboar/ldap";

const objectClasses = new Map([
  ["person", ObjectIdentifier.fromString("2.5.6.6")],
]);
const value = syntaxDecoders.oid(
  { descriptor: "objectClass" },
  "Person",
  { resolveOID: (name) => objectClasses.get(name.toLowerCase()) },
);
```

The `guide` and `enhancedGuide` decoders resolve descriptors in the
`OBJECT-CLASS` and `ATTRIBUTE` namespaces, which are passed as the second
argument of `resolveOID`. Their encoders emit dotted-decimal object identifiers
unless `nameOID` is supplied.

```typescript
import { ObjectIdentifier } from "@wildboar/asn1";
import { syntaxDecoders, syntaxEncoders } from "@wildboar/ldap";

const schema = new Map([
  ["OBJECT-CLASS:person", ObjectIdentifier.fromString("2.5.6.6")],
  ["ATTRIBUTE:sn", ObjectIdentifier.fromString("2.5.4.4")],
]);
const desc = { descriptor: "enhancedSearchGuide" };
const value = syntaxDecoders.enhancedGuide(
  desc,
  "person#(sn$EQ)#oneLevel",
  { resolveOID: (name, namespace) => schema.get(`${namespace}:${name.toLowerCase()}`) },
);
const ldapValue = syntaxEncoders.enhancedGuide(desc, value); // 2.5.6.6#2.5.4.4$EQ#oneLevel
```

## Protocol validation boundary

Filter serialization and encoding reject cycles and more than 20 nested
composite filters (21 nodes including the leaf). Parsing and BER decoding use
the same default limit; a caller-supplied parser limit may differ.
Unrecognized filter choices and empty initial or final substring components
cannot be represented unambiguously as RFC 4515 text and are rejected.

## Example

```typescript
import { BERElement } from "@wildboar/asn1";
import { _decode_LDAPMessage } from "@wildboar/ldap";

// Handle a request received over TCP.
const el = new BERElement();
el.fromBytes(requestBytes); // Throws if a full LDAPMessage is not received yet.
// The above returns the number of bytes read.
const request = _decode_LDAPMessage(el);
if (request.protocolOp === "bindRequest") {
  const bindRequest = request.protocolOp.bindRequest;
  const namestr = Buffer.from(bindRequest.name).toString("utf8");
  console.log(`Binding as ${namestr}`);
}
```

## ASN.1 Compiler

These libraries were generated entirely or in part by the
[ASN.1 Compilation Service](https://wildboarsoftware.com/asn1-compilation)
offered by [Wildboar Software](https://wildboarsoftware.com). The ASN.1
compiler itself is closed-source and proprietary, but some of the libraries
produced with it are released publicly under the
[MIT license](https://mit-license.org/).

If you would like to see additional ASN.1 libraries in TypeScript or other
programming languages, or if you have any other questions, please contact us at
[contact@wildboarsoftware.com](mailto:contact@wildboarsoftware.com).

## ESM-Only

As of June 12th, 2025, this module is only compiled to ESM. CommonJS will no
longer be supported.
