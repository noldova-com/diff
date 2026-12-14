/**
 * @license
 * Copyright (c) Noldova.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

import "@noldova/context.core";
import { Assert, TestClass, TestMethod } from "@noldova/context.testing";
import { type DiffChange, LineMatch, type LineMatchBounds, LineMatcher, TextDiff } from "@noldova/diff";

import { Random } from "../support/random.js";

@TestClass
export class LineMatcherTests {
  @TestMethod
  public linesUpTheUnchangedLoopOfAFunctionRewrittenAroundIt(): void {
    const loop: string = "  for (const item of items) {\n    total += item.size;\n    count++;\n  }";

    LineMatcherTests.check(["0-2>0-5", "6-6>9-10 6-7>10-11"],
      `function a(items) {\n  const total = 0;\n${loop}\n  return total;\n}`,
      `async function b(source) {\n  const items = await source.read();\n  if (items.length === 0) {\n    return 0;\n  }\n${loop}\n  log(total);\n`
        + "  return total / count;\n}");
  }

  @TestMethod
  public pairsTheLinesOfAChangeThatShareMoreThanHalfOfTheirWords(): void {
    LineMatcherTests.check(["0-0>0-2 0-1>2-3 1-2>3-4 2-3>4-5"],
      "const name = read(a);\nconst size = measure(name);\nuse(name, size);",
      "log(\"start\");\nflush();\nconst name = await read(a);\nconst size = measure(name, 1);\nuse(name, size, 2);");
    LineMatcherTests.check(["0-1>0-1 1-3>1-2"], "one(a, b);\ntwo(c, d);\ngone();", "one(a, x);\ntwo(c, d, e);");
    LineMatcherTests.check(["0-1>0-2"], "if (a) {", "while (b) {\nif (c) {");
  }

  @TestMethod
  public keepsALineMovedWithinABlockRemovedAndAdded(): void {
    LineMatcherTests.check(["1-2>1-1", "4-4>3-4"], "start();\nopen(file);\nread(file);\ncheck(file);\nstop();",
      "start();\nread(file);\ncheck(file);\nopen(file);\nstop();");
  }

  @TestMethod
  public keepsAnUnchangedBraceOrBlankLineBetweenTwoReplacedBlocksUnchanged(): void {
    LineMatcherTests.check(["0-2>0-3", "4-6>5-7"], "if (a) {\n  one();\n}\n\ntwo();\nthree();", "while (b) {\n  four();\n  five();\n}\n\nsix();\nseven();");
  }

  @TestMethod
  public countsLettersOfEveryScriptDigitsMarksUnderscoresAndDollarSignsAsWordsAndNoOtherSign(): void {
    Assert.areEqual("0>0", LineMatcherTests.pairs(["été_1 $x naïve"], ["$x; été_1"]));
    Assert.areEqual("", LineMatcherTests.pairs(["{ } => ;"], ["{ } => ;"]));
    Assert.areEqual("", LineMatcherTests.pairs(["a b"], ["a c"]));
  }

  @TestMethod
  public findsNoPairWhereASideIsEmpty(): void {
    Assert.areEqual(0, LineMatcher.match([], ["a"])?.length);
    Assert.areEqual(0, LineMatcher.match(["a"], [])?.length);
  }

  @TestMethod
  public saysThatAPairIsNotCertainWhenItsLineIsAsMuchLikeAnother(): void {
    Assert.areEqual("0>1", LineMatcherTests.pairs(["return x;"], ["log(x);", "return y x;"]));
    Assert.areEqual("0>0?", LineMatcherTests.pairs(["return x a;"], ["return x b;", "return x c;"]));
    Assert.areEqual("0>0? 2>2", LineMatcherTests.pairs(["use a b c", "use a b d", "end of it"], ["use a b e", "other", "end of them it"]));
    Assert.areEqual("0>0 1>1? 3>2", LineMatcherTests.pairs(["start of it", "use a b c", "use a b d", "end of it"],
      ["start of it all", "use a b e", "end of it all"]));
  }

  @TestMethod
  public givesABestMatchOfRandomChangesAndCallsCertainOnlyThePairsEveryBestMatchHolds(): void {
    const random: Random = new Random(63);
    let certain: number = 0;
    let uncertain: number = 0;
    for (let round = 0; round < 1500; round++) {
      const lineOf = (): string => Array.from({ length: 1 + random.next(4) }, () => "abcde".charAt(random.next(5))).join(" ");
      const original: readonly string[] = Array.from({ length: 1 + random.next(4) }, lineOf);
      const modified: readonly string[] = Array.from({ length: 1 + random.next(4) }, lineOf);
      const best: readonly (readonly LineMatch[])[] = LineMatcherTests.bestMatches(original, modified);
      const inEvery = (pair: LineMatch): boolean => best.every(t => t.some(other => other.original === pair.original && other.modified === pair.modified));
      const found: readonly LineMatch[] = LineMatcher.match(original, modified) ?? [];
      const text: string = JSON.stringify({ original, modified, found });

      Assert.isTrue(best.some(t => LineMatcherTests.keysOf(t) === LineMatcherTests.keysOf(found)), `Not a best match: ${text}`);
      Assert.isTrue(found.every(t => t.isCertain === inEvery(t)), `Not certain as it says: ${text}`);
      certain += found.filter(t => t.isCertain).length;
      uncertain += found.filter(t => !t.isCertain).length;
    }

    Assert.isTrue(certain > 500 && uncertain > 100, `${certain} certain, ${uncertain} not`);
  }

  @TestMethod
  public givesTheMatchesThatPutEachModifiedLineAsEarlyAndAsLateAsAnyBestMatchDoes(): void {
    Assert.areEqual("0>2? | 0>1?", LineMatcherTests.boundsOf(["return read(x);"], ["log(x);", "return read(y);", "return read(z);"]));
    Assert.areEqual("0>0? | 1>0?", LineMatcherTests.boundsOf(["use a b c", "use a b d"], ["use a b e"]));
    Assert.areEqual("0>0 1>2? | 0>0 1>1?", LineMatcherTests.boundsOf(["use a b c", "read d e f"], ["use a b x", "read d e g", "read d e h"]));
    Assert.areEqual("0>1 | 0>1", LineMatcherTests.boundsOf(["return x;"], ["log(x);", "return y x;"]));
    Assert.areEqual(" | ", LineMatcherTests.boundsOf(["a"], ["b"]));
    Assert.areEqual(" | ", LineMatcherTests.boundsOf([], ["b"]));
  }

  @TestMethod
  public givesNoBoundsForAChangeOfTooManyLines(): void {
    Assert.isTrue(Object.isNull(LineMatcher.bounds(Array.from({ length: 200 }, () => "a"), Array.from({ length: 201 }, () => "a"))));
  }

  @TestMethod
  public takesTheBetterOfTwoMatchesThatDifferByLessThanABillionth(): void {
    const line = LineMatcherTests.lineOf;
    const original: readonly string[] = [line("a91"), line("b67"), line("c91"), line("d67")];
    const modified: readonly string[] = [line("a59", "x79"), line("a63", "b58", "x9"), line("b55", "x84"),
      line("c59", "y79"), line("c63", "d58", "y9"), line("d55", "y84")];

    Assert.areEqual("0>0 1>1 2>3 3>4", LineMatcherTests.pairs(original, modified));
    Assert.areEqual("0>0 1>1 2>3 3>4 | 0>0 1>1 2>3 3>4", LineMatcherTests.boundsOf(original, modified));
  }

  @TestMethod
  public countsMatchesAsAsGoodWhenTheirPairsShareDifferentPartsWithTheSameTotal(): void {
    const line = LineMatcherTests.lineOf;

    // 2/3 and 5/6 against 3/4 and 3/4.
    Assert.areEqual("0>1? 1>2? | 0>0? 1>1?", LineMatcherTests.boundsOf(["a b c", "a b c d e f g"], ["a b z", "a b c d e", "b c d e f g x y z"]));
    // 1 and 2/3 against 5/6 and 5/6, which a scale of a million would tell apart.
    Assert.areEqual("0>1? 1>2? | 0>0? 1>1?",
      LineMatcherTests.boundsOf(["a b c d e f", "a b c d e g"], ["a b c d e x", "a b c d e f", "a b c g y z"]));
    // 18 and 22 parts of 31 against 20 and 20, whose scores are rounded.
    Assert.areEqual("0>1? 1>2? | 0>0? 1>1?",
      LineMatcherTests.boundsOf([line("a15"), line("a5", "b10")], [line("a9", "x7"), line("a10", "b6"), line("b10", "x6")]));
  }

  @TestMethod
  public scoresEqualSharesOfDifferentCountsOfWordsTheSame(): void {
    const line = LineMatcherTests.lineOf;
    // Both share 20 parts of 37 with the other side's line.
    const [one, long, short] = [line("a20"), line("a20", "x34"), line("a10", "y7")];

    Assert.areEqual("0>1? | 0>0?", LineMatcherTests.boundsOf([one], [long, short]));
    Assert.areEqual("0>1? | 0>0?", LineMatcherTests.boundsOf([one], [short, long]));
    Assert.areEqual("0>0? | 1>0?", LineMatcherTests.boundsOf([long, short], [one]));
    Assert.areEqual("0>0? | 1>0?", LineMatcherTests.boundsOf([short, long], [one]));
  }

  @TestMethod
  public boundsThePlaceOfEachModifiedLineInEveryBestMatchOfRandomChanges(): void {
    const random: Random = new Random(71);
    let same: number = 0;
    let apart: number = 0;
    for (let round = 0; round < 1500; round++) {
      const lineOf = (): string => Array.from({ length: 1 + random.next(4) }, () => "abcde".charAt(random.next(5))).join(" ");
      const original: readonly string[] = Array.from({ length: 1 + random.next(4) }, lineOf);
      const modified: readonly string[] = Array.from({ length: 1 + random.next(4) }, lineOf);
      const best: readonly (readonly LineMatch[])[] = LineMatcherTests.bestMatches(original, modified);
      const bounds: LineMatchBounds | null = LineMatcher.bounds(original, modified);
      const [earliest, latest] = [bounds?.earliest ?? [], bounds?.latest ?? []];
      const text: string = JSON.stringify({ original, modified, earliest, latest });

      for (const outermost of [earliest, latest])
        Assert.isTrue(best.some(t => LineMatcherTests.keysOf(t) === LineMatcherTests.keysOf(outermost)), `Not a best match: ${text}`);
      for (const column of modified.keys()) {
        const places: readonly number[] = best.map(t => LineMatcherTests.placeOf(t, column, original.length));
        const [least, most] = [LineMatcherTests.placeOf(earliest, column, original.length), LineMatcherTests.placeOf(latest, column, original.length)];
        Assert.areEqual(`${Math.min(...places)} ${Math.max(...places)}`, `${least} ${most}`, `Not the places of line ${column}: ${text}`);
        same += best.length > 1 && least === most ? 1 : 0;
        apart += least < most ? 1 : 0;
      }
    }

    Assert.isTrue(same > 50 && apart > 50, `${same} at one place, ${apart} not`);
  }

  @TestMethod
  public stepsThroughAChangeLineByLineAndDoesNotCompareOneOfTooManyLines(): void {
    const lines = (count: number, suffix: string): readonly string[] => Array.from({ length: count }, (_, i) => `same words ${i}${suffix}`);

    Assert.areEqual("203 steps, 200 pairs", LineMatcherTests.run(lines(200, ""), lines(200, "x")));
    Assert.areEqual("0 steps, not compared", LineMatcherTests.run(lines(200, ""), lines(201, "x")));
  }

  @TestMethod
  public comparesNoWordsOfTwoLinesWhoseWordCountsRuleOutAMatch(): void {
    const words = (count: number): string => Array.from({ length: count }, (_, i) => `w${i}`).join(" ");
    const short: readonly string[] = Array.from({ length: 10_000 }, (_, i) => `w${i} w${i + 1} w${i + 2}`);

    Assert.areEqual("3 steps, 0 pairs", LineMatcherTests.run([words(9000)], short));
    Assert.areEqual("10002 steps, 0 pairs", LineMatcherTests.run(short, [words(9000)]));
  }

  @TestMethod
  public pausesByTheWordsItComparesAndDoesNotCompareAChangeOfTooMany(): void {
    const lines = (count: number, words: number, suffix: string): readonly string[] => Array.from({ length: count }, () => `${"w ".repeat(words)}${suffix}`);

    Assert.areEqual("4 steps, 2 pairs", LineMatcherTests.run(lines(2, 16_383, "a"), lines(2, 16_383, "b")));
    Assert.areEqual("12 steps, not compared", LineMatcherTests.run(lines(40, 6399, "a"), lines(40, 6399, "b")));
  }

  private static run(original: readonly string[], modified: readonly string[]): string {
    const steps: Generator<void, readonly LineMatch[] | null, void> = LineMatcher.steps(original, modified);
    let count: number = 0;
    let step: IteratorResult<void, readonly LineMatch[] | null> = steps.next();
    while (step.done !== true) {
      count++;
      step = steps.next();
    }
    return `${count} steps, ${Object.isNull(step.value) ? "not compared" : `${step.value.length} pairs`}`;
  }

  private static pairs(original: readonly string[], modified: readonly string[]): string {
    return (LineMatcher.match(original, modified) ?? []).map(t => `${t.original}>${t.modified}${t.isCertain ? "" : "?"}`).join(" ");
  }

  // A line of words given by their letter and how often each comes, such as "a3".
  private static lineOf(...counts: readonly string[]): string {
    return counts.flatMap(t => Array.from({ length: Number(t.slice(1)) }, () => t.charAt(0))).join(" ");
  }

  private static boundsOf(original: readonly string[], modified: readonly string[]): string {
    const bounds: LineMatchBounds | null = LineMatcher.bounds(original, modified);
    return [bounds?.earliest ?? [], bounds?.latest ?? []].map(t => t.map(u => `${u.original}>${u.modified}${u.isCertain ? "" : "?"}`).join(" ")).join(" | ");
  }

  // How many original lines come before a modified one: those up to its own one, or up to the next pair's.
  private static placeOf(match: readonly LineMatch[], modified: number, count: number): number {
    const next: LineMatch | undefined = match.find(t => t.modified >= modified);
    if (Object.isUndefined(next))
      return count;
    return next.modified === modified ? next.original + 1 : next.original;
  }

  private static keysOf(match: readonly LineMatch[]): string {
    return match.map(t => `${t.original}>${t.modified}`).join(" ");
  }

  // The changes of two texts, each split before its pairs, as the code editor's diff view lines them up.
  private static check(expected: readonly string[], original: string, modified: string): void {
    const before: readonly string[] = original.split("\n").map(t => t.trim());
    const after: readonly string[] = modified.split("\n").map(t => t.trim());

    Assert.areEqual(expected.join(", "), TextDiff.lines(before, after).map(t => LineMatcherTests.sections(t, before, after)).join(", "));
  }

  private static sections(change: DiffChange, original: readonly string[], modified: readonly string[]): string {
    const sections: string[] = [];
    let originalStart: number = change.originalStart;
    let modifiedStart: number = change.modifiedStart;
    const pairs: readonly LineMatch[] | null = LineMatcher.match(original.slice(change.originalStart, change.originalEnd),
      modified.slice(change.modifiedStart, change.modifiedEnd));
    for (const pair of pairs ?? []) {
      const originalEnd: number = change.originalStart + pair.original;
      const modifiedEnd: number = change.modifiedStart + pair.modified;
      if (originalEnd > originalStart || modifiedEnd > modifiedStart)
        sections.push(`${originalStart}-${originalEnd}>${modifiedStart}-${modifiedEnd}`);
      originalStart = originalEnd;
      modifiedStart = modifiedEnd;
    }
    return [...sections, `${originalStart}-${change.originalEnd}>${modifiedStart}-${change.modifiedEnd}`].join(" ");
  }

  private static bestMatches(original: readonly string[], modified: readonly string[]): readonly (readonly LineMatch[])[] {
    const all: readonly (readonly LineMatch[])[] = LineMatcherTests.everyMatch(original, modified, 0, 0);
    const most: number = Math.max(...all.map(t => LineMatcherTests.totalOf(t, original, modified)));
    return all.filter(t => LineMatcherTests.totalOf(t, original, modified) === most);
  }

  private static everyMatch(original: readonly string[], modified: readonly string[], row: number, column: number): readonly (readonly LineMatch[])[] {
    const matches: (readonly LineMatch[])[] = [[]];
    for (let i = row; i < original.length; i++) {
      for (let j = column; j < modified.length; j++) {
        if (LineMatcherTests.likenessOf(original, modified, i, j) > 0)
          matches.push(...LineMatcherTests.everyMatch(original, modified, i + 1, j + 1).map(t => [new LineMatch(i, j, true), ...t]));
      }
    }
    return matches;
  }

  private static totalOf(match: readonly LineMatch[], original: readonly string[], modified: readonly string[]): number {
    return match.reduce((total, t) => total + LineMatcherTests.likenessOf(original, modified, t.original, t.modified), 0);
  }

  // The share of both lines' words as the matcher's own number, which defines a best match.
  private static likenessOf(original: readonly string[], modified: readonly string[], row: number, column: number): number {
    const left: readonly string[] = String(original[row]).split(" ");
    const right: string[] = String(modified[column]).split(" ");
    const count: number = left.length + right.length;
    let shared: number = 0;
    for (const word of left) {
      const at: number = right.indexOf(word);
      if (at >= 0) {
        right.splice(at, 1);
        shared++;
      }
    }
    return 4 * shared > count ? Math.round(2 * shared / count * 32_607_253_879_200) : 0;
  }
}
