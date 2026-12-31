/*
 * Copyright 2026 Călin-Andrei Burloiu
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

/** How many EDOs the toolbar remembers. */
export const MAX_RECENT_EDOS = 10;

/** Both ends are allowed. */
export interface Range {
  readonly min: number;
  readonly max: number;
}

/** The search settings of To Ratio: the tolerance in cents, and the largest numerator or denominator. */
export const TOLERANCE_RANGE: Range = { min: 0.1, max: 100 };
export const SEARCH_MAXIMUM_RANGE: Range = { min: 2, max: 10000 };

/** The base note: its octave, and in Hz the reference A4 and the frequency. */
export const OCTAVE_RANGE: Range = { min: 0, max: 8 };
export const A4_RANGE: Range = { min: 200, max: 1000 };
export const BASE_FREQUENCY_RANGE: Range = { min: 20, max: 5000 };

/** Factorization tries all primes under this one. */
export const TRIAL_DIVISION_LIMIT = 1_000_000;

const TOO_LARGE = 10n ** BigInt(MAX_INPUT_DIGITS);

/** Whether both numbers are short enough to be sent to a tab. Results can be longer. */
export function canBeInput(r: Ratio): boolean {
  return r.numerator < TOO_LARGE && r.denominator < TOO_LARGE;
}
