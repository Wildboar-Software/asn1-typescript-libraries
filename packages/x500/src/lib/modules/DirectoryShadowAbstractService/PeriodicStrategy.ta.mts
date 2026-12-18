/* eslint-disable */
import {
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type INTEGER,
    type OPTIONAL,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    type Time,
    _decode_Time,
    _encode_Time,
} from "../DirectoryShadowAbstractService/Time.ta.mjs";
/**
 * @summary PeriodicStrategy
 * @description
 *
 * Recurring update windows. `windowSize` and `updateInterval` are in
 * seconds. Interval is start-to-start, not stop-to-start. Zero sizes are
 * not given a special meaning; a zero interval would collapse windows.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * PeriodicStrategy ::= SEQUENCE {
 *   beginTime       Time OPTIONAL,
 *   windowSize      INTEGER,
 *   updateInterval  INTEGER,
 *   ... }
 * ```
 *
 */
export class PeriodicStrategy {
    /**
     * @summary `beginTime`.
     * @description
     *
     * Start of the first window. Absent = the schedule starts when the
     * shadowing agreement is activated.
     *
     * @public
     * @readonly
     */
    public readonly beginTime: OPTIONAL<Time>;
    /**
     * @summary `windowSize`.
     * @description
     *
     * Length of each update window, in seconds.
     *
     * @public
     * @readonly
     */
    public readonly windowSize: INTEGER;
    /**
     * @summary `updateInterval`.
     * @description
     *
     * Seconds between the start of one window and the start of the next.
     *
     * @public
     * @readonly
     */
    public readonly updateInterval: INTEGER;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        beginTime: OPTIONAL<Time>,
        windowSize: INTEGER,
        updateInterval: INTEGER,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.beginTime = beginTime;
        this.windowSize = windowSize;
        this.updateInterval = updateInterval;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
    }

    /**
     * @summary Restructures an object into a PeriodicStrategy
     * @description
     *
     * This takes an `object` and converts it to a `PeriodicStrategy`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `PeriodicStrategy`.
     * @returns {PeriodicStrategy}
     */
    public static _from_object(
        _o: { [_K in keyof PeriodicStrategy]: PeriodicStrategy[_K] }
    ): PeriodicStrategy {
        return new PeriodicStrategy(
            _o.beginTime,
            _o.windowSize,
            _o.updateInterval,
            _o._unrecognizedExtensionsList
        );
    }
}

/**
 * @summary The Leading Root Component Types of PeriodicStrategy
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_PeriodicStrategy: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "beginTime",
        true,
        $.hasTag(_TagClass.universal, 24)
    ),
    new $.ComponentSpec(
        "windowSize",
        false,
        $.hasTag(_TagClass.universal, 2)
    ),
    new $.ComponentSpec(
        "updateInterval",
        false,
        $.hasTag(_TagClass.universal, 2)
    ),
];

/**
 * @summary The Trailing Root Component Types of PeriodicStrategy
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_PeriodicStrategy: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of PeriodicStrategy
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_PeriodicStrategy: $.ComponentSpec[] = [];

let _cached_decoder_for_PeriodicStrategy: $.ASN1Decoder<PeriodicStrategy> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) PeriodicStrategy
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {PeriodicStrategy} The decoded data structure.
 */
export function _decode_PeriodicStrategy(el: _Element): PeriodicStrategy {
    if (!_cached_decoder_for_PeriodicStrategy) {
        _cached_decoder_for_PeriodicStrategy = function (
            el: _Element
        ): PeriodicStrategy {
            let beginTime: OPTIONAL<Time>;
            let windowSize!: INTEGER;
            let updateInterval!: INTEGER;
            let _unrecognizedExtensionsList: _Element[] = [];
            const callbacks: $.DecodingMap = {
                beginTime: (_el: _Element): void => {
                    beginTime = _decode_Time(_el);
                },
                windowSize: (_el: _Element): void => {
                    windowSize = $._decodeInteger(_el);
                },
                updateInterval: (_el: _Element): void => {
                    updateInterval = $._decodeInteger(_el);
                },
            };
            $._parse_sequence(
                el,
                callbacks,
                _root_component_type_list_1_spec_for_PeriodicStrategy,
                _extension_additions_list_spec_for_PeriodicStrategy,
                _root_component_type_list_2_spec_for_PeriodicStrategy,
                (ext: _Element): void => {
                    _unrecognizedExtensionsList.push(ext);
                }
            );
            return new PeriodicStrategy(
                beginTime,
                windowSize,
                updateInterval,
                _unrecognizedExtensionsList
            );
        };
    }
    return _cached_decoder_for_PeriodicStrategy(el);
}

let _cached_encoder_for_PeriodicStrategy: $.ASN1Encoder<PeriodicStrategy> | null = null;

/**
 * @summary Encodes a(n) PeriodicStrategy into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The PeriodicStrategy, encoded as an ASN.1 Element.
 */
export function _encode_PeriodicStrategy(
    value: PeriodicStrategy,
    elGetter: $.ASN1Encoder<PeriodicStrategy>
): _Element {
    if (!_cached_encoder_for_PeriodicStrategy) {
        _cached_encoder_for_PeriodicStrategy = function (
            value: PeriodicStrategy        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                3 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* IF_ABSENT  */ if (value.beginTime !== undefined) {
                components[componentIndex++] = _encode_Time(value.beginTime, $.DER);
            }
            /* REQUIRED   */ components[componentIndex++] = $._encodeInteger(
                value.windowSize,
                $.DER
            );
            /* REQUIRED   */ components[componentIndex++] = $._encodeInteger(
                value.updateInterval,
                $.DER
            );
            if (unrecognizedExtensions) {
                for (let extensionIndex = 0; extensionIndex < unrecognizedExtensions.length; extensionIndex++) {
                    components[componentIndex++] = unrecognizedExtensions[extensionIndex];
                }
            }
            components.length = componentIndex;
            return $._encodeSequence(components, $.DER);
        };
    }
    return _cached_encoder_for_PeriodicStrategy(value, elGetter);
}


/* eslint-enable */
