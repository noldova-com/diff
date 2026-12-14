/**
 * @license
 * Copyright (c) Noldova.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * What a region of a 3-way merge holds, compared with the base.
 */
export declare enum MergeRegionKind {
  /**
   * Neither side changed these lines.
   */
  Unchanged = "Unchanged",
  /**
   * Only ours changed these lines.
   */
  Ours = "Ours",
  /**
   * Only theirs changed these lines.
   */
  Theirs = "Theirs",
  /**
   * Both sides made the same change.
   */
  Both = "Both",
  /**
   * The sides changed these lines differently, or their changes touch.
   */
  Conflict = "Conflict"
}

/**
 * One change of a diff: the span `originalStart` to `originalEnd` of the original becomes the span
 * `modifiedStart` to `modifiedEnd` of the modified sequence; either span may be empty.
 *
 * @example
 * ```ts
 * import { TextDiff } from "@noldova/diff";
 *
 * const [change] = TextDiff.lines(["a", "b"], ["a", "x"]);
 * change.originalStart; // 1
 * change.modifiedLength; // 1
 * ```
 */
export declare class DiffChange {
  /**
   * Where the change starts in the original sequence.
   */
  public readonly originalStart: number;

  /**
   * Where the change ends in the original sequence, exclusive.
   */
  public readonly originalEnd: number;

  /**
   * Where the change starts in the modified sequence.
   */
  public readonly modifiedStart: number;

  /**
   * Where the change ends in the modified sequence, exclusive.
   */
  public readonly modifiedEnd: number;

  /**
   * Initializes the change from its two spans. The spans are taken as given, unchecked.
   *
   * @param originalStart Where the change starts in the original sequence, from 0.
   * @param originalEnd Where the change ends in the original sequence, exclusive; equal to `originalStart` when the change only adds.
   * @param modifiedStart Where the change starts in the modified sequence, from 0.
   * @param modifiedEnd Where the change ends in the modified sequence, exclusive; equal to `modifiedStart` when the change only removes.
   * @example
   * ```ts
   * import { DiffChange } from "@noldova/diff";
   *
   * new DiffChange(1, 2, 1, 1).originalLength; // 1
   * ```
   */
  public constructor(originalStart: number, originalEnd: number, modifiedStart: number, modifiedEnd: number);

  /**
   * How many items of the original the change removes.
   */
  public get originalLength(): number;

  /**
   * How many items of the modified sequence the change adds.
   */
  public get modifiedLength(): number;
}

/**
 * Two lines of a change that are alike, one of each side.
 */
export declare class LineMatch {
  /**
   * The line of the original side, counted from 0.
   */
  public readonly original: number;

  /**
   * The line of the modified side, counted from 0.
   */
  public readonly modified: number;

  /**
   * Whether every match that is as good holds the pair. A caller that shows the lines can take any pair; one that writes a file by them should
   * take only a certain one.
   */
  public readonly isCertain: boolean;

  /**
   * Initializes the pair. The values are taken as given, unchecked.
   *
   * @param original The line of the original side, from 0.
   * @param modified The line of the modified side, from 0.
   * @param isCertain Whether every match that is as good holds the pair.
   * @example
   * ```ts
   * import { LineMatch } from "@noldova/diff";
   *
   * new LineMatch(0, 1, true).modified; // 1
   * ```
   */
  public constructor(original: number, modified: number, isCertain: boolean);
}

/**
 * The two outermost of the matches of a change that are as good: every other one puts each modified line between the places these two give it.
 * A modified line's place is the number of original lines that come before it: those up to its own one, or, where it has none, up to the next
 * pair's. Where no pair follows either, all of them do.
 *
 * @remarks
 * A caller that writes a file by a match can write a line where both put it at one place among the lines it keeps, and has no sure place for it
 * where they don't.
 */
export declare class LineMatchBounds {
  /**
   * The match that puts each modified line as early among the original ones as any does.
   */
  public readonly earliest: readonly LineMatch[];

