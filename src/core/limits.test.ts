/*
 * Copyright 2026 Calin-Andrei Burloiu
 *
 *    Licensed under the Apache License, Version 2.0 (the "License");
 *    you may not use this file except in compliance with the License.
 *    You may obtain a copy of the License at
 *
 *        http://www.apache.org/licenses/LICENSE-2.0
 *
 *    Unless required by applicable law or agreed to in writing, software
 *    distributed under the License is distributed on an "AS IS" BASIS,
 *    WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 *    See the License for the specific language governing permissions and
 *    limitations under the License.
 */

import { describe, expect, it } from 'vitest';
import { canBeInput } from './limits.ts';
import { ratio } from './ratio.ts';

const LARGEST_INPUT = 10n ** 60n - 1n;

describe('canBeInput (RAT-7, RAT-10)', () => {
  it('accepts numbers of up to 60 digits', () => {
    expect(canBeInput(ratio(5, 4))).toBe(true);
    expect(canBeInput(ratio(LARGEST_INPUT, LARGEST_INPUT))).toBe(true);
  });

  it('refuses a ratio if either number has more', () => {
    expect(canBeInput(ratio(LARGEST_INPUT + 1n, 1))).toBe(false);
    expect(canBeInput(ratio(1, LARGEST_INPUT + 1n))).toBe(false);
  });
});
