import { BER, _encodeIA5String, _encodeUTF8String } from "@wildboar/asn1/functional";
import { External, ObjectIdentifier } from "@wildboar/asn1";
import { GeneralSubtree } from "../modules/CertificateExtensions/GeneralSubtree.ta.mjs";
import { NameConstraintsSyntax } from "../modules/CertificateExtensions/NameConstraintsSyntax.ta.mjs";
import { compareGeneralSubtrees } from "./compareGeneralSubtrees.mjs";
import { compareGeneralSubtree } from "./compareGeneralSubtree.mjs";
import { compareNameConstraintsSyntax } from "./compareNameConstraintsSyntax.mjs";
import { compareGeneralName } from "@wildboar/gn";

describe("compareGeneralSubtrees (M18)", () => {
    const a = new GeneralSubtree({ dNSName: "a.example" });
    const b = new GeneralSubtree({ dNSName: "b.example" });

    it("keeps the default ordered comparison", () => {
        expect(compareGeneralSubtrees([a, b], [b, a])).toBe(false);
        expect(compareGeneralSubtrees([a, a], [a, a])).toBe(true);
    });

    it("matches reordered multisets without collapsing repeated subtrees", () => {
        expect(compareGeneralSubtrees([a, a, b], [b, a, a], undefined, false)).toBe(true);
        expect(compareGeneralSubtrees([b, a, a], [a, a, b], undefined, false)).toBe(true);
        expect(compareGeneralSubtrees([a, a, b], [a, b, b], undefined, false)).toBe(false);
        expect(compareGeneralSubtrees([a], [a, a], undefined, false)).toBe(false);
    });

    it.each([
        ["_MAIL", "_mail"],
        ["EXAMPLE.COM", "example.com"],
        ["_MAIL.EXAMPLE.COM", "_mail.example.com"],
    ])("compares SRVName constraint bases case-insensitively", (left, right) => {
        const type = ObjectIdentifier.fromString("1.3.6.1.5.5.7.8.7");
        const base = (value: string) => new GeneralSubtree({
            otherName: new External(type, undefined, undefined, _encodeIA5String(value, BER)),
        });
        expect(compareGeneralSubtrees([base(left)], [base(right)])).toBe(true);
        expect(compareGeneralSubtrees([base(left)], [base(right)], undefined, false)).toBe(true);
    });

    it("includes bounds in each multiset member and accepts numeric INTEGER representations", () => {
        const implicitZero = new GeneralSubtree({ dNSName: "a.example" });
        const explicitZero = new GeneralSubtree({ dNSName: "a.example" }, 0n);
        const baseOnly = new GeneralSubtree({ dNSName: "a.example" }, 0, 0n);
        const deeper = new GeneralSubtree({ dNSName: "a.example" }, 1);
        expect(compareGeneralSubtrees([implicitZero], [explicitZero], undefined, false)).toBe(true);
        expect(compareGeneralSubtrees([implicitZero], [baseOnly], undefined, false)).toBe(false);
        expect(compareGeneralSubtrees([implicitZero], [deeper], undefined, false)).toBe(false);
    });

    it("preserves duplicate permitted subtrees through NameConstraintsSyntax comparison", () => {
        const left = new NameConstraintsSyntax([a, a, b]);
        const right = new NameConstraintsSyntax([b, a, a]);
        expect(compareNameConstraintsSyntax(left, right, undefined, { ignoreSubtreeOrder: true })).toBe(true);
        expect(compareNameConstraintsSyntax(left, right)).toBe(false);
    });

    it.each([
        [{ rfc822Name: "Example.COM" }, { rfc822Name: "example.com" }],
        [{ rfc822Name: ".Example.COM" }, { rfc822Name: ".example.com" }],
        [{ rfc822Name: "User@Example.COM" }, { rfc822Name: "User@example.com" }],
        [{ uniformResourceIdentifier: "Example.COM" }, { uniformResourceIdentifier: "example.com" }],
        [{ uniformResourceIdentifier: ".Example.COM" }, { uniformResourceIdentifier: ".example.com" }],
    ])("compares constraint bases case-insensitively in both modes", (left, right) => {
        const a = new GeneralSubtree(left);
        const b = new GeneralSubtree(right);
        expect(compareGeneralSubtree(a, b)).toBe(true);
        expect(compareGeneralSubtree(b, a)).toBe(true);
        expect(compareGeneralSubtrees([a], [b])).toBe(true);
        expect(compareGeneralSubtrees([a], [b], undefined, false)).toBe(true);
        expect(compareNameConstraintsSyntax(
            new NameConstraintsSyntax([a]), new NameConstraintsSyntax([b]),
            undefined, { ignoreSubtreeOrder: true },
        )).toBe(true);
    });

    it.each([
        [{ rfc822Name: ".example.com" }, { rfc822Name: "example.com" }],
        [{ rfc822Name: "User@example.com" }, { rfc822Name: "user@example.com" }],
        [{ rfc822Name: "user@example.com" }, { rfc822Name: "example.com" }],
        [{ uniformResourceIdentifier: ".example.com" }, { uniformResourceIdentifier: "example.com" }],
        [{ uniformResourceIdentifier: "https://example.com/A" }, { uniformResourceIdentifier: "https://example.com/a" }],
    ])("preserves distinct constraint forms", (left, right) => {
        const a = new GeneralSubtree(left);
        const b = new GeneralSubtree(right);
        expect(compareGeneralSubtree(a, b)).toBe(false);
        expect(compareGeneralSubtrees([a], [b], undefined, false)).toBe(false);
    });

    it("keeps multiset multiplicities and ordinary GeneralName semantics", () => {
        const upper = new GeneralSubtree({ uniformResourceIdentifier: ".Example.com" });
        const lower = new GeneralSubtree({ uniformResourceIdentifier: ".example.com" });
        const other = new GeneralSubtree({ uniformResourceIdentifier: "example.com" });
        expect(compareGeneralSubtrees([upper, upper, other], [other, lower, lower], undefined, false)).toBe(true);
        expect(compareGeneralSubtrees([upper, upper], [lower, other], undefined, false)).toBe(false);
        expect(compareGeneralName(upper.base, lower.base)).toBe(false);
        expect(compareGeneralName({ rfc822Name: "Example.com" }, { rfc822Name: "example.com" })).toBe(false);
    });

    it("does not make non-IA5 constraint bases equal", () => {
        const invalid = new GeneralSubtree({ uniformResourceIdentifier: "K.example" });
        const ascii = new GeneralSubtree({ uniformResourceIdentifier: "k.example" });
        expect(compareGeneralSubtree(invalid, ascii)).toBe(false);
        expect(compareGeneralSubtree(invalid, invalid)).toBe(false);
    });
});