  /**
   * The match that puts each modified line as late among the original ones as any does.
   */
  public readonly latest: readonly LineMatch[];

  /**
   * Initializes the bounds. The values are taken as given, unchecked.
   *
   * @param earliest The match that puts each modified line as early as any does.
   * @param latest The match that puts each modified line as late as any does.
   * @example
   * ```ts
   * import { LineMatch, LineMatchBounds } from "@noldova/diff";
   *
   * new LineMatchBounds([new LineMatch(0, 1, false)], [new LineMatch(0, 0, false)]).latest.length; // 1
   * ```
   */
  public constructor(earliest: readonly LineMatch[], latest: readonly LineMatch[]);
}

/**
 * Pairs the alike lines of the two sides of a change: those that share more than half of their words, where a word is a run of letters, marks,
 * digits, underscores and dollar signs. The pairs are in order on both sides, and are the ones that are most alike together.
 *
 * @remarks
 * A change of over 40,000 pairs of lines, or with over 20 million words to compare, isn't compared, and gets null. Two lines whose word counts
 * alone rule out a match aren't compared either, and don't count.
 */
export declare class LineMatcher {
  /**
   * Gives how far the matches that are as good differ, in one call.
   *
   * @param original The lines of the change's original side.
   * @param modified The lines of its modified side.
   * @returns The two outermost matches, the same one twice when every pair is certain; or null when the change is too large to compare.
   * @example
   * ```ts
   * import { LineMatcher } from "@noldova/diff";
   *
   * const bounds = LineMatcher.bounds(["return read(x);"], ["log(x);", "return read(y);", "return read(z);"]);
   * bounds?.earliest[0]?.modified; // 2
   * bounds?.latest[0]?.modified; // 1
   * ```
   */
  public static bounds(original: readonly string[], modified: readonly string[]): LineMatchBounds | null;

  /**
   * Pairs the alike lines in one call.
   *
   * @param original The lines of the change's original side.
   * @param modified The lines of its modified side.
   * @returns The pairs, in order, none when no two lines are alike; or null when the change is too large to compare.
   * @example
   * ```ts
   * import { LineMatcher } from "@noldova/diff";
   *
   * const pair = LineMatcher.match(["read(file);"], ["log(name);", "read(file, name);"])?.[0];
   * pair?.modified; // 1
   * pair?.isCertain; // true
   * ```
   */
  public static match(original: readonly string[], modified: readonly string[]): readonly LineMatch[] | null;

  /**
   * Pairs the alike lines in steps, so a caller can let other work run between them: it pauses before each original line it compares, and after
   * about 65,000 characters read or words compared.
   *
   * @param original The lines of the change's original side.
   * @param modified The lines of its modified side.
   * @returns The steps, whose result is what {@link LineMatcher.match} gives.
   * @example
   * ```ts
   * import { LineMatcher } from "@noldova/diff";
   *
   * const steps = LineMatcher.steps(["read(file);"], ["read(file, name);"]);
   * steps.next().done; // false
   * ```
   */
  public static steps(original: readonly string[], modified: readonly string[]): Generator<void, readonly LineMatch[] | null, void>;
}

/**
 * One region of a 3-way merge, with its span in the base, ours and theirs; the regions together cover each sequence once, in order.
 */
export declare class MergeRegion {
  /**
   * What the region holds.
   */
  public readonly kind: MergeRegionKind;

  /**
   * Where the region starts in the base.
   */
  public readonly baseStart: number;

  /**
   * Where the region ends in the base, exclusive.
   */
  public readonly baseEnd: number;

  /**
   * Where the region starts in ours.
   */
  public readonly oursStart: number;

  /**
   * Where the region ends in ours, exclusive.
   */
  public readonly oursEnd: number;

  /**
   * Where the region starts in theirs.
   */
  public readonly theirsStart: number;

  /**
   * Where the region ends in theirs, exclusive.
   */
  public readonly theirsEnd: number;

