import { BERElement, ObjectIdentifier } from "@wildboar/asn1";
import { DER } from "@wildboar/asn1/functional";
import { AlgorithmIdentifier } from "../modules/AuthenticationFramework/AlgorithmIdentifier.ta.mjs";
import { SIGNED } from "../modules/AuthenticationFramework/SIGNED.ta.mjs";
import { EntryInformation } from "../modules/DirectoryAbstractService/EntryInformation.ta.mjs";
import type { SearchResult } from "../modules/DirectoryAbstractService/SearchResult.ta.mjs";
import type { SearchResultData } from "../modules/DirectoryAbstractService/SearchResultData.ta.mjs";
import { SearchResultData_searchInfo } from "../modules/DirectoryAbstractService/SearchResultData-searchInfo.ta.mjs";
import {
    AttributeTypeAndValue,
} from "../modules/InformationFramework/AttributeTypeAndValue.ta.mjs";
import { commonName } from "../modules/SelectedAttributeTypes/commonName.oa.mjs";
import { getSearchEntryCount } from "./getSearchEntryCount.mjs";
import { asDITDescending } from "@wildboar/dn";

function entry (label: string): EntryInformation {
    return new EntryInformation({
        rdnSequence: asDITDescending([
            [
                new AttributeTypeAndValue(
                    commonName["&id"],
                    commonName.encoderFor["&Type"]!({
                        printableString: label,
                    }, DER),
                ),
            ],
        ]),
    });
}

/** `wrappers` contained results around `leaf`, not counting `leaf`. */
function wrap (wrappers: number, leaf: SearchResult): SearchResult {
    let current: SearchResult = leaf;
    for (let i = 0; i < wrappers; i++) {
        current = {
            unsigned: {
                uncorrelatedSearchInfo: [current],
            },
        };
    }
    return current;
}

function searchInfo (items: EntryInformation[]): SearchResult {
    return {
        unsigned: {
            searchInfo: new SearchResultData_searchInfo(undefined, items),
        },
    };
}

function signedSearchInfo (items: EntryInformation[]): SearchResult {
    const data: SearchResultData = {
        searchInfo: new SearchResultData_searchInfo(undefined, items),
    };
    return {
        signed: new SIGNED(
            data,
            new AlgorithmIdentifier(
                ObjectIdentifier.fromString("1.2.840.113549.1.1.11"),
            ),
            new Uint8ClampedArray(0),
        ),
    };
}

describe("getSearchEntryCount", () => {
    it("counts entries from an unsigned searchInfo", () => {
        expect(getSearchEntryCount(searchInfo([
            entry("alpha"),
            entry("beta"),
        ]))).toBe(2);
    });

    it("counts zero when searchInfo has no entries", () => {
        expect(getSearchEntryCount(searchInfo([]))).toBe(0);
    });

    it("counts entries from a signed searchInfo", () => {
        expect(getSearchEntryCount(signedSearchInfo([entry("alpha")]))).toBe(1);
    });

    it("sums uncorrelated SearchResults, including signed ones", () => {
        const result: SearchResult = {
            unsigned: {
                uncorrelatedSearchInfo: [
                    searchInfo([entry("alpha"), entry("beta")]),
                    {
                        unsigned: {
                            uncorrelatedSearchInfo: [
                                signedSearchInfo([entry("gamma")]),
                                searchInfo([entry("delta")]),
                            ],
                        },
                    },
                ],
            },
        };
        expect(getSearchEntryCount(result)).toBe(4);
    });

    it("returns 0 for an unrecognized SearchResultData alternative", () => {
        const result: SearchResult = {
            unsigned: new BERElement(),
        };
        expect(getSearchEntryCount(result)).toBe(0);
    });

    it("counts an entry nested 100 SearchResults deep", () => {
        expect(getSearchEntryCount(wrap(99, searchInfo([entry("within")])))).toBe(1);
    });

    it("does not enter a 101st contained SearchResult", () => {
        expect(getSearchEntryCount(wrap(100, searchInfo([entry("beyond")])))).toBe(0);
    });

    it("keeps entries at the depth cap when a sibling chain is deeper", () => {
        const result: SearchResult = {
            unsigned: {
                uncorrelatedSearchInfo: [
                    wrap(98, searchInfo([entry("kept")])),
                    wrap(99, searchInfo([entry("dropped")])),
                ],
            },
        };
        expect(getSearchEntryCount(result)).toBe(1);
    });

    it("honors a lower recursionTTL", () => {
        const nested = wrap(2, searchInfo([entry("leaf")]));
        expect(getSearchEntryCount(nested, 2)).toBe(0);
        expect(getSearchEntryCount(nested, 3)).toBe(1);
    });

    it("sets out.recursionLimited when the budget is exhausted", () => {
        const out: { recursionLimited?: boolean } = {};
        const nested = wrap(2, searchInfo([entry("leaf")]));
        expect(getSearchEntryCount(nested, 2, out)).toBe(0);
        expect(out.recursionLimited).toBe(true);
    });

    it("leaves out.recursionLimited unset when the whole tree fits", () => {
        const out: { recursionLimited?: boolean } = {};
        expect(getSearchEntryCount(searchInfo([entry("alpha")]), 100, out)).toBe(1);
        expect(out.recursionLimited).toBeUndefined();
    });

    it("still returns a minimum count when a sibling chain exceeds the cap", () => {
        const out: { recursionLimited?: boolean } = {};
        const result: SearchResult = {
            unsigned: {
                uncorrelatedSearchInfo: [
                    wrap(98, searchInfo([entry("kept")])),
                    wrap(99, searchInfo([entry("dropped")])),
                ],
            },
        };
        expect(getSearchEntryCount(result, 100, out)).toBe(1);
        expect(out.recursionLimited).toBe(true);
    });
});
