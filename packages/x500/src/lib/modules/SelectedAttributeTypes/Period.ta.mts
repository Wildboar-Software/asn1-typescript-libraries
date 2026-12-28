/* eslint-disable */
import {
    type ASN1Element as _Element,
    ASN1TagClass as _TagClass,
    type INTEGER,
    type OPTIONAL,
} from "@wildboar/asn1";
import * as $ from "@wildboar/asn1/functional";
import {
    DayTimeBand,
    _decode_DayTimeBand,
    _encode_DayTimeBand,
} from "../SelectedAttributeTypes/DayTimeBand.ta.mjs";
import {
    type Period_days,
    _decode_Period_days,
    _encode_Period_days,
} from "../SelectedAttributeTypes/Period-days.ta.mjs";
import {
    type Period_months,
    _decode_Period_months,
    _encode_Period_months,
} from "../SelectedAttributeTypes/Period-months.ta.mjs";
import {
    type Period_weeks,
    _decode_Period_weeks,
    _encode_Period_weeks,
} from "../SelectedAttributeTypes/Period-weeks.ta.mjs";
import isPositionalInt from "../../utils/isPositionalInt.mjs";
import { occurrences } from "../../time/period.mjs";
import normalizePeriod from "../../utils/normalizePeriod.mjs";

const MAX_GENERALIZED_TIME = new Date(9999, 11, 31, 23, 59, 59, 999);

/**
 * @summary Period
 * @description
 *
 * Temporal context. SEQUENCE finer-to-coarser; omitted coarser ⇒ all
 * of that unit. SET OF Period is OR. `years` INTEGER 1000..MAX.
 * `intDay` Sunday = 1 vs `bitDay` sunday = 0. `dayOf` fifth = last
 * that weekday; `weeks` ignored if `dayOf` present. Week 5/53 = last
 * week; first week has ≥4 days of that month/year.
 *
 * ### ASN.1 Definition:
 *
 * ```asn1
 * Period ::= SEQUENCE {
 *   timesOfDay  [0]  SET SIZE (1..MAX) OF DayTimeBand OPTIONAL,
 *   days        [1]  CHOICE {
 *     intDay           SET OF INTEGER,
 *     bitDay           BIT STRING {
 *       sunday    (0),
 *       monday    (1),
 *       tuesday   (2),
 *       wednesday (3),
 *       thursday  (4),
 *       friday    (5),
 *       saturday  (6)},
 *     dayOf            XDayOf,
 *     ...} OPTIONAL,
 *   weeks       [2]  CHOICE {
 *     allWeeks         NULL,
 *     intWeek          SET OF INTEGER,
 *     bitWeek          BIT STRING {
 *       week1     (0),
 *       week2     (1),
 *       week3     (2),
 *       week4     (3),
 *       week5     (4)},
 *     ... } OPTIONAL,
 *   months      [3]  CHOICE {
 *     allMonths        NULL,
 *     intMonth         SET OF INTEGER,
 *     bitMonth         BIT STRING {
 *       january   (0),
 *       february  (1),
 *       march     (2),
 *       april     (3),
 *       may       (4),
 *       june      (5),
 *       july      (6),
 *       august    (7),
 *       september (8),
 *       october   (9),
 *       november  (10),
 *       december  (11)},
 *     ...} OPTIONAL,
 *   years       [4]  SET OF INTEGER(1000..MAX) OPTIONAL,
 *   ... }
 * ```
 *
 */
export class Period {
    /**
     * @summary `timesOfDay`.
     * @description
     *
     * SET SIZE (1..MAX). Omitted ⇒ all times of day within the next
     * element.
     *
     * @public
     * @readonly
     */
    public readonly timesOfDay?: OPTIONAL<DayTimeBand[]>;
    /**
     * @summary `days`.
     * @description
     *
     * Omitted ⇒ all days within the next element. `dayOf` ⇒ `weeks`
     * ignored.
     *
     * @public
     * @readonly
     */
    public readonly days?: OPTIONAL<Period_days>;
    /**
     * @summary `weeks`.
     * @description
     *
     * Omitted ⇒ all weeks. Ignored if `dayOf` used. week 5/53 = last
     * week.
     *
     * @public
     * @readonly
     */
    public readonly weeks?: OPTIONAL<Period_weeks>;
    /**
     * @summary `months`.
     * @description
     *
     * Omitted ⇒ all months. intMonth 1 = January.
     *
     * @public
     * @readonly
     */
    public readonly months?: OPTIONAL<Period_months>;
    /**
     * @summary `years`.
     * @description
     *
     * INTEGER 1000..MAX. Omitted ⇒ all years.
     *
     * @public
     * @readonly
     */
    public readonly years?: OPTIONAL<INTEGER[]>;
    /**
     * @summary Extensions that are not recognized.
     * @public
     * @readonly
     */
    public readonly _unrecognizedExtensionsList: _Element[];

