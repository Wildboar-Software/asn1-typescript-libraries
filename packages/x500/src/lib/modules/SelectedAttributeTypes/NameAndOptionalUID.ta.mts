/* eslint-disable */
import {
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type OPTIONAL,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type DistinguishedName,
    _decode_DistinguishedName,
    _encode_DistinguishedName,
} from "../InformationFramework/DistinguishedName.ta.mjs";
import {
    type UniqueIdentifier,
    _decode_UniqueIdentifier,
    _encode_UniqueIdentifier,
} from "../SelectedAttributeTypes/UniqueIdentifier.ta.mjs";
import {
    rdnSequenceToJSON,
    type RDNSequenceJSON,
} from "@wildboar/dn";
import { bitStringToJSON, type BitStringJSON } from "../../json.mjs";
import {
    ldapSyntaxStringToElement,
    ldapSyntaxValueToString,
} from "../../ldapSyntaxString.mjs";
import {
    syntaxDecoders,
    syntaxEncoders,
    type LDAPSyntaxDecoderOptions,
    type LDAPSyntaxEncoderOptions,
} from "@wildboar/ldap";

/**
 * JSON Encoding Rules encoding of {@link NameAndOptionalUID}.
 */
export type NameAndOptionalUIDJSON = {
    dn: RDNSequenceJSON;
    uid?: BitStringJSON;
};
/**
 * @summary NameAndOptionalUID
 * @description
 *
 * `uniqueMemberMatch`: `dn` via distinguishedNameMatch. Stored `uid` may
 * be absent (then ignored) and still match; if present, bitStringMatch vs
 * presented `uid`.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * NameAndOptionalUID ::= SEQUENCE {
 *   dn   DistinguishedName,
 *   uid  UniqueIdentifier OPTIONAL,
 *   ... }
 * ```
 *
 */
export class NameAndOptionalUID {
    /**
     * @summary `dn`.
     * @description
     *
     * Compared with distinguishedNameMatch.
     *
     * @public
     * @readonly
     */
    public readonly dn: DistinguishedName;
    /**
     * @summary `uid`.
     * @description
     *
     * Optional. Absent stored `uid` still matches uniqueMemberMatch; if
     * present, bitStringMatch (no NamedBitList ⇒ trailing zeros count).
     *
     * @public
     * @readonly
     */
    public readonly uid?: OPTIONAL<UniqueIdentifier>;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        dn: DistinguishedName,
        uid?: OPTIONAL<UniqueIdentifier>,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.dn = dn;
        this.uid = uid;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a NameAndOptionalUID
     * @description
     *
     * This takes an `object` and converts it to a `NameAndOptionalUID`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `NameAndOptionalUID`.
     * @returns {NameAndOptionalUID}
     */
    public static _from_object(
        _o: { [_K in keyof NameAndOptionalUID]: NameAndOptionalUID[_K] }
    ): NameAndOptionalUID {
        return new NameAndOptionalUID(
            _o.dn,
            _o.uid,
            _o._unrecognizedExtensionsList
        );
    }

    /**
     * @summary RFC 4517 Name And Optional UID LDAP syntax
     * @description
     *
     * The distinguished name uses RFC 4514 order. When `uid` is
     * present, `#` and an RFC 4517 bit string are appended.
     * Unrecognized extensions cannot be represented and cause an
     * error.
     *
     * @returns The name, optionally with a unique identifier
     * @function
     * @public
     */
    public toString(): string {
        return this.toLdapString();
    }

    /**
     * @summary RFC 4517 Name And Optional UID LDAP syntax, with optional schema lookups
     * @description
     *
     * Same encoding as {@link NameAndOptionalUID.toString}. Options are
     * forwarded to the LDAP codec so distinguished-name attribute types
     * and values can use schema lookups.
     *
     * @param options Optional schema lookups for the LDAP encoder.
     * @returns The name, optionally with a unique identifier
     * @function
     * @public
     */
    public toLdapString(options?: LDAPSyntaxEncoderOptions): string {
        return ldapSyntaxValueToString(
            syntaxEncoders.nameAndOptionalUID,
            _encode_NameAndOptionalUID(this, $.DER),
            options,
        );
    }

    /**
     * @summary Parse an RFC 4517 Name and Optional UID string
     * @description
     *
     * Uses the LDAP Name and Optional UID decoder from
     * `@wildboar/ldap`. Distinguished names use RFC 4514 order.
     *
     * @param value The LDAP name and optional UID.
     * @returns The parsed name and optional UID
     * @function
     * @public
     * @static
     */
    public static fromString(value: string): NameAndOptionalUID {
        return NameAndOptionalUID.fromLdapString(value);
    }

