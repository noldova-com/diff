/**
 * @license
 * Copyright (c) Noldova.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

import "@noldova/context.core";

import { LineMatchBounds } from "../models/line-match-bounds.js";
import { LineMatch } from "../models/line-match.js";

export class LineMatcher {
  private static readonly WORD: RegExp = /[\p{L}\p{M}\p{N}_$]+/gu;
  private static readonly CELL_LIMIT: number = 40_000;
  private static readonly WORD_LIMIT: number = 20_000_000;
  private static readonly SLICE_LENGTH: number = 65_536;
  private static readonly LEAST_LIKENESS: number = 0.5;
  // What two lines with the same words score. Any two lines score their share of it, rounded once to a whole number, and these rounded scores define
  // a best match: the one with their greatest total. Totals are exact: 200 pairs, the most a change under the limit can have, stay under 2 ** 53.
  // It's 2 ** 5 * 3 ** 3 * 5 ** 2 * 7 ** 2 * 11 * 13 * 17 * 19 * 23 * 29, so a share of up to 30 words is whole before it's rounded, and matches of
  // short lines that are as good stay so: 1 + 2/3 is 5/6 + 5/6 here, while a million would give 1,666,667 and 1,666,666.
  private static readonly SAME_SCORE: number = 32_607_253_879_200;

  private readonly rows: number;
  private readonly columns: number;
  private readonly width: number;
  private readonly alike: Float64Array;
  private readonly after: Float64Array;

  private constructor(rows: number, columns: number) {
    this.rows = rows;
    this.columns = columns;
    this.width = columns + 1;
    this.alike = new Float64Array((rows + 1) * this.width);
    this.after = new Float64Array((rows + 1) * this.width);
  }

  public static match(original: readonly string[], modified: readonly string[]): readonly LineMatch[] | null {
    return LineMatcher.finished(LineMatcher.steps(original, modified));
  }

  public static *steps(original: readonly string[], modified: readonly string[]): Generator<void, readonly LineMatch[] | null, void> {
    const matcher: LineMatcher | null = yield* LineMatcher.compared(original, modified);
    return Object.isNull(matcher) ? null : matcher.matches();
  }

  public static bounds(original: readonly string[], modified: readonly string[]): LineMatchBounds | null {
    const matcher: LineMatcher | null = LineMatcher.finished(LineMatcher.compared(original, modified));
    return Object.isNull(matcher) ? null : new LineMatchBounds(matcher.outermost(false), matcher.outermost(true));
  }

  private static finished<T>(steps: Generator<void, T, void>): T {
    let step: IteratorResult<void, T> = steps.next();
    while (step.done !== true)
      step = steps.next();
    return step.value;
  }

  // The matcher with every two lines compared, or null when they're too many.
  private static *compared(original: readonly string[], modified: readonly string[]): Generator<void, LineMatcher | null, void> {
    const cells: number = original.length * modified.length;
    if (cells === 0)
      return new LineMatcher(original.length, modified.length);
    if (cells > LineMatcher.CELL_LIMIT)
      return null;
    const originalWords: readonly (readonly string[])[] = yield* LineMatcher.wordsOf(original);
    const modifiedWords: readonly (readonly string[])[] = yield* LineMatcher.wordsOf(modified);
    if (LineMatcher.comparisons(originalWords, modifiedWords) > LineMatcher.WORD_LIMIT)
      return null;
    const matcher: LineMatcher = new LineMatcher(original.length, modified.length);
    yield* matcher.compare(originalWords, modifiedWords);
    return matcher;
  }

  private static *wordsOf(lines: readonly string[]): Generator<void, readonly (readonly string[])[], void> {
    const words: (readonly string[])[] = [];
    let read: number = 0;
    for (const line of lines) {
      words.push((line.match(LineMatcher.WORD) ?? []).toSorted());
      read += line.length;
      if (read >= LineMatcher.SLICE_LENGTH) {
        read = 0;
        yield;
      }
    }
    return words;
  }

  private static comparisons(original: readonly (readonly string[])[], modified: readonly (readonly string[])[]): number {
    let count: number = 0;
    for (const left of original) {
      for (const right of modified)
        count += LineMatcher.isComparable(left.length, right.length) ? left.length + right.length : 0;
    }
    return count;
  }

  // Whether the counts of two lines' words alone let them share enough.
  private static isComparable(original: number, modified: number): boolean {
    return 2 * Math.min(original, modified) > LineMatcher.LEAST_LIKENESS * (original + modified);
  }

  // How alike two lines are by their sorted words: the share that both have, as a whole number, or 0 when it's too small for the lines to be alike.
  // It's divided first, so equal shares of different counts of words give the same number, and a greater share never gives a smaller one.
  private static likeness(original: readonly string[], modified: readonly string[]): number {
    let shared: number = 0;
    let left: number = 0;
    let right: number = 0;
    while (left < original.length && right < modified.length) {
      const a: string = String(original[left]);
      const b: string = String(modified[right]);
      if (a === b)
        shared++;
      if (a <= b)
        left++;
      if (b <= a)
        right++;
    }
    const count: number = original.length + modified.length;
    return 2 * shared > LineMatcher.LEAST_LIKENESS * count ? Math.round(2 * shared / count * LineMatcher.SAME_SCORE) : 0;
  }

  // Fills in how alike each two lines are, and the best total of the lines from each two on.
  private *compare(original: readonly (readonly string[])[], modified: readonly (readonly string[])[]): Generator<void, void, void> {
    const columns = [...modified.entries()].toReversed();
    let compared: number = 0;
    for (const [row, left] of [...original.entries()].toReversed()) {
      yield;
      for (const [column, right] of columns) {
        const at: number = row * this.width + column;
        const isComparable: boolean = LineMatcher.isComparable(left.length, right.length);
        const likeness: number = isComparable ? LineMatcher.likeness(left, right) : 0;
        this.alike[at] = likeness;
        this.after[at] = Math.max(this.afterAt(at + this.width), this.afterAt(at + 1), likeness > 0 ? likeness + this.afterAt(at + this.width + 1) : 0);
        compared += isComparable ? left.length + right.length : 0;
        if (compared >= LineMatcher.SLICE_LENGTH) {
          compared = 0;
          yield;
        }
      }
    }
  }

  // Walks one best match from the start, taking a pair as soon as one is in a best match.
  private matches(): readonly LineMatch[] {
    const certain: ReadonlySet<number> = this.certainPairs();
    const matches: LineMatch[] = [];
    let row: number = 0;
    let column: number = 0;
    while (this.afterAt(row * this.width + column) > 0) {
      const at: number = row * this.width + column;
      const likeness: number = this.alikeAt(at);
      if (likeness > 0 && this.afterAt(at) === likeness + this.afterAt(at + this.width + 1)) {
        matches.push(new LineMatch(row, column, certain.has(at)));
        row++;
        column++;
      }
      else if (this.afterAt(at) === this.afterAt(at + this.width))
        row++;
      else
        column++;
    }
    return matches;
  }

  // Walks the best match that passes the original's lines as soon as any does, so each modified line comes as late among them as it can, or as early.
  // No best match leaves the space between the two: where one crossed an outermost one, following it from there would be a best match further out.
  private outermost(isLate: boolean): readonly LineMatch[] {
    const certain: ReadonlySet<number> = this.certainPairs();
    const best: number = this.afterAt(0);
    const matches: LineMatch[] = [];
    let total: number = 0;
    let at: number = 0;
    while (total < best) {
      const likeness: number = this.alikeAt(at);
      const [first, last] = isLate ? [at + this.width, at + 1] : [at + 1, at + this.width];
      if (total + this.afterAt(first) === best)
        at = first;
      else if (likeness > 0 && total + likeness + this.afterAt(at + this.width + 1) === best) {
        matches.push(new LineMatch(this.rowOf(at), this.columnOf(at), certain.has(at)));
        total += likeness;
        at += this.width + 1;
      }
      else
        at = last;
    }
    return matches;
  }

  // The pairs every best match holds. A best match without a pair holds another that crosses it or shares a line with it, or the pair would add to it,
  // so a pair is certain when no other pair of any best match does.
  private certainPairs(): ReadonlySet<number> {
    const pairs: readonly number[] = this.bestPairs();
    const certain: Set<number> = new Set<number>();
    let row: number = -1;
    let column: number = -1;
    for (const pair of pairs) {
      if (this.rowOf(pair) > row && this.columnOf(pair) > column)
        certain.add(pair);
      row = this.rowOf(pair);
      column = Math.max(column, this.columnOf(pair));
    }
    row = this.rows;
    column = this.columns;
    for (const pair of pairs.toReversed()) {
      if (this.rowOf(pair) >= row || this.columnOf(pair) >= column)
        certain.delete(pair);
      row = this.rowOf(pair);
      column = Math.min(column, this.columnOf(pair));
    }
    return certain;
  }

  // Each pair that any best match holds, in the order of the original's lines and then the modified side's.
  private bestPairs(): readonly number[] {
    const before: Float64Array = new Float64Array((this.rows + 1) * this.width);
    const best: number = this.afterAt(0);
    const pairs: number[] = [];
    for (let row = 0; row < this.rows; row++) {
      for (let column = 0; column < this.columns; column++) {
        const at: number = row * this.width + column;
        const likeness: number = this.alikeAt(at);
        const total: number = likeness > 0 ? Number(before[at]) + likeness : 0;
        before[at + this.width + 1] = Math.max(Number(before[at + 1]), Number(before[at + this.width]), total);
        if (likeness > 0 && total + this.afterAt(at + this.width + 1) === best)
          pairs.push(at);
      }
    }
    return pairs;
  }

  private rowOf(index: number): number {
    return Math.floor(index / this.width);
  }

  private columnOf(index: number): number {
    return index % this.width;
  }

  private alikeAt(index: number): number {
    return Number(this.alike[index]);
  }

  private afterAt(index: number): number {
    return Number(this.after[index]);
  }
}
