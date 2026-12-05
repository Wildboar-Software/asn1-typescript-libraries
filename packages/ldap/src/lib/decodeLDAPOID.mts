import { type OBJECT_IDENTIFIER, ObjectIdentifier } from "@wildboar/asn1";
import type { LDAPOID } from "./modules/Lightweight-Directory-Access-Protocol-V3/LDAPOID.ta.mjs";
import bytesToBuffer from "./utils/bytesToBuffer.mjs";

const MAX_SAFE_DECIMAL_ARC_DIGITS = 15; // Every arc with at most 15 digits fits in a safe number.

/** Parse numeric OID text without re-encoding it as octets. */
export
function decodeLDAPOIDText (text: string): OBJECT_IDENTIFIER {
    let arcLength = 0;
    for (let i = 0; i < text.length; i++) {
        if (text[i] === ".") {
            arcLength = 0;
        } else if (++arcLength > MAX_SAFE_DECIMAL_ARC_DIGITS) {
            return ObjectIdentifier.fromStringWithBigArcs(text);
        }
    }
    return ObjectIdentifier.fromString(text);
}

export
function decodeLDAPOID (ldapoid: LDAPOID): OBJECT_IDENTIFIER {
    // Latin-1 preserves each input octet, including high bits, in this snapshot.
    return decodeLDAPOIDText(bytesToBuffer(ldapoid).toString("latin1"));
}

export default decodeLDAPOID;
