/**
 * @license
 * Copyright (c) Noldova.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Assert, TestClass, TestMethod } from "@noldova/context.testing";
import { Random } from "./random.js";

@TestClass
export class RandomTests {
  @TestMethod
  public drawsTwoValuesThatNeitherAlternateNorRepeat(): void {
    const random: Random = new Random(3);
    const draws: readonly number[] = Array.from({ length: 1000 }, () => random.next(2));
    const ones: number = draws.filter(t => t === 1).length;
    const repeats: number = draws.filter((t, index) => index > 0 && t === draws[index - 1]).length;

    Assert.isTrue(ones > 400 && ones < 600, `${ones} ones in 1000 draws`);
    Assert.isTrue(repeats > 400 && repeats < 600, `${repeats} repeats in 999 pairs`);
  }

  @TestMethod
  public drawsEveryValueBelowASmallLimit(): void {
    const random: Random = new Random(11);
    const draws: readonly number[] = Array.from({ length: 1000 }, () => random.next(10));
    const counts: readonly number[] = Array.from({ length: 10 }, (_, value) => draws.filter(t => t === value).length);

    Assert.isTrue(counts.every(t => t > 50 && t < 150), counts.join(","));
  }
}
