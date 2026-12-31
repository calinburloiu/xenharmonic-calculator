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

import { bitLength, type Ratio } from './ratio.ts';

export const CENTS_PER_OCTAVE = 1200;
/** In cents. Smaller differences between calculated sizes are rounding errors. */
export const PRECISION = 1e-9;
/** Bits of the quotient of two numbers: more than the 53 of a double. */
const QUOTIENT_BITS = 64;

export interface EdoSize {
  readonly steps: number;
  /** In cents. */
  readonly offset: number;
}

/** Works for numbers too large for a double. Only 1/1 has the size 0. */
export function centsOf(r: Ratio): number {
  const { numerator, denominator } = r;
  const octaves = bitLength(numerator) - bitLength(denominator);
  // The quotient without its whole octaves is between 1/2 and 2
  const shift = QUOTIENT_BITS - octaves;
  const quotient =
    shift >= 0 ? (numerator << BigInt(shift)) / denominator : numerator / (denominator << BigInt(-shift));
  const cents = CENTS_PER_OCTAVE * (octaves + Math.log2(Number(quotient) / 2 ** QUOTIENT_BITS));
  if (cents === 0 && numerator !== denominator) {
    return numerator > denominator ? Number.MIN_VALUE : -Number.MIN_VALUE;
  }
  return cents;
}

/** The nearest whole number of steps, and the offset from it. */
export function edoSizeOf(cents: number, edo: number): EdoSize {
  const exactSteps = (cents * edo) / CENTS_PER_OCTAVE;
  const steps = Math.round(exactSteps);
  if (steps === 0) {
    // Not `steps`, which may be -0. A calculated offset would be 0 for the smallest commas
    return { steps: 0, offset: cents };
  }
  const offset = centsOfSteps(exactSteps - steps, edo);
  return { steps, offset: Math.abs(offset) < PRECISION ? 0 : offset };
}

export function centsOfSteps(steps: number, edo: number): number {
  return (steps * CENTS_PER_OCTAVE) / edo;
}
