/* eslint-disable */
import {
  ASN1Element as _Element,
  ASN1TagClass as _TagClass,
  ASN1Construction as _Construction,
  ASN1UniversalType as _UniversalType,
  ObjectIdentifier as _OID,
  External as _External,
  EmbeddedPDV as _PDV,
  ASN1ConstructionError as _ConstructionError,
} from '@wildboar/asn1';
import * as $ from '@wildboar/asn1/functional';
import {
  type ModifyRequest_changes_change_operation,
  _enum_for_ModifyRequest_changes_change_operation,
  _decode_ModifyRequest_changes_change_operation,
  _encode_ModifyRequest_changes_change_operation,
} from '../Lightweight-Directory-Access-Protocol-V3/ModifyRequest-changes-change-operation.ta.mjs';
import {
  PartialAttribute,
  _decode_PartialAttribute,
  _encode_PartialAttribute,
} from '../Lightweight-Directory-Access-Protocol-V3/PartialAttribute.ta.mjs';
import {
  foldLdifLine,
  ldifModifyOperation,
} from '../../textual.mjs';
import type { PartialAttributeJSON } from '../Lightweight-Directory-Access-Protocol-V3/PartialAttribute.ta.mjs';
import { attributeDescriptionText } from '../../identifiers.mjs';

/**
 * JSON encoding of one {@link ModifyRequest_changes_change}.
 *
 * `operation` is `add`, `delete`, or `replace`. An unrecognized
 * enumeration value is left as its number.
 */
export type ModifyRequest_changes_changeJSON = {
  operation: 'add' | 'delete' | 'replace' | number;
  modification: PartialAttributeJSON;
};

/**
 * @summary ModifyRequest_changes_change
 * @description
 *
 * One modification. `modification.vals` may be empty: `delete` with no
 * (or all) values removes the attribute; `replace` with no values
 * deletes the attribute if present and is ignored if absent.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * ModifyRequest-changes-change ::= SEQUENCE { -- REMOVED_FROM_UNNESTING -- }
 * ```
 *
 */
export class ModifyRequest_changes_change {
  /**
   * @summary `operation`.
   * @description
   *
   * `add`(0), `delete_`(1), `replace`(2). Extensible.
   *
   * @public
   * @readonly
   */
  public readonly operation: ModifyRequest_changes_change_operation;
  /**
   * @summary `modification`.
   * @description
   *
   * Attribute type and optional values. Empty `vals` is meaningful
   * for delete/replace.
   *
   * @public
   * @readonly
   */
  public readonly modification: PartialAttribute;
  /**
   * @summary Extensions that are not recognized.
   * @public
   * @readonly
   */
  public readonly _unrecognizedExtensionsList: _Element[];

  constructor(
    operation: ModifyRequest_changes_change_operation,
    modification: PartialAttribute,
    _unrecognizedExtensionsList: _Element[] = []
  ) {
    this.operation = operation;
    this.modification = modification;
    this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
  }

  /**
   * @summary Restructures an object into a ModifyRequest_changes_change
   * @description
   *
   * This takes an `object` and converts it to a `ModifyRequest_changes_change`.
   *
   * @public
   * @static
   * @method
   * @param {Object} _o An object having all of the keys and values of a `ModifyRequest_changes_change`.
   * @returns {ModifyRequest_changes_change}
   */
  public static _from_object(
    _o: {
      [_K in keyof ModifyRequest_changes_change]: ModifyRequest_changes_change[_K];
    }
  ): ModifyRequest_changes_change {
    return new ModifyRequest_changes_change(
      _o.operation,
      _o.modification,
      _o._unrecognizedExtensionsList
    );
  }

  /**
   * @summary The enum used as the type of the component `operation`
   * @public
   * @static
   */

  public static _enum_for_operation: typeof _enum_for_ModifyRequest_changes_change_operation = _enum_for_ModifyRequest_changes_change_operation;

  /**
   * @summary One LDIF modify change, without the trailing separator.
   * @description
   *
   * `add`, `delete`, or `replace`, then the attribute lines. An empty
   * value set produces only the operation line, which is how LDIF deletes
   * or replaces an entire attribute. The `-` separator belongs between
   * changes and is written by {@link ModifyRequest.toString}.
   *
   * @returns The change text
   * @public
   */
  public toString(): string {
    const description: string = attributeDescriptionText(this.modification.type_);
    const header: string = foldLdifLine(
      `${ldifModifyOperation(this.operation)}: ${description}`,
    );
    const values: string = this.modification.toString();
    return (values.length > 0) ? `${header}\n${values}` : header;
  }

  /**
   * @summary JSON encoding of this change.
   * @description
   *
   * Unrecognized extensions are not represented.
   *
   * @returns The JSON encoding
   * @public
   */
  public toJSON(): ModifyRequest_changes_changeJSON {
    const operation: ModifyRequest_changes_changeJSON['operation'] = (
      (this.operation === 0)
        ? 'add'
        : (this.operation === 1)
          ? 'delete'
          : (this.operation === 2)
            ? 'replace'
            : this.operation
    );
    return {
      operation,
      modification: this.modification.toJSON(),
    };
  }
}


/**
 * @summary The Leading Root Component Types of ModifyRequest_changes_change
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_ModifyRequest_changes_change: $.ComponentSpec[] = [
  new $.ComponentSpec(
    'operation',
    false,
    $.hasTag(_TagClass.universal, 10)
  ),
  new $.ComponentSpec(
    'modification',
    false,
    $.hasTag(_TagClass.universal, 16)
  ),
];


/**
 * @summary The Trailing Root Component Types of ModifyRequest_changes_change
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_ModifyRequest_changes_change: $.ComponentSpec[] = [];


/**
 * @summary The Extension Addition Component Types of ModifyRequest_changes_change
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_ModifyRequest_changes_change: $.ComponentSpec[] = [];


/**
 * @summary Decodes an ASN.1 element into a(n) ModifyRequest_changes_change
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {ModifyRequest_changes_change} The decoded data structure.
 */
export function _decode_ModifyRequest_changes_change(el: _Element): ModifyRequest_changes_change {
    const sequence: _Element[] = el.sequence;
    if (sequence.length < 2) {
        throw new _ConstructionError(
            'ModifyRequest-changes-change contained only ' +
            sequence.length.toString() +
            ' elements.'
        );
    }
    sequence[0].name = 'operation';
    sequence[1].name = 'modification';
    let operation!: ModifyRequest_changes_change_operation;
    let modification!: PartialAttribute;
    operation = _decode_ModifyRequest_changes_change_operation(sequence[0]);
    modification = _decode_PartialAttribute(sequence[1]);
    return new ModifyRequest_changes_change(
        operation,
        modification,
        sequence.slice(2)
    );
}


/**
 * @summary Encodes a(n) ModifyRequest_changes_change into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The ModifyRequest_changes_change, encoded as an ASN.1 Element.
 */
export function _encode_ModifyRequest_changes_change(
  value: ModifyRequest_changes_change
): _Element {
    const components: _Element[] = [
        _encode_ModifyRequest_changes_change_operation(value.operation, $.BER),
        _encode_PartialAttribute(value.modification, $.BER),
        ...value._unrecognizedExtensionsList ?? [],
    ];
    return $._encodeSequence(components, $.BER);
}


/* eslint-enable */