    constructor(
        timesOfDay?: OPTIONAL<DayTimeBand[]>,
        days?: OPTIONAL<Period_days>,
        weeks?: OPTIONAL<Period_weeks>,
        months?: OPTIONAL<Period_months>,
        years?: OPTIONAL<INTEGER[]>,
        _unrecognizedExtensionsList: _Element[] = []
    ) {
        this.timesOfDay = timesOfDay;
        this.days = days;
        this.weeks = weeks;
        this.months = months;
        this.years = years;
        this._unrecognizedExtensionsList = _unrecognizedExtensionsList;
        if (
            (
                this.days
                && ("intDay" in this.days)
                && (
                    (
                        this.weeks
                        && (
                            (this.days.intDay.length > 7)
                            || !this.days.intDay.every(isPositionalInt(7))
                        )
                    )
                    || (
                        this.months
                        && (
                            (this.days.intDay.length > 31)
                            || !this.days.intDay.every(isPositionalInt(31))
                        )
                    )
                    || (
                        this.years
                        && (
                            (this.days.intDay.length > 366)
                            || !this.days.intDay.every(isPositionalInt(366))
                        )
                    )
                )
            )
            || (
                this.days
                && ("bitDay" in this.days)
                && (this.days.bitDay.length > 7)
            )
            || (
                this.weeks
                && ("intWeek" in this.weeks)
                && (
                    (
                        this.months
                        && (
                            (this.weeks.intWeek.length > 5)
                            || !this.weeks.intWeek.every(isPositionalInt(5))
                        )
                    )
                    || (
                        (this.weeks.intWeek.length > 53)
                        || !this.weeks.intWeek.every(isPositionalInt(53))
                    )
                )
            )
            || (
                this.weeks
                && ("bitWeek" in this.weeks)
                && (this.weeks.bitWeek.length > 5)
            )
            || (
                this.months
                && (
                    (
                        ("intMonth" in this.months)
                        && (
                            (this.months.intMonth.length > 12)
                            || !this.months.intMonth.every(isPositionalInt(12))
                        )
                    )
                    || (
                        ("bitMonth" in this.months)
                        && (this.months.bitMonth.length > 12)
                    )
                )
            )
        ) {
            throw new Error();
        }
    }

    /**
     * @summary Restructures an object into a Period
     * @description
     *
     * This takes an `object` and converts it to a `Period`.
     *
     * @public
     * @static
     * @method
     * @param {Object} _o An object having all of the keys and values of a `Period`.
     * @returns {Period}
     */
    public static _from_object(
        _o: { [_K in keyof Period]: Period[_K] }
    ): Period {
        return new Period(
            _o.timesOfDay,
            _o.days,
            _o.weeks,
            _o.months,
            _o.years,
            _o._unrecognizedExtensionsList
        );
    }

    /**
     * @summary Checks if the Period is empty (no years, months, etc. specified)
     * @description
     *
     * This checks if the Period has no times of day, days, weeks, months, or
     * years. I think this would generally be interpreted to mean "any time."
     *
     * @returns {boolean} True if the Period is empty
     * @public
     * @method
     */
    public isEmpty(): boolean {
        return this.timesOfDay === undefined
            && this.days === undefined
            && this.weeks === undefined
            && this.months === undefined
            && this.years === undefined;
    }

