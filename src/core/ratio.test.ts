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
import { ratio } from './ratio.ts';

describe('ratio', () => {
  it('has the numerator and the denominator as bigint, not reduced', () => {
    expect(ratio(6, 4n)).toEqual({ numerator: 6n, denominator: 4n });
  });

  it.each([
    [0, 1],
    [1, 0],
    [-3n, 2n],
    [3n, -2n],
  ])('rejects %s/%s, because both numbers must be positive', (numerator, denominator) => {
    expect(() => ratio(numerator, denominator)).toThrow(RangeError);
  });
});