  /**
   * Initializes the region from its kind and its three spans. The spans are taken as given, unchecked.
   *
   * @param kind What the region holds.
   * @param baseStart Where the region starts in the base, from 0.
   * @param baseEnd Where the region ends in the base, exclusive; equal to `baseStart` when the region holds no base lines.
   * @param oursStart Where the region starts in ours, from 0.
   * @param oursEnd Where the region ends in ours, exclusive; equal to `oursStart` when the region holds none of our lines.
   * @param theirsStart Where the region starts in theirs, from 0.
   * @param theirsEnd Where the region ends in theirs, exclusive; equal to `theirsStart` when the region holds none of their lines.
   * @example
   * ```ts
   * import { MergeRegion, MergeRegionKind } from "@noldova/diff";
   *
   * new MergeRegion(MergeRegionKind.Ours, 0, 1, 0, 2, 0, 1).kind; // "Ours"
   * ```
   */
  public constructor(kind: MergeRegionKind, baseStart: number, baseEnd: number, oursStart: number, oursEnd: number, theirsStart: number, theirsEnd: number);
}

/**
 * A 3-way merge of line sequences.
 */
export declare class Merge3 {
  /**
   * Splits base, ours and theirs into unchanged, one-sided, same and conflicting regions.
   *
   * @param base The lines both sides started from.
   * @param ours One side's lines.
   * @param theirs The other side's lines.
   * @returns The regions, in order; none for three empty sequences.
   * @example
   * ```ts
   * import { Merge3, MergeRegionKind } from "@noldova/diff";
   *
   * const regions = Merge3.lines(["a", "b"], ["a", "X"], ["a", "Y"]);
   * regions[1]?.kind === MergeRegionKind.Conflict; // true
   * ```
   */
  public static lines(base: readonly string[], ours: readonly string[], theirs: readonly string[]): readonly MergeRegion[];
}

/**
 * Diffs of lines and of characters: each turns the original into the
 * modified text, and is the shortest edit unless a limit below cuts it short.
 */
export declare class TextDiff {
  /**
   * Gives an edit from one line sequence to another: the shortest, unless a region of over 2,048 lines on both sides together is first split at
   * the lines that occur once on each side, or a search that hasn't met its other half after 256 rounds splits where it reached furthest; the
   * changes always turn the original into the modified lines.
   *
   * @param original The lines before.
   * @param modified The lines after.
   * @returns The changes, in order and apart; none for equal sequences.
   * @example
   * ```ts
   * import { TextDiff } from "@noldova/diff";
   *
   * TextDiff.lines(["a", "b"], ["a", "b"]).length; // 0
   * ```
   */
  public static lines(original: readonly string[], modified: readonly string[]): readonly DiffChange[];

  /**
   * Gives an edit from one string to another, by code point, as UTF-16 offsets that never split a surrogate pair: the shortest, unless texts over
   * 2,048 characters together are diffed by words first, then by character inside the changed words, or a search that hasn't met its other half
   * after 256 rounds splits where it reached furthest; the changes always turn the original into the modified text.
   *
   * @param original The text before.
   * @param modified The text after.
   * @returns The changes, in order and apart.
   * @example
   * ```ts
   * import { TextDiff } from "@noldova/diff";
   *
   * TextDiff.characters("cat", "cut")[0]?.originalStart; // 1
   * ```
   */
  public static characters(original: string, modified: string): readonly DiffChange[];

  /**
   * Gives each value the number `ids` holds for it, adding the next number for a value it doesn't hold yet.
   *
   * @param values The values to number.
   * @param ids The numbers given so far, which the call extends.
   * @returns Each value's number, in order.
   * @example
   * ```ts
   * import { TextDiff } from "@noldova/diff";
   *
   * const ids = new Map<string, number>();
   * TextDiff.encode(["a", "b", "a"], ids); // Int32Array [0, 1, 0]
   * TextDiff.encode(["b", "c"], ids); // Int32Array [1, 2], extending the same numbers
   * ```
   */
  public static encode(values: readonly string[], ids: Map<string, number>): Int32Array;
}