    /**
     * @summary Iterates over the occurrence timespans of the Period
     * @description
     *
     * This starts iterating over occurrences of the Period from `startInstant`
     * onwards, and the first occurrence MAY return a timespan that starts
     * before or after `startInstant`. The end of this timespan MUST be at
     * or after `startInstant`.
     * 
     * If `endInstant` is reached, the iteration stops. The last occurrence
     * returned MAY end before, at, or after `endInstant` but it MUST NOT
     * start after `endInstant`.
     *
     * @param startInstant The start instant
     * @param endInstant The end instant
     * @param coalesce Join adjacent occurrences. Disable for incremental,
     *  work-budgeted consumers that must not eagerly merge long recurrences.
     * @yields {[Date, Date]} The start and end times (inclusive) of a timespan
     *  of an occurrence of the period.
     * @returns An iterator over the occurrences of this period
     * @public
     * @method
     * @generator
     */
    public occurrences(startInstant: Date, endInstant: Date = MAX_GENERALIZED_TIME, coalesce: boolean = true): IterableIterator<[Date, Date]> {
        return occurrences(this, startInstant, endInstant, coalesce);
    }

    /**
     * @summary Canonicalize a `Period` for equality comparison
     * @description
     *
     * Applies the equivalences in
     * [ITU-T X.520 (10/2019)](https://www.itu.int/rec/T-REC-X.520/en)
     * clause 10.2 so two `Period` values that denote the same times compare equal.
     *
     * In particular:
     *
     * - `intDay` / `bitDay` are unified only where INTEGER days denote weekdays.
     *   With months/years but no weeks, `bitDay` is retained to avoid changing
     *   weekdays into ordinal dates. `intWeek` / `bitWeek`, `intMonth` / `bitMonth`,
     *   and `intNamedDays` / `bitNamedDays` (when a single named day is set)
     *   are reduced to INTEGER / ENUMERATED form. Named-bit trailing zeros are dropped.
     * - `SET OF INTEGER` members are sorted and de-duplicated.
     * - A complete set of days, weeks, or months is treated as "all of that
     *   unit", which X.520 says is the meaning of an omitted component (or of
     *   `allWeeks` / `allMonths`).
     * - `allWeeks` and `allMonths` are omitted only when dropping them would
     *   not change how a preceding `days` or `weeks` component is interpreted.
     *   `allWeeks` must be kept when `days` is days-of-week and `months` or
     *   `years` follows; `allMonths` must be kept when `days` is days-of-month
     *   (example e) or `weeks` is weeks-of-month.
     * - If `dayOf` is used, `weeks` is dropped (X.520: not meaningful, ignored).
     * - `DayTime` / `DayTimeBand` DEFAULT values are omitted; a band covering
     *   the whole day is treated as omitted `timesOfDay`.
     * - `timesOfDay` bands are sorted (it is a SET).
     *
     * This does **not** rewrite week 5 / 53 or `fifth` NamedDay; those are
     * "last of that month/year" at evaluation time, not alternate encodings.
     *
     * @returns {Period} A new `Period` with the same temporal meaning.
     * @function
     */
    public normalized(): Period {
        return normalizePeriod(this);
    }
}

/**
 * @summary The Leading Root Component Types of Period
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the leading root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_1_spec_for_Period: $.ComponentSpec[] = [
    new $.ComponentSpec(
        "timesOfDay",
        true,
        $.hasTag(_TagClass.context, 0)
    ),
    new $.ComponentSpec(
        "days",
        true,
        $.hasTag(_TagClass.context, 1)
    ),
    new $.ComponentSpec(
        "weeks",
        true,
        $.hasTag(_TagClass.context, 2)
    ),
    new $.ComponentSpec(
        "months",
        true,
        $.hasTag(_TagClass.context, 3)
    ),
    new $.ComponentSpec(
        "years",
        true,
        $.hasTag(_TagClass.context, 4)
    ),
];

/**
 * @summary The Trailing Root Component Types of Period
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the trailing root component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _root_component_type_list_2_spec_for_Period: $.ComponentSpec[] = [];

/**
 * @summary The Extension Addition Component Types of Period
 * @description
 *
 * This is an array of `ComponentSpec`s that define how to decode the extension addition component type list of a SET or SEQUENCE.
 *
 * @constant
 */
export const _extension_additions_list_spec_for_Period: $.ComponentSpec[] = [];

let _cached_decoder_for_Period: $.ASN1Decoder<Period> | null = null;

/**
 * @summary Decodes an ASN.1 element into a(n) Period
 * @function
 * @param {_Element} el The element being decoded.
 * @returns {Period} The decoded data structure.
 */