    /**
     * @summary Parse an RFC 4517 Name and Optional UID string, with optional schema lookups
     * @description
     *
     * Same decoding as {@link NameAndOptionalUID.fromString}. Options
     * are forwarded to the LDAP codec so distinguished-name attribute
     * types and values can use schema lookups.
     *
     * @param value The LDAP name and optional UID.
     * @param options Optional schema lookups for the LDAP decoder.
     * @returns The parsed name and optional UID
     * @function
     * @public
     * @static
     */
    public static fromLdapString(
        value: string,
        options?: LDAPSyntaxDecoderOptions,
    ): NameAndOptionalUID {
        return _decode_NameAndOptionalUID(
            ldapSyntaxStringToElement(
                syntaxDecoders.nameAndOptionalUID,
                value,
                options,
            ),
        );
    }

    /**
     * @summary Convert this value to a JSON encoding loosely following ITU-T X.697 (JER)
     * @description
     *
     * `dn` uses the reversible RDN JSON from `@wildboar/dn`. `uid` is
     * a `{ value, length }` bit string. Absent optional components
     * are omitted. Unrecognized extensions are not represented.
     *
     * @returns The JSON Encoding Rules encoding of this value
     * @function
     * @public
     */
    public toJSON(): NameAndOptionalUIDJSON {
        const json: NameAndOptionalUIDJSON = {
            dn: rdnSequenceToJSON(this.dn),
        };
        if (this.uid !== undefined) {
            json.uid = bitStringToJSON(this.uid);
        }
        return json;
    }
}

/**
 * @summary The Leading Root Component Types of NameAndOptionalUID
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_NameAndOptionalUID: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "dn",
        false,
        $.hasTag(_TagClass.universal, 16)
    ),
    new $.ComponentSpec(
        "uid",
        true,
        $.hasTag(_TagClass.universal, 3)
    ),
];

/**
 * @summary The Trailing Root Component Types of NameAndOptionalUID
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_NameAndOptionalUID: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of NameAndOptionalUID
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_NameAndOptionalUID: $.ComponentSpec[] = [];

let _cached_decoder_for_NameAndOptionalUID: $.ASN1Decoder<NameAndOptionalUID> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) NameAndOptionalUID
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {NameAndOptionalUID} The decoded data structure.
 */
export function _decode_NameAndOptionalUID(el: _Element): NameAndOptionalUID {
    if (!_cached_decoder_for_NameAndOptionalUID) {
        _cached_decoder_for_NameAndOptionalUID = function (
            el: _Element
        ): NameAndOptionalUID {
            let dn!: DistinguishedName;
            let uid: OPTIONAL<UniqueIdentifier>;
            let _unrecognizedExtensionsList: _Element[] = [];
            const callbacks: $.DecodingMap = {
                dn: (_el: _Element): void => {
                    dn = _decode_DistinguishedName(_el);
                },
                uid: (_el: _Element): void => {
                    uid = _decode_UniqueIdentifier(_el);
                },
            };
            $._parse_sequence(
                el,
                callbacks,
                _root_component_type_list_1_spec_for_NameAndOptionalUID,
                _extension_additions_list_spec_for_NameAndOptionalUID,
                _root_component_type_list_2_spec_for_NameAndOptionalUID,
                (ext: _Element): void => {
                    _unrecognizedExtensionsList.push(ext);
                }
            );
            return new NameAndOptionalUID(
                dn,
                uid,
                _unrecognizedExtensionsList
            );
        };
    }
    return _cached_decoder_for_NameAndOptionalUID(el);
}

let _cached_encoder_for_NameAndOptionalUID: $.ASN1Encoder<NameAndOptionalUID> | null = null;

/**
 * @summary Encodes a(n) NameAndOptionalUID into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The NameAndOptionalUID, encoded as an ASN.1 Element.
 */
export function _encode_NameAndOptionalUID(
    value: NameAndOptionalUID,
    elGetter: $.ASN1Encoder<NameAndOptionalUID>
): _Element {
    if (!_cached_encoder_for_NameAndOptionalUID) {
        _cached_encoder_for_NameAndOptionalUID = function (
            value: NameAndOptionalUID        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                2 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = _encode_DistinguishedName(
                value.dn,
                $.DER
            );
            /* IF_ABSENT  */ if (value.uid !== undefined) {
                components[componentIndex++] = _encode_UniqueIdentifier(value.uid, $.DER);
            }
            if (unrecognizedExtensions) {
                for (let extensionIndex = 0; extensionIndex < unrecognizedExtensions.length; extensionIndex++) {
                    components[componentIndex++] = unrecognizedExtensions[extensionIndex];
                }
            }
            components.length = componentIndex;
            return $._encodeSequence(components, $.DER);
        };
    }
    return _cached_encoder_for_NameAndOptionalUID(value, elGetter);
}


/* eslint-enable */
