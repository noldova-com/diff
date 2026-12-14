/**
 * @license
 * Copyright (c) Noldova.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

export class LineMatch {
  public readonly original: number;
  public readonly modified: number;
  public readonly isCertain: boolean;

  public constructor(original: number, modified: number, isCertain: boolean) {
    this.original = original;
    this.modified = modified;
    this.isCertain = isCertain;
  }
}