export function _decode_Period(el: _Element): Period {
    if (!_cached_decoder_for_Period) {
        _cached_decoder_for_Period = function (el: _Element): Period {
            let timesOfDay: OPTIONAL<DayTimeBand[]>;
            let days: OPTIONAL<Period_days>;
            let weeks: OPTIONAL<Period_weeks>;
            let months: OPTIONAL<Period_months>;
            let years: OPTIONAL<INTEGER[]>;
            let _unrecognizedExtensionsList: _Element[] = [];
            const callbacks: $.DecodingMap = {
                timesOfDay: (_el: _Element): void => {
                    timesOfDay = $._decode_explicit<DayTimeBand[]>(() =>
                        $._decodeSetOf<DayTimeBand>(() => _decode_DayTimeBand)
                    )(_el);
                },
                days: (_el: _Element): void => {
                    days = $._decode_explicit<Period_days>(
                        () => _decode_Period_days
                    )(_el);
                },
                weeks: (_el: _Element): void => {
                    weeks = $._decode_explicit<Period_weeks>(
                        () => _decode_Period_weeks
                    )(_el);
                },
                months: (_el: _Element): void => {
                    months = $._decode_explicit<Period_months>(
                        () => _decode_Period_months
                    )(_el);
                },
                years: (_el: _Element): void => {
                    years = $._decode_explicit<INTEGER[]>(() =>
                        $._decodeSetOf<INTEGER>(() => $._decodeInteger)
                    )(_el);
                },
            };
            $._parse_sequence(
                el,
                callbacks,
                _root_component_type_list_1_spec_for_Period,
                _extension_additions_list_spec_for_Period,
                _root_component_type_list_2_spec_for_Period,
                (ext: _Element): void => {
                    _unrecognizedExtensionsList.push(ext);
                }
            );
            return new Period(
                timesOfDay,
                days,
                weeks,
                months,
                years,
                _unrecognizedExtensionsList
            );
        };
    }
    return _cached_decoder_for_Period(el);
}

let _cached_encoder_for_Period: $.ASN1Encoder<Period> | null = null;

/**
 * @summary Encodes a(n) Period into an ASN.1 Element.
 * @function
 * @param value The element being encoded.
 * @param elGetter A function that can be used to get new ASN.1 elements.
 * @returns {_Element} The Period, encoded as an ASN.1 Element.
 */
export function _encode_Period(value: Period, elGetter: $.ASN1Encoder<Period>): _Element {
    if (!_cached_encoder_for_Period) {
        _cached_encoder_for_Period = function (
            value: Period        ): _Element {
            const unrecognizedExtensions = value._unrecognizedExtensionsList;
            const components: _Element[] = new Array<_Element>(
                5 + (unrecognizedExtensions?.length ?? 0)
            );
            let componentIndex: number = 0;
            /* IF_ABSENT  */ if (value.timesOfDay !== undefined) {
                components[componentIndex++] = $._encode_explicit(
                    _TagClass.context,
                    0,
                    () =>
                        $._encodeSetOf<DayTimeBand>(
                            () => _encode_DayTimeBand,
                            $.DER
                        ),
                    $.DER
                )(value.timesOfDay, $.DER);
            }
            /* IF_ABSENT  */ if (value.days !== undefined) {
                components[componentIndex++] = $._encode_explicit(
                    _TagClass.context,
                    1,
                    () => _encode_Period_days,
                    $.DER
                )(value.days, $.DER);
            }
            /* IF_ABSENT  */ if (value.weeks !== undefined) {
                components[componentIndex++] = $._encode_explicit(
                    _TagClass.context,
                    2,
                    () => _encode_Period_weeks,
                    $.DER
                )(value.weeks, $.DER);
            }
            /* IF_ABSENT  */ if (value.months !== undefined) {
                components[componentIndex++] = $._encode_explicit(
                    _TagClass.context,
                    3,
                    () => _encode_Period_months,
                    $.DER
                )(value.months, $.DER);
            }
            /* IF_ABSENT  */ if (value.years !== undefined) {
                components[componentIndex++] = $._encode_explicit(
                    _TagClass.context,
                    4,
                    () =>
                        $._encodeSetOf<INTEGER>(
                            () => $._encodeInteger,
                            $.DER
                        ),
                    $.DER
                )(value.years, $.DER);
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
    return _cached_encoder_for_Period(value, elGetter);
}


/* eslint-enable */
