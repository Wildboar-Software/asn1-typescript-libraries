/**
 * Compare unconditional `replace` / `normalize` with `prepString`.
 *
 * The library scans printable ASCII and other strings of at most 64 code
 * units. Non-ASCII strings map controls and separators in one pass; the short
 * scan skips deletion when it finds no possible deletion. Longer strings that
 * are not printable ASCII keep the unconditional steps.
 *
 * One historical run (Node 22, before Unicode 3.2 preparation), ops/sec of
 * `prepString` divided by the unconditional copy. The copy is local to this
 * file, so the ratios understate the speedup of calling the old function:
 *
 *   exact clean short            8.0x
 *   exact clean internal spaces  3.8x
 *   exact clean long             3.3x
 *   exact dirty whitespace       1.2x
 *   exact dirty map / normalize  1.4x
 *   exact mixed batch            3.8x
 *   exact dns labels             9.1x
 *   exact soft hyphen at end     0.89x
 *   caseFold clean short        10.5x
 *   caseFold clean spaces        6.2x
 *   caseFold clean long          8.9x
 *   caseFold dirty whitespace    1.8x
 *   caseFold dirty map           1.5x
 *   caseFold mixed batch         5.6x
 *   caseFold dns labels         13.2x
 *   caseFold soft hyphen at end  3.1x
 *
 * Run from the repo root:
 *   node packages/dn/bench/prepString.mjs
 *
 * The unconditional copy uses the same Unicode data and prohibition rules as
 * `prepString`. The script throws if they disagree.
 */
import Benchmark from "benchmark";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";

// Source imports use NodeNext's `.mjs` extension; this benchmark runs the
// `.mts` sources directly without requiring a build.
registerHooks({
    resolve(specifier, context, nextResolve) {
        if (
            specifier.startsWith(".")
            && specifier.endsWith(".mjs")
            && context.parentURL?.includes("/packages/dn/src/")
        ) {
            const source = new URL(`${specifier.slice(0, -4)}.mts`, context.parentURL);
            if (existsSync(source)) {
                return { url: source.href, shortCircuit: true };
            }
        }
        return nextResolve(specifier, context);
    },
});
const { prepString } = await import("../src/lib/prepString.mts");
const {
    foldUnicode32,
    leadingMarkUnicode32,
    mappedToNothingUnicode32,
    markUnicode32,
    normalizeUnicode32,
    prohibitedUnicode32,
    separatorsUnicode32,
} = await import("../src/lib/unicode32.mts");

const controlsToSpace = /[\t\n\v\f\r\u0085]/g;

function prepStringUnconditional(str, options) {
    let mapped = str
        .replace(controlsToSpace, " ")
        .replace(mappedToNothingUnicode32, "")
        .replace(separatorsUnicode32, " ");
    if (prohibitedUnicode32.test(mapped)) return undefined;
    if (options?.caseFold === true) {
        mapped = foldUnicode32(mapped);
    }
    mapped = normalizeUnicode32(mapped);
    if (mapped.length === 0 || prohibitedUnicode32.test(mapped) || leadingMarkUnicode32.test(mapped)) {
        return undefined;
    }
    let output = "";
    let pending = false;
    const chars = [...mapped];
    for (let i = 0; i < chars.length; i++) {
        if (chars[i] === " " && !(chars[i + 1] && markUnicode32.test(chars[i + 1]))) {
            pending = true;
        } else {
            if (pending && output) output += " ";
            output += chars[i];
            pending = false;
        }
    }
    return output || " ";
}

