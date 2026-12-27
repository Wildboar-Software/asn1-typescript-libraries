/* eslint-disable */
import {
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type OBJECT_IDENTIFIER,
    type OPTIONAL,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type Criteria,
    _decode_Criteria,
    _encode_Criteria,
} from "../SelectedAttributeTypes/Criteria.ta.mjs";
import {
    type EnhancedGuide_subset,
    oneLevel /* IMPORTED_SHORT_NAMED_INTEGER */,
    _decode_EnhancedGuide_subset,
    _encode_EnhancedGuide_subset,
} from "../SelectedAttributeTypes/EnhancedGuide-subset.ta.mjs";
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
 * @summary EnhancedGuide
 * @description
 *
 * Search-guide recipe. `objectClass` required. `subset` DEFAULT
 * oneLevel (recommended depth).
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * EnhancedGuide ::= SEQUENCE {
 *   objectClass  [0]  OBJECT-CLASS.&id,
 *   criteria     [1]  Criteria,
 *   subset       [2]  INTEGER {
 *     baseObject   (0),
 *     oneLevel     (1),
 *     wholeSubtree (2)} DEFAULT oneLevel,
 *   ... }
 * ```
 *
 */
export class EnhancedGuide {
    /**
     * @summary `objectClass`.
     * @description
     *
     * Required (unlike Guide).
     *
     * @public
     * @readonly
     */
    public readonly objectClass: OBJECT_IDENTIFIER;
    /**
     * @summary `criteria`.
     * @description
     *
     * Attribute types only; DUA supplies values.
     *
     * @public
     * @readonly
     */
    public readonly criteria: Criteria;
    /**
     * @summary `subset`.
     * @description
     *
     * DEFAULT oneLevel. Recommended search depth.
     *
     * @public
     * @readonly
     */
    public readonly subset?: OPTIONAL<EnhancedGuide_subset>;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        objectClass: OBJECT_IDENTIFIER,
        criteria: Criteria,
        subset?: OPTIONAL<EnhancedGuide_subset>,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.objectClass = objectClass;
        this.criteria = criteria;
        this.subset = subset;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a EnhancedGuide
     * @description
     *
     * This takes an `object` and converts it to a `EnhancedGuide`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `EnhancedGuide`.
     * @returns {EnhancedGuide}
     */
    public static _from_object(
        _o: { [_K in keyof EnhancedGuide]: EnhancedGuide[_K] }
    ): EnhancedGuide {
        return new EnhancedGuide(
            _o.objectClass,
            _o.criteria,
            _o.subset,
            _o._unrecognizedExtensionsList
        );
    }

    /**
     * @summary Getter that returns the default value for `subset`.
     * @public
     * @static
     * @method
     */
    public static get _default_value_for_subset(): EnhancedGuide_subset {
        return oneLevel;
    }

    /**
     * @summary RFC 4517 Enhanced Guide LDAP syntax
     * @description
     *
     * Uses the LDAP Enhanced Guide encoder from `@wildboar/ldap`.
     * Object classes and attribute types are written as numeric OIDs.
     * Unrecognized extensions cannot be represented and cause an
     * error.
     *
     * @returns The LDAP enhanced guide string
     * @function
     * @public
     */
    public toString(): string {
        return this.toLdapString();
    }

    /**
     * @summary RFC 4517 Enhanced Guide LDAP syntax, with optional schema names
     * @description
     *
     * Same encoding as {@link EnhancedGuide.toString}, except
     * `options.nameOID` may replace numeric OIDs with descriptors.
     *
     * @param options Optional schema lookups for the LDAP encoder.
     * @returns The LDAP enhanced guide string
     * @function
     * @public
     */
    public toLdapString(options?: LDAPSyntaxEncoderOptions): string {
        return ldapSyntaxValueToString(
            syntaxEncoders.enhancedGuide,
            _encode_EnhancedGuide(this, $.DER),
            options,
        );
    }

    /**
     * @summary Parse an RFC 4517 Enhanced Guide string
     * @description
     *
     * Uses the LDAP Enhanced Guide decoder from `@wildboar/ldap`.
     * Object classes and attribute types must be numeric OIDs.
     *
     * @param value The LDAP enhanced guide string.
     * @returns The parsed enhanced guide
     * @function
     * @public
     * @static
     */
    public static fromString(value: string): EnhancedGuide {
        return EnhancedGuide.fromLdapString(value);
    }

    /**
     * @summary Parse an RFC 4517 Enhanced Guide string, with optional schema names
     * @description
     *
     * Same decoding as {@link EnhancedGuide.fromString}, except
     * descriptors may be resolved with `options.resolveOID`.
     *
     * @param value The LDAP enhanced guide string.
     * @param options Optional schema lookups for the LDAP decoder.
     * @returns The parsed enhanced guide
     * @function
     * @public
     * @static
     */
    public static fromLdapString(
        value: string,
        options?: LDAPSyntaxDecoderOptions,
    ): EnhancedGuide {
        return _decode_EnhancedGuide(
            ldapSyntaxStringToElement(
                syntaxDecoders.enhancedGuide,
                value,
                options,
            ),
        );
    }
}

/**
 * @summary The Leading Root Component Types of EnhancedGuide
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_EnhancedGuide: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "objectClass",
        false,
        $.hasTag(_TagClass.context, 0)
    ),
    new $.ComponentSpec(
        "criteria",
        false,
        $.hasTag(_TagClass.context, 1)
    ),
    new $.ComponentSpec(
        "subset",
        true,
        $.hasTag(_TagClass.context, 2)
    ),
];

/**
 * @summary The Trailing Root Component Types of EnhancedGuide
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_EnhancedGuide: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of EnhancedGuide
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_EnhancedGuide: $.ComponentSpec[] = [];

let _cached_decoder_for_EnhancedGuide: $.ASN1Decoder<EnhancedGuide> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) EnhancedGuide
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {EnhancedGuide} The decoded data structure.
 */
export function _decode_EnhancedGuide(el: _Element): EnhancedGuide {
    if (!_cached_decoder_for_EnhancedGuide) {
        _cached_decoder_for_EnhancedGuide = function (
            el: _Element
        ): EnhancedGuide {
            let objectClass!: OBJECT_IDENTIFIER;
            let criteria!: Criteria;
            let subset: OPTIONAL<EnhancedGuide_subset> =
                EnhancedGuide._default_value_for_subset;
            let _unrecognizedExtensionsList: _Element[] = [];
            const callbacks: $.DecodingMap = {
                objectClass: (_el: _Element): void => {
                    objectClass = $._decode_explicit<OBJECT_IDENTIFIER>(
                        () => $._decodeObjectIdentifier
                    )(_el);
                },
                criteria: (_el: _Element): void => {
                    criteria = $._decode_explicit<Criteria>(
                        () => _decode_Criteria
                    )(_el);
                },
                subset: (_el: _Element): void => {
                    subset = $._decode_explicit<EnhancedGuide_subset>(
                        () => _decode_EnhancedGuide_subset
                    )(_el);
                },
            };
            $._parse_sequence(
                el,
                callbacks,
                _root_component_type_list_1_spec_for_EnhancedGuide,
                _extension_additions_list_spec_for_EnhancedGuide,
                _root_component_type_list_2_spec_for_EnhancedGuide,
                (ext: _Element): void => {
                    _unrecognizedExtensionsList.push(ext);
                }
            );
            return new EnhancedGuide(
                objectClass,
                criteria,
                subset,
                _unrecognizedExtensionsList
            );
        };
    }
    return _cached_decoder_for_EnhancedGuide(el);
}

let _cached_encoder_for_EnhancedGuide: $.ASN1Encoder<EnhancedGuide> | null = null;

/**
 * @summary Encodes a(n) EnhancedGuide into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The EnhancedGuide, encoded as an ASN.1 Element.
 */
export function _encode_EnhancedGuide(
    value: EnhancedGuide,
    elGetter: $.ASN1Encoder<EnhancedGuide>
): _Element {
    if (!_cached_encoder_for_EnhancedGuide) {
        _cached_encoder_for_EnhancedGuide = function (
            value: EnhancedGuide        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                3 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* REQUIRED   */ components[componentIndex++] = $._encode_explicit(
                _TagClass.context,
                0,
                () => $._encodeObjectIdentifier,
                $.DER
            )(value.objectClass, $.DER);
            /* REQUIRED   */ components[componentIndex++] = $._encode_explicit(
                _TagClass.context,
                1,
                () => _encode_Criteria,
                $.DER
            )(value.criteria, $.DER);
            /* IF_DEFAULT */ if (
                value.subset !== undefined
                && !$.deepEq(
                    value.subset,
                    EnhancedGuide._default_value_for_subset
                )
            ) {
                components[componentIndex++] = $._encode_explicit(
                    _TagClass.context,
                    2,
                    () => _encode_EnhancedGuide_subset,
                    $.DER
                )(value.subset, $.DER);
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
    return _cached_encoder_for_EnhancedGuide(value, elGetter);
}


/* eslint-enable */
