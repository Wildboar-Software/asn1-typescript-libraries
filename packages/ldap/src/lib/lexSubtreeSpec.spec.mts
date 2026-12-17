import {
    ObjectIdentifier,
    DERElement,
    ASN1TagClass,
    ASN1UniversalType,
    ASN1Construction,
} from "@wildboar/asn1";
import {
    lexSubtreeSpec,
    type ParsedSubtreeSpecification,
} from "./lexSubtreeSpec.mjs";
import {
    AttributeTypeAndValue,
} from "@wildboar/dn";

function utf8 (str: string): DERElement {
    return new DERElement(
        ASN1TagClass.universal,
        ASN1Construction.primitive,
        ASN1UniversalType.utf8String,
        str,
    );
}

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
const ss19 = '{ specificationFilter and:{ item:1.2.3.4, or:{ not:item:1.2.4.5, and:{ not:item:1.2.3.3, } } } }' as const;
const ss20 = '{ specificationFilter and:{ item:1.2.3.4, or:{ not:item:1.2.4.5, and:{ not:item:1.2.3.3,}}}}' as const;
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
        { base: "c=US" },
    ],
    [
        ss02,
        { base: '2.4.3.6="Bob"' },
    ],
    [
        ss03,
        {},
    ],
    [
        ss04,
        { base: "c=US", minimum: 3 },
    ],
    [
        ss05,
        { base: "c=US", minimum: 3, maximum: 4 },
    ],
    [
        ss06,
        { base: "c=US", maximum: 4 },
    ],
    [
        ss07,
        { base: "c=US", specificExclusions: [] },
    ],
    [
        ss08,
        { base: "c=US", specificExclusions: [] },
    ],
    [
        ss09,
        null, null, null, null, null
    ],
    [
        ss10,
        null, null, null, null, null
    ],
    [
        ss11,
        null,
        [
            {
                chopBefore: [[ new AttributeTypeAndValue(
                    ObjectIdentifier.fromParts([ 2, 4, 3, 6 ]),
                    utf8("US"),
                ) ]],
            },
            {
                chopAfter: [[ new AttributeTypeAndValue(
                    ObjectIdentifier.fromParts([ 2, 4, 3, 6 ]),
                    utf8("DE"),
                ) ]],
            },
            {
                chopAfter: [[ new AttributeTypeAndValue(
                    ObjectIdentifier.fromParts([ 2, 4, 3, 6 ]),
                    utf8("FR"),
                ) ]],
            },
        ],
        null, null, null
    ],
    [
        ss12,
        [], null, null, null, null
    ],
    [
        ss13,
        [], null, null, null, null
    ],
    [
        ss14,
        null, null, null, null, null
    ],
    [
        ss15,
        null, null, null, null, { item: ObjectIdentifier.fromParts([ 1, 2, 3, 4 ]) }
    ],
    [
        ss16,
        null, null, null, null, { and: [ { item: ObjectIdentifier.fromParts([ 1, 2, 3, 4 ]) } ]}
    ],
    [
        ss17,
        null, null, null, null, { or: [ { item: ObjectIdentifier.fromParts([ 1, 2, 3, 4 ]) } ]}
    ],
    [
        ss18,
        null, null, null, null, { not: { item: ObjectIdentifier.fromParts([ 1, 2, 3, 4 ]) } }
    ],
    [
        ss19,
        null, null, null, null, null
    ],
    [
        ss20,
        null, null, null, null, null
    ],
    [
        ss21,
        null, null, null, null, null
    ],
    [
        ss22,
        null, null, null, null, null
    ],
    [
        ss23,
        null, null, null, null, null
    ],
    [
        ss24,
        null, null, null, null, null
    ],
    [
        ss25,
        null, null, null, null, null
    ],
    [
        ss26,
        null, null, null, null, null
    ],
    [
        ss27,
        null,
        [
            {
                chopAfter: [[ new AttributeTypeAndValue(
                    ObjectIdentifier.fromParts([ 2, 4, 3, 6 ]),
                    utf8('chopBefore:"C=US"'),
                ) ]],
            },
        ],
        null,
        null,
        null,
    ],
];

describe("The subtreeSpec parser", () => {
    test.each(testCases)("Passes test case %s", (input, expected) => {
        const ss = lexSubtreeSpec(input);
        expect(ss).toEqual(expected);
    });
});
