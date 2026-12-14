/**
 * @license
 * Copyright (c) Noldova.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { LineMatch } from "./line-match.js";

export class LineMatchBounds {
  public readonly earliest: readonly LineMatch[];
  public readonly latest: readonly LineMatch[];

  public constructor(earliest: readonly LineMatch[], latest: readonly LineMatch[]) {
    this.earliest = earliest;
    this.latest = latest;
  }
}