function assertAgrees() {
    const optionSets = [undefined, { caseFold: true }];
    const samples = [
        "",
        " ",
        "   ",
        "\t\n",
        "F",
        "Wildboar Software",
        "John Smith",
        "  AbC  DeF ",
        "José García",
        "François Müller",
        "Straße",
        "STRASSE",
        "ẞ",
        "ς",
        "ᾀ",
        "\u{1D400}",
        "\u10A0",
        "\u{10426}",
        "John\tSmith",
        "a\u200B\u00A0b",
        "\u00A0\u0301a",
        "John\u00ADSmith",
        "a\u200Cb",
        "a\uFE00b",
        "\uFB01le",
        "\uFF21",
        "\u00A0\u00A0",
        "\u0001 \u0001 \u0001",
        "HEy there \uDFFF big oi",
        "\uD800\uD800\uDC00",
        "\uD800\uDC00\uDC00",
        "\uFFFD",
        "\u0301a",
        "\u00AD\u0301a",
        "\uFF9Ea",
        "  \r\n \t HEy there  big\r\nboi\u00AD, \x00\x01watchu up 2???",
        "Organizational Unit for the North American Sales Region covering enterprise accounts",
        `clean ${"x".repeat(200)}\u00AD`,
    ];
    for (let c = 0; c <= 0xFFFF; c++) {
        samples.push(String.fromCharCode(c));
        if ((c & 0x7F) === 0) {
            samples.push(`a${String.fromCharCode(c)}b`);
            samples.push(`  ${String.fromCharCode(c)}\t`);
        }
    }
    for (const cp of [
        0x10000, 0x10400, 0x10428, 0x110BD, 0x1F600, 0x1FFFE, 0x20000,
        0xE0001, 0xE0020, 0xE0100, 0xF0000, 0x10FFFD, 0x10FFFF,
    ]) {
        samples.push(String.fromCodePoint(cp));
        samples.push(`a${String.fromCodePoint(cp)}b`);
    }
    let n = 0;
    for (const sample of samples) {
        for (const options of optionSets) {
            const expected = prepStringUnconditional(sample, options);
            const got = prepString(sample, options);
            if (got !== expected) {
                throw new Error(
                    `mismatch caseFold=${!!options?.caseFold} input=${JSON.stringify(sample)} `
                    + `expected=${JSON.stringify(expected)} got=${JSON.stringify(got)}`,
                );
            }
            n++;
        }
    }
    console.log(`prepString agrees with unconditional replace on ${n} cases`);
}

const cleanShort = ["F", "jsmith", "Engineering", "example.com", "People", "sales-west"];
const cleanSpaces = ["Wildboar Software", "John Smith", "Acme Widgets Inc", "José García"];
const cleanLong = ["Organizational Unit for the North American Sales Region covering enterprise accounts"];
const dirtySpace = ["  John  Smith  ", "a  b\t", "\t\n", "trailing "];
const dirtyMap = ["John\u00ADSmith", "a\u200Cb", "a\uFE00b", "\uFB01le", "e\u0301", "\uFF21"];
const mixed = [
    "jsmith", "Engineering", "example.com", "Acme Widgets Inc", "uid12345",
    "José García", "192.0.2.1", "People", "sales-west", "John\u00ADSmith",
];
const dns = ["www", "example", "com", "mail", "ns1", "wildboar", "software"];
const dirtyLate = [`${"a".repeat(80)}b\u00AD`];

let sink;

function runSuite(title, inputs, options) {
    return new Promise((resolve) => {
        console.log(`\n${title}`);
        const suite = new Benchmark.Suite(title);
        suite
            .add("unconditional replace", () => {
                for (let i = 0; i < inputs.length; i++) {
                    sink = prepStringUnconditional(inputs[i], options);
                }
            })
            .add("pre-check", () => {
                for (let i = 0; i < inputs.length; i++) {
                    sink = prepString(inputs[i], options);
                }
            })
            .on("cycle", (event) => {
                console.log(String(event.target));
            })
            .on("complete", function () {
                const fastest = this.filter("fastest").map("name");
                console.log(`Fastest: ${fastest}`);
                resolve(this);
            })
            .run({ async: true, maxTime: 1 });
    });
}

assertAgrees();

if (!process.argv.includes("--check-only")) {
    for (const options of [undefined, { caseFold: true }]) {
        const label = options ? "caseFold" : "exact";
        await runSuite(`${label}: clean short`, cleanShort, options);
        await runSuite(`${label}: clean internal spaces`, cleanSpaces, options);
        await runSuite(`${label}: clean long`, cleanLong, options);
        await runSuite(`${label}: dirty whitespace`, dirtySpace, options);
        await runSuite(`${label}: dirty map / normalize`, dirtyMap, options);
        await runSuite(`${label}: mixed batch`, mixed, options);
        await runSuite(`${label}: dns labels`, dns, options);
        await runSuite(`${label}: soft hyphen at end of 81 chars`, dirtyLate, options);
    }
}

void sink;
