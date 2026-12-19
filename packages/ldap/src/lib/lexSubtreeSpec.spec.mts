import {
    lexSubtreeSpec,
    type ParsedSubtreeSpecification,
} from "./lexSubtreeSpec.mjs";
// I made all of these "as const" so you could hover over them and see their values. You're welcome.
const ss00 = '{  }' as const;
const ss01 = '{ base "C=US" }' as const;
const ss02 = '{ base "2.4.3.6=""Bob""" }' as const;
const ss03 = '{ base "C=US", }' as const;
const ss04 = '{ base "C=US", minimum 3 }' as const;
const ss05 = '{ base "C=US", minimum 3, maximum 4 }' as const;
const ss06 = '{ base "C=US", maximum 4 }' as const;
const ss07 = '{ base "C=US", specificExclusions { } }' as const;
const ss08 = '{ base "C=US", specificExclusions {} }' as const;
const ss09 = '{ base "C=US", specificExclusions { chopBefore:"C=US" } }' as const;
const ss10 = '{ base "C=US", specificExclusions { chopAfter:"C=US" } }' as const;
const ss11 = '{ specificExclusions { chopBefore:"C=US", chopAfter:"C=DE", chopAfter:"C=FR" } }' as const;
const ss12 = '{ base "" }' as const;
const ss13 = '{ base "", }' as const;
const ss14 = '{ base """CN=US" }' as const;
const ss15 = '{ specificationFilter item:1.2.3.4 }' as const;
const ss16 = '{ specificationFilter and:{ item:1.2.3.4 } }' as const;
const ss17 = '{ specificationFilter or:{ item:1.2.3.4 } }' as const;
const ss18 = '{ specificationFilter not:item:1.2.3.4 }' as const;
const ss19 = '{ specificationFilter and:{ item:1.2.3.4, or:{ not:item:1.2.4.5, and:{ not:item:1.2.3.3 } } } }' as const;
const ss20 = '{ specificationFilter and:{ item:1.2.3.4, or:{ not:item:1.2.4.5, and:{ not:item:1.2.3.3}}}}' as const;
const ss21 = '{ base "C=minimum 3" }' as const;
const ss22 = '{ base "C=""minimum\\, maximum 3""" }' as const;
const ss23 = '{ base "C=""minimum\\, \\""maximum 3""" }' as const;
const ss24 = '{ base "C={ chopBefore" }' as const;
const ss25 = '{ base "C={ chopAfter:""C=DE"" }" }' as const;
const ss26 = '{ base "C={ chopAfter:""C=DE"" }" }' as const;
const ss27 = '{ specificExclusions { chopAfter:"C=chopBefore:""C=US""" } }' as const;

type TestCase = [
    string,
    ParsedSubtreeSpecification,
];

const testCases: TestCase[] = [
    [
        ss00,
        {},
    ],
    [
        ss01,
        { base: "C=US" },
    ],
    [
        ss02,
        { base: '2.4.3.6="Bob"' },
    ],
    [
        ss04,
        { base: "C=US", minimum: 3 },
    ],
    [
        ss05,
        { base: "C=US", minimum: 3, maximum: 4 },
    ],
    [
        ss06,
        { base: "C=US", maximum: 4 },
    ],
    [
        ss07,
        { base: "C=US", specificExclusions: [] },
    ],
    [
        ss08,
        { base: "C=US", specificExclusions: [] },
    ],
    [
        ss09,
        { base: "C=US", specificExclusions: [{ chopBefore: "C=US" }] },
    ],
    [
        ss10,
        { base: "C=US", specificExclusions: [{ chopAfter: "C=US" }] },
    ],
    [
        ss11,
        { specificExclusions: [
            { chopBefore: "C=US" },
            { chopAfter: "C=DE" },
            { chopAfter: "C=FR" },
        ] },
    ],
    [
        ss12,
        { base: "" },
    ],
    [
        ss14,
        { base: '"CN=US' },
    ],
    [
        ss15,
        { specificationFilter: { item: "1.2.3.4" } },
    ],
    [
        ss16,
        { specificationFilter: { and: [{ item: "1.2.3.4" }] } },
    ],
    [
        ss17,
        { specificationFilter: { or: [{ item: "1.2.3.4" }] } },
    ],
    [
        ss18,
        { specificationFilter: { not: { item: "1.2.3.4" } } },
    ],
    [
        ss19,
        { specificationFilter: { and: [
            { item: "1.2.3.4" },
            { or: [{ not: { item: "1.2.4.5" } }, { and: [{ not: { item: "1.2.3.3" } }] }] },
        ] } },
    ],
    [
        ss20,
        { specificationFilter: { and: [
            { item: "1.2.3.4" },
            { or: [{ not: { item: "1.2.4.5" } }, { and: [{ not: { item: "1.2.3.3" } }] }] },
        ] } },
    ],
    [
        ss21,
        { base: "C=minimum 3" },
    ],
    [
        ss22,
        { base: 'C="minimum\\, maximum 3"' },
    ],
    [
        ss23,
        { base: 'C="minimum\\, \\"maximum 3"' },
    ],
    [
        ss24,
        { base: "C={ chopBefore" },
    ],
    [
        ss25,
        { base: 'C={ chopAfter:"C=DE" }' },
    ],
    [
        ss26,
        { base: 'C={ chopAfter:"C=DE" }' },
    ],
    [
        ss27,
        { specificExclusions: [{ chopAfter: 'C=chopBefore:"C=US"' }] },
    ],
];

