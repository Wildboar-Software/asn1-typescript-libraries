import { DER, _encodeUTF8String } from "@wildboar/asn1/functional";
import { EntryInformation } from "../modules/DirectoryAbstractService/EntryInformation.ta.mjs";
import { Attribute } from "../modules/InformationFramework/Attribute.ta.mjs";
import { AttributeTypeAndValue } from "../modules/InformationFramework/AttributeTypeAndValue.ta.mjs";
import type { Name } from "../modules/InformationFramework/Name.ta.mjs";
import { commonName } from "../modules/SelectedAttributeTypes/commonName.oa.mjs";
import { description } from "../modules/SelectedAttributeTypes/description.oa.mjs";
import { dedupeEntries } from "./dedupeEntries.mjs";
import { asDITDescending } from "@wildboar/dn";

const alice: Name = {
    rdnSequence: asDITDescending([
        [
            new AttributeTypeAndValue(
                commonName["&id"],
                _encodeUTF8String("Alice", DER),
            ),
        ],
    ]),
};

function entry (
    label: string,
    derivedEntry: boolean = false,
): EntryInformation {
    return new EntryInformation(
        alice,
        true,
        [{ attribute: new Attribute(description["&id"], [_encodeUTF8String(label, DER)]) }],
        false,
        false,
        derivedEntry,
    );
}

describe("dedupeEntries", () => {
    it("never de-duplicates derived entries except when they are the same object", () => {
        const phone = entry("Phone", true);
        const laptop = entry("Laptop", true);
        const sameContent = entry("Phone", true);
        const ordinary = entry("Person");

        const fromArray = [...dedupeEntries([
            phone,
            laptop,
            sameContent,
            ordinary,
            phone,
        ])];
        expect(fromArray).toHaveLength(4);
        expect(fromArray).toContain(phone);
        expect(fromArray).toContain(laptop);
        expect(fromArray).toContain(sameContent);
        expect(fromArray).toContain(ordinary);

        const fromIterator = [...dedupeEntries([
            phone,
            laptop,
            sameContent,
            ordinary,
            phone,
        ].values())];
        expect(fromIterator).toHaveLength(4);
        expect(fromIterator).toContain(phone);
        expect(fromIterator).toContain(laptop);
        expect(fromIterator).toContain(sameContent);
        expect(fromIterator).toContain(ordinary);
    });
});
