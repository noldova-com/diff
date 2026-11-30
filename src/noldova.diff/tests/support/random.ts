/**
 * @license
 * Copyright (c) Noldova.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

export class Random {
  private static readonly RANGE: number = 2_147_483_648;
  private seed: number;

  public constructor(seed: number) {
    this.seed = seed;
  }

  public next(limit: number): number {
    this.seed = (Math.imul(this.seed, 1_103_515_245) + 12_345) & 0x7fff_ffff;
    return Math.floor(this.seed / Random.RANGE * limit);
  }
}