describe("The subtreeSpec parser", () => {
    test.each(testCases)("Passes test case %s", (input, expected) => {
        const ss = lexSubtreeSpec(input);
        expect(ss).toEqual(expected);
    });

    test("preserves whitespace inside quoted exclusion names", () => {
        const text = `{ specificExclusions {chopBefore:"cn=Alice\\ ", chopAfter:"cn=Bob\u00a0"} }`;
        expect(lexSubtreeSpec(text).specificExclusions).toEqual([
            { chopBefore: "cn=Alice\\ " },
            { chopAfter: "cn=Bob\u00a0" },
        ]);
        expect(lexSubtreeSpec('{ specificExclusions {chopBefore:" cn=Alice "} }').specificExclusions)
            .toEqual([{ chopBefore: " cn=Alice " }]);
    });

    test.each([
        ["0", 0],
        ["42", 42],
        ["9007199254740991", 9007199254740991],
        ["9007199254740992", 9007199254740992n],
        ["9007199254740993", 9007199254740993n],
        [(2n ** 2048n).toString(), 2n ** 2048n],
    ])("preserves minimum and maximum distance %s", (text, expected) => {
        expect(lexSubtreeSpec(`{ minimum ${text}, maximum ${text} }`))
            .toEqual({ minimum: expected, maximum: expected });
    });

    test.each([
        "{ minimum }",
        "{ maximum }",
        "{ minimum, maximum 1 }",
    ])("rejects a missing distance in %s", (input) => {
        expect(() => lexSubtreeSpec(input)).toThrow(/missing distance/);
    });

    test.each([
        "{ nonsense }",
        '{ base "C=US", unknown 1 }',
        "{ specificExclusions {}, unknown 1 }",
        "{ minimum 1, unknown 2 }",
        "{ maximum 2, minimum 1 }",
        "{ minimum 1, minimum 2 }",
        "{ specificationFilter item:1.2.3, unknown 1 }",
    ])("rejects unconsumed input %s", (input) => {
        expect(() => lexSubtreeSpec(input)).toThrow(/trailing data/);
    });

    test.each([
        "",
        "{",
        "}",
        "xminimum 1y",
        "[ minimum 1 }",
        "{ minimum 1 ]",
        '{ base "C=US }',
        '{ base "C=US"" }',
        "{ specificExclusions { }",
        '{ specificExclusions { chopBefore:"C=US" }',
        '{ specificExclusions { chopAfter:"C=US } }',
        "{ specificationFilter and:{item:1.2.3 }",
        "{ specificationFilter or:{item:1.2.3 }",
        "{ specificationFilter and:{or:{item:1.2.3} }",
        "{ specificationFilter {item:1.2.3 }",
        "{ specificationFilter not:{item:1.2.3} }",
    ])("rejects unmatched or misplaced delimiters in %s", (input) => {
        expect(() => lexSubtreeSpec(input)).toThrow();
    });

    test.each([
        ss03,
        ss13,
        "{ , }",
        "{ minimum 1, }",
        "{ specificExclusions {}, }",
        "{ specificationFilter item:1.2.3, }",
        '{ base "C=US" minimum 1 }',
        '{ base "C=US" specificExclusions {} }',
        "{ specificExclusions {} minimum 1 }",
        "{ minimum 1 maximum 2 }",
        "{ maximum 2 specificationFilter item:1.2.3 }",
        '{ specificExclusions { chopBefore:"C=US" chopAfter:"C=DE" } }',
        '{ specificExclusions { chopBefore:"C=US", } }',
        '{ specificExclusions { , chopBefore:"C=US" } }',
        "{ specificationFilter and:{item:1.2.3 item:1.2.4} }",
        "{ specificationFilter or:{item:1.2.3 not:item:1.2.4} }",
        "{ specificationFilter and:{item:1.2.3,} }",
        "{ specificationFilter or:{item:1.2.3, } }",
        "{ specificationFilter and:{,item:1.2.3} }",
        "{ specificationFilter and:{item:1.2.3,,item:1.2.4} }",
        "{ specificationFilter and:{or:{item:1.2.3,}} }",
        "{ specificationFilter item: }",
        "{ specificationFilter not:item: }",
        "{ specificationFilter and:{item:} }",
    ])("rejects malformed lists or empty refinement items in %s", (input) => {
        expect(() => lexSubtreeSpec(input)).toThrow();
    });

    test.each([
        ["{ specificationFilter and:{} }", { specificationFilter: { and: [] } }],
        ["{ specificationFilter or:{} }", { specificationFilter: { or: [] } }],
        ['{ specificExclusions { chopBefore:"C={test}" } }', {
            specificExclusions: [{ chopBefore: "C={test}" }],
        }],
    ] as TestCase[])("accepts properly matched delimiters in %s", (input, expected) => {
        expect(lexSubtreeSpec(input)).toEqual(expected);
    });
});
