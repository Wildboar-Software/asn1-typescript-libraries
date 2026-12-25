import { BERElement, ObjectIdentifier } from "@wildboar/asn1";
import { DER } from "@wildboar/asn1/functional";
import { AlgorithmIdentifier } from "../modules/AuthenticationFramework/AlgorithmIdentifier.ta.mjs";
import { SIGNED } from "../modules/AuthenticationFramework/SIGNED.ta.mjs";
import type { ListResult } from "../modules/DirectoryAbstractService/ListResult.ta.mjs";
import type { ListResultData } from "../modules/DirectoryAbstractService/ListResultData.ta.mjs";
import { ListResultData_listInfo } from "../modules/DirectoryAbstractService/ListResultData-listInfo.ta.mjs";
import { ListResultData_listInfo_subordinates_Item } from "../modules/DirectoryAbstractService/ListResultData-listInfo-subordinates-Item.ta.mjs";
import {
    AttributeTypeAndValue,
} from "../modules/InformationFramework/AttributeTypeAndValue.ta.mjs";
import { commonName } from "../modules/SelectedAttributeTypes/commonName.oa.mjs";
import { getListEntryCount } from "./getListEntryCount.mjs";

function subordinate (label: string): ListResultData_listInfo_subordinates_Item {
    return new ListResultData_listInfo_subordinates_Item(
        [
            new AttributeTypeAndValue(
                commonName["&id"],
                commonName.encoderFor["&Type"]!({
                    printableString: label,
                }, DER),
            ),
        ],
        false,
        true,
    );
}

/** `wrappers` contained results around `leaf`, not counting `leaf`. */
function wrap (wrappers: number, leaf: ListResult): ListResult {
    let current: ListResult = leaf;
    for (let i = 0; i < wrappers; i++) {
        current = {
            unsigned: {
                uncorrelatedListInfo: [current],
            },
        };
    }
    return current;
}

function listInfo (
    items: ListResultData_listInfo_subordinates_Item[],
): ListResult {
    return {
        unsigned: {
            listInfo: new ListResultData_listInfo(undefined, items),
        },
    };
}

function signedListInfo (
    items: ListResultData_listInfo_subordinates_Item[],
): ListResult {
    const data: ListResultData = {
        listInfo: new ListResultData_listInfo(undefined, items),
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

describe("getListEntryCount", () => {
    it("counts subordinates from an unsigned listInfo", () => {
        expect(getListEntryCount(listInfo([
            subordinate("alpha"),
            subordinate("beta"),
        ]))).toBe(2);
    });

    it("counts zero when listInfo has no subordinates", () => {
        expect(getListEntryCount(listInfo([]))).toBe(0);
    });

    it("counts subordinates from a signed listInfo", () => {
        expect(getListEntryCount(signedListInfo([subordinate("alpha")]))).toBe(1);
    });

    it("sums uncorrelated ListResults, including signed ones", () => {
        const result: ListResult = {
            unsigned: {
                uncorrelatedListInfo: [
                    listInfo([subordinate("alpha"), subordinate("beta")]),
                    {
                        unsigned: {
                            uncorrelatedListInfo: [
                                signedListInfo([subordinate("gamma")]),
                                listInfo([subordinate("delta")]),
                            ],
                        },
                    },
                ],
            },
        };
        expect(getListEntryCount(result)).toBe(4);
    });

    it("returns 0 for an unrecognized ListResultData alternative", () => {
        const result: ListResult = {
            unsigned: new BERElement(),
        };
        expect(getListEntryCount(result)).toBe(0);
    });

    it("counts an entry nested 100 ListResults deep", () => {
        expect(getListEntryCount(wrap(99, listInfo([subordinate("within")])))).toBe(1);
    });

    it("does not enter a 101st contained ListResult", () => {
        expect(getListEntryCount(wrap(100, listInfo([subordinate("beyond")])))).toBe(0);
    });

    it("keeps entries at the depth cap when a sibling chain is deeper", () => {
        const result: ListResult = {
            unsigned: {
                uncorrelatedListInfo: [
                    wrap(98, listInfo([subordinate("kept")])),
                    wrap(99, listInfo([subordinate("dropped")])),
                ],
            },
        };
        expect(getListEntryCount(result)).toBe(1);
    });

    it("honors a lower recursionTTL", () => {
        const nested = wrap(2, listInfo([subordinate("leaf")]));
        expect(getListEntryCount(nested, 2)).toBe(0);
        expect(getListEntryCount(nested, 3)).toBe(1);
    });

    it("sets out.recursionLimited when the budget is exhausted", () => {
        const out: { recursionLimited?: boolean } = {};
        const nested = wrap(2, listInfo([subordinate("leaf")]));
        expect(getListEntryCount(nested, 2, out)).toBe(0);
        expect(out.recursionLimited).toBe(true);
    });

    it("leaves out.recursionLimited unset when the whole tree fits", () => {
        const out: { recursionLimited?: boolean } = {};
        expect(getListEntryCount(listInfo([subordinate("alpha")]), 100, out)).toBe(1);
        expect(out.recursionLimited).toBeUndefined();
    });

    it("still returns a minimum count when a sibling chain exceeds the cap", () => {
        const out: { recursionLimited?: boolean } = {};
        const result: ListResult = {
            unsigned: {
                uncorrelatedListInfo: [
                    wrap(98, listInfo([subordinate("kept")])),
                    wrap(99, listInfo([subordinate("dropped")])),
                ],
            },
        };
        expect(getListEntryCount(result, 100, out)).toBe(1);
        expect(out.recursionLimited).toBe(true);
    });
});
