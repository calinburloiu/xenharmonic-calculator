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

import type { Ratio } from './ratio.ts';

/** For an integer that is typed, pasted or sent to a tab. */
export const MAX_INPUT_DIGITS = 60;

/** Exponents go from -999 to 999. */
export const MAX_EXPONENT = 999;

/** EDOs go from 1 to 9999. */
export const MAX_EDO = 9999;

/** For the size typed in To Ratio, which is 0 to 12000 cents, or 0 to 10 × EDO steps. */
export const MAX_SIZE_OCTAVES = 10;

export const MAX_CHORD_RATIOS = 32;

const TOO_LARGE = 10n ** BigInt(MAX_INPUT_DIGITS);

/** Whether both numbers are short enough to be sent to a tab. Results can be longer. */
export function canBeInput(r: Ratio): boolean {
  return r.numerator < TOO_LARGE && r.denominator < TOO_LARGE;
}
