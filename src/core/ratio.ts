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

import { MAX_EXPONENT } from './limits.ts';

/** Two positive integers. Not necessarily reduced. */
export interface Ratio {
  readonly numerator: bigint;
  readonly denominator: bigint;
}

export const UNISON: Ratio = { numerator: 1n, denominator: 1n };

export function ratio(numerator: bigint | number, denominator: bigint | number): Ratio {
  if (numerator <= 0 || denominator <= 0) {
    throw new RangeError(`Both numbers of a ratio must be positive: ${numerator}/${denominator}`);
  }
  return { numerator: BigInt(numerator), denominator: BigInt(denominator) };
}

export function reduce(r: Ratio): Ratio {
  const divisor = greatestCommonDivisor(r.numerator, r.denominator);
  return { numerator: r.numerator / divisor, denominator: r.denominator / divisor };
}

export interface Moved {
  readonly ratio: Ratio;
  /** Positive if it was moved up. */
  readonly octaves: number;
}

/** Brings a reduced ratio inside an octave, 1/1 <= result < 2/1. The result is reduced, too. */
export function moveIntoOctave(reduced: Ratio): Moved {
  const { numerator, denominator } = reduced;
  // Moved by the difference of the bits, the ratio is between 1/2 and 2/1
  const difference = bitLength(denominator) - bitLength(numerator);
  const moved = moveUp(reduced, difference);
  const octaves = moved.numerator < moved.denominator ? difference + 1 : difference;
  return { ratio: octaves === difference ? moved : moveUp(reduced, octaves), octaves };
}

/** Brings the ratio inside an octave, 1/1 <= result < 2/1, and reduces it. */
export function normalize(r: Ratio): Ratio {
  return moveIntoOctave(reduce(r)).ratio;
}

/** Swaps the two numbers and doesn't reduce: 6/4 becomes 4/6. */
export function invert(r: Ratio): Ratio {
  return { numerator: r.denominator, denominator: r.numerator };
}

export function multiply(a: Ratio, b: Ratio): Ratio {
  return reduce({ numerator: a.numerator * b.numerator, denominator: a.denominator * b.denominator });
}

export function divide(a: Ratio, b: Ratio): Ratio {
  return multiply(a, invert(b));
}

/** The exponent is an integer from -999 to 999. */
export function power(r: Ratio, exponent: number): Ratio {
  if (!Number.isInteger(exponent) || Math.abs(exponent) > MAX_EXPONENT) {
    throw new RangeError(`The exponent must be an integer from -${MAX_EXPONENT} to ${MAX_EXPONENT}: ${exponent}`);
  }
  // Powers of coprime numbers are coprime, so the result needs no reducing, which is slow for large numbers
  const base = reduce(exponent < 0 ? invert(r) : r);
  const times = BigInt(Math.abs(exponent));
  return { numerator: base.numerator ** times, denominator: base.denominator ** times };
}

/** Compares the sizes: 6/4 and 3/2 are the same interval. */
export function isSameInterval(a: Ratio, b: Ratio): boolean {
  return compareRatios(a, b) === 0;
}

/** Compares the numbers: 6/4 and 3/2 differ. */
export function hasSameNumbers(a: Ratio, b: Ratio): boolean {
  return a.numerator === b.numerator && a.denominator === b.denominator;
}

/** Orders by size, for `sort`: negative if `a` is smaller than `b`, 0 if they are the same interval. */
export function compareRatios(a: Ratio, b: Ratio): number {
  const left = a.numerator * b.denominator;
  const right = b.numerator * a.denominator;
  return left < right ? -1 : left > right ? 1 : 0;
}

/** "5/4", for the clipboard. */
export function formatRatio(r: Ratio): string {
  return `${r.numerator}/${r.denominator}`;
}

/**
 * By a number of octaves, down if it is negative. A reduced ratio stays reduced: only factors of 2 can be common then.
 * To look for any other takes seconds for large numbers.
 */
function moveUp({ numerator, denominator }: Ratio, octaves: number): Ratio {
  if (octaves < 0) {
    return invert(moveUp({ numerator: denominator, denominator: numerator }, -octaves));
  }
  const cancelled = Math.min(octaves, twosIn(denominator));
  return { numerator: numerator << BigInt(octaves - cancelled), denominator: denominator >> BigInt(cancelled) };
}

function greatestCommonDivisor(a: bigint, b: bigint): bigint {
  while (b !== 0n) {
    [a, b] = [b, a % b];
  }
  return a;
}

/** How often 2 is a factor of a positive number. Fast, also for the largest results. */
export function twosIn(n: bigint): number {
  return bitLength(n & -n) - 1;
}

export function bitLength(n: bigint): number {
  return n.toString(2).length;
}
