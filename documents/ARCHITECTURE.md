# Diff architecture

**Scope:** What `@noldova/diff` is, its API and boundaries, how it builds, and the decisions behind its algorithms.

## What it is

`@noldova/diff` is Noldova's diff package: line and character diffs, the pairs of alike lines in a change, and a 3-way merge of line sequences.
It is framework-free and holds no DOM, so it runs in Node, a page or a worker; it is shaped as a package of CONTEXT, Noldova's base framework (`@noldova/context.*`), so it can move into CONTEXT later.
It names no app or editor; its first user is Noldova's code editor, whose diff and merge views are built over it.

## API

- `TextDiff.lines(original, modified)` gives the changes between two lists of lines, each a `DiffChange` with the original's and the modified side's line ranges.
- `TextDiff.characters(original, modified)` gives the changes between two strings, by character, in the same form.
- `LineMatcher.match(original, modified)` pairs the alike lines of a change's two sides, each pair a `LineMatch` that says whether it's certain; `LineMatcher.steps` does it in steps.
  `LineMatcher.bounds(original, modified)` gives the two outermost of the matches that are as good, a `LineMatchBounds`. All three give null for a change too large to compare.
- `Merge3.lines(base, ours, theirs)` splits a base and two sides into regions: unchanged, changed in ours, changed in theirs, changed the same way on both, and conflicting; changes from both sides that overlap or touch form one conflict.

## Build

The build is CONTEXT's, `scripts/build.ts` with the scripts beside it, with `scripts/config.ts` naming the one package.
`npm run build` compiles `src/noldova.diff/src` with TypeScript into `_build/node/noldova.diff`, beside a copy of the handwritten declarations `src/api/index.d.ts`, the package's README and the repository's LICENSE, writes its manifest from `src/noldova.diff/package.json` with `__VERSION__` set to the version `version.json` holds and the checkout's commit as `gitHead`, packs it with `npm pack` into `_packages`, and installs the archive at the root with `npm install --no-save`.
The manifest's entry is `api/index.js`, with `api/index.d.ts`, and its peers, `@noldova/context.core` and `@noldova/context.exceptions`, are `>=0.0.12 <0.1.0`; `npm run build --silent -- --list-copies` lists the files the build copies into the package and builds nothing.

## Performance

The tests count the work rather than time it, so a slower or busier machine can't fail them, and a change that makes the work grow with the text does.

- A line diff of two 20,000-line texts with scattered changes reads each line about twice, and no more often per line than in texts half as long: `TextDiffTests.diffsTwo20000LineTextsWithScatteredChangesReadingEachLineAFewTimesNoMoreOftenThanInTextsHalfAsLong`.
- A merge of three such texts reads each line about three times, by the same bound: `Merge3Tests.mergesThree20000LineTextsWithScatteredChangesReadingEachLineAFewTimesNoMoreOftenThanInTextsHalfAsLong`.
- A line diff of two 2,000-line texts over a few repeated lines, with half the lines changed, reads each line under 400 times, and no more often per line than in texts half as long: `TextDiffTests.diffsRepetitiveTextsWithHalfTheirLinesChangedValidlyReadingEachLineNoMoreOftenThanInTextsHalfAsLong`.
- A character diff of two 50,000-character lines with many changed characters reads each character under 5 times, where a search without anchors reads each over 13 times: `TextDiffTests.diffsALongLineWithManyChangedCharactersValidlyReadingEachCharacterFewerThan5Times`.
- Each test counts the reads of the arrays the diff takes, allows under 6 reads per line for scattered changes, and the line tests fail when the reads per line grow by more than a quarter from the half-length texts to the full ones.
- Diffs whose search the cost cap ends stay valid: applying the changes to the original gives the modified text, by `TextDiffTests.keepsDiffsOfRandomTextsValidOnceTheCostCapEndsTheSearch`.

## Testing

- The tests are `@noldova/context.testing` test classes, compiled by `src/noldova.diff/tests/tsconfig.json` into `_build/node/noldova.diff.tests` and run in Node on Linux, macOS and Windows against the installed package, which they import by its name, as an app does; `npm test` fails unless they run every block of the installed package, `api/index.js` included.
- The scripts' own tests, under `scripts/tests`, run in the same suite, as CONTEXT's do.

## Decisions

- **Myers with patience anchors.** `TextDiff.lines` and `TextDiff.characters` diff by Myers' linear-space algorithm, which gives the shortest edit unless one of the limits below cuts it short; the changes always turn the original into the modified text.
  A region over 2,048 lines first splits at lines that occur once on each side, in their longest common order, as patience diff does, so a 100,000-line diff stays near-linear, at the cost of a shortest edit for such regions.
- **A cost cap.** A bisect that hasn't met its other half after 256 rounds splits at the point either search reached furthest, so texts with many changes stay near-linear, at the cost of a shortest edit for such regions; the changes still turn the original into the modified text.
  The regions are diffed from a work list rather than by recursion, so a long text can't overflow the stack, and a region a bisect made doesn't look for anchors again.
- **Typed-array counts.** The anchor pass counts lines in `Int32Array`s indexed by line id, cleared by a generation stamp rather than refilled, instead of in maps.
- **Words first.** `TextDiff.characters` diffs texts over 2,048 characters by words, runs of letters, digits and underscores, and the single characters between them, then each changed span by character, so a long line with many changes costs about as much as its changed words.
- **Alike lines.** `LineMatcher` pairs the lines of a change's two sides that share more than half of their words, in order on both sides, with the greatest total share, by dynamic programming over every two lines.
  Where more than one match is as good, it takes a pair as soon as a best match holds one, so a view always lines up the same lines.
  A pair is certain when no other pair of any best match crosses it or shares a line with it: a best match without the pair would hold such a pair, or could add this one.
  How alike two lines are is one whole number: the share of their words that both have, times 32,607,253,879,200, rounded once.
  The rounded number is the definition of "best": a best match is one with the greatest total of them, and matches are as good only when their totals are the same. Nothing finer counts.
  Totals are exact, since 200 pairs, the most a change under the limit can have, stay within the safe integers, while a tolerance would let matches through that lie outside the two outermost.
  Equal shares give the same number, however many words the lines have, and a greater share never gives a smaller one.
  Every count of up to 30 words divides the scale, so for such pairs the number is the exact share, and everyday ties of short lines stay ties: 1 + 2/3 is the same as 5/6 + 5/6, which a scale of a million would split.
  Every best match lies between two outermost ones, `LineMatcher.bounds`: where a match crossed one of them, the two could be joined there into a best match further out.
  So a line that both put at one place has that place in every best match, also where its neighbors' pairs aren't certain.
  It is here rather than in an editor so that a view and a tool that writes files by the pairs, such as one that stages lines, follow one rule.
- **Its own package.** Diff and 3-way merge are general capabilities with no editor types, so they live in their own repository and package, which an app or editor installs from npm, pinned exactly.
