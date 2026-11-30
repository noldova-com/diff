/**
 * @license
 * Copyright (c) Noldova.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Assert, TestClass, TestMethod } from "@noldova/context.testing";

@TestClass
export class TrialSlowTests {
  @TestMethod
  public async waitsOverTwiceTheFileBudget(): Promise<void> {
    await new Promise(resolve => setTimeout(resolve, 2500));
    Assert.isTrue(true);
  }
}
