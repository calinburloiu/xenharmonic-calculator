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

import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { centsOf, centsOfSteps, edoSizeOf } from './interval-size.ts';
import { invert, multiply, power, ratio } from './ratio.ts';

const LARGEST_INPUT = 10n ** 60n - 1n;
const TINY_COMMA = ratio(LARGEST_INPUT, LARGEST_INPUT - 1n);
const LARGEST_EDO = 9999;

const anyInput = fc.bigInt({ min: 1n, max: LARGEST_INPUT });
const anyRatio = fc.tuple(anyInput, anyInput).map(([numerator, denominator]) => ratio(numerator, denominator));
const anyEdo = fc.integer({ min: 1, max: LARGEST_EDO });

describe('centsOf (RAT-5)', () => {
  it.each([
    [ratio(3, 2), 701.9550008653874],
    [ratio(5, 4), 386.3137138648348],
    [ratio(4, 5), -386.3137138648348],
    [ratio(6, 4), 701.9550008653874],
    [ratio(531441, 524288), 23.46001038464901],
    [ratio(404, 1), 10389.853779302155],
  ])('gives the size of %o', (r, cents) => {
    expect(centsOf(r)).toBeCloseTo(cents, 3);
  });

  it('is within 1e-9 cents', () => {
    expect(Math.abs(centsOf(ratio(3, 2)) - 701.9550008653874)).toBeLessThan(1e-9);
    expect(Math.abs(centsOf(ratio(4, 5)) + 386.3137138648348)).toBeLessThan(1e-9);
  });

  it.each([
    [ratio(1, 1), 0],
    [ratio(6, 6), 0],
    [ratio(2, 1), 1200],
    [ratio(1, 2), -1200],
    [ratio(12, 3), 2400],
    [ratio(2n ** 199_000n, 1), 1200 * 199_000],
    [ratio(1, 2n ** 199_000n), -1200 * 199_000],
  ])('is exact for a power of 2 (case %#)', (r, cents) => {
    expect(centsOf(r)).toBe(cents);
  });

  it.each([999, -999])('works for numbers too large for a double: the largest input to the power of %i', (exponent) => {
    // log2(10^60) = 60 × log2(10); the missing 1 changes nothing at this precision
    const expected = 1200 * exponent * 60 * Math.log2(10);
    expect(centsOf(power(ratio(LARGEST_INPUT, 1), exponent)) / expected).toBeCloseTo(1, 12);
  });

  it('works when both numbers are too large for a double', () => {
    expect(centsOf(power(ratio(3, 2), 999))).toBeCloseTo(999 * 701.9550008653874, 6);
  });

  it('gives a tiny comma the right sign, and never 0', () => {
    const commas = [
      TINY_COMMA,
      ratio(2n ** 190n, 2n ** 190n - 1n), // The numbers have different bit lengths
      ratio(2n ** 190n + 1n, 2n ** 190n),
    ];
    for (const comma of commas) {
      expect(centsOf(comma)).toBeGreaterThan(0);
      expect(centsOf(comma)).toBeLessThan(1e-9);
      expect(centsOf(invert(comma))).toBeLessThan(0);
      expect(centsOf(invert(comma))).toBeGreaterThan(-1e-9);
    }
  });

  it('has the sign of the interval, and the inverse has the opposite size', async () => {
    await fc.assert(
      fc.property(anyRatio, (r) => {
        const cents = centsOf(r);
        expect(Math.sign(cents)).toBe(r.numerator > r.denominator ? 1 : r.numerator < r.denominator ? -1 : 0);
        expect(Math.abs(cents + centsOf(invert(r)))).toBeLessThan(1e-9);
      }),
      // Shrinking two almost equal large numbers practically never ends
      { endOnFailure: true },
    );
  });

  it('adds up when intervals are multiplied', async () => {
    await fc.assert(
      fc.property(anyRatio, anyRatio, (a, b) => {
        expect(Math.abs(centsOf(multiply(a, b)) - centsOf(a) - centsOf(b))).toBeLessThan(1e-9);
      }),
    );
  });
});

describe('edoSizeOf (UNIT-2)', () => {
  it.each([
    [ratio(3, 2), 31, 18, 5.1808],
    [ratio(4, 5), 31, -10, 0.7831],
    [ratio(3, 2), 12, 7, 1.955],
    [ratio(5, 4), 12, 4, -13.6863],
  ])('gives the nearest step and the offset from it: %o in %i-EDO', (r, edo, steps, offset) => {
    const size = edoSizeOf(centsOf(r), edo);
    expect(size.steps).toBe(steps);
    expect(size.offset).toBeCloseTo(offset, 3);
  });

  it('has no offset for an octave', () => {
    expect(edoSizeOf(1200, 12)).toEqual({ steps: 12, offset: 0 });
  });

  it('has an offset of exactly 0 for whole steps in every EDO, up to ten octaves', () => {
    const wrong: string[] = [];
    for (let edo = 1; edo <= LARGEST_EDO; edo++) {
      // Every step of the small EDOs; about 100 of each larger one, always including the last
      const last = 10 * edo;
      const stride = Math.max(1, Math.floor(last / 100));
      for (let steps = last; steps >= -last; steps -= stride) {
        const size = edoSizeOf(centsOfSteps(steps, edo), edo);
        if (size.steps !== steps || size.offset !== 0) {
          wrong.push(`${steps}\\${edo}`);
        }
      }
    }
    expect(wrong).toEqual([]);
    expect(edoSizeOf(centsOfSteps(27, 31), 31)).toEqual({ steps: 27, offset: 0 });
  });

  it('keeps a tiny offset from a whole step, which is not a rounding error', () => {
    const { steps, offset } = edoSizeOf(centsOf(ratio(5, 4)), 8651);
    expect(steps).toBe(2785);
    expect(offset).toBeLessThan(0);
    expect(offset).toBeGreaterThan(-1e-5);
  });

  it('keeps the sign of a tiny comma in every EDO', async () => {
    const up = centsOf(TINY_COMMA);
    const down = centsOf(invert(TINY_COMMA));
    await fc.assert(
      fc.property(anyEdo, (edo) => {
        // `toEqual` tells 0 from -0
        expect(edoSizeOf(up, edo)).toEqual({ steps: 0, offset: up });
        expect(edoSizeOf(down, edo)).toEqual({ steps: 0, offset: down });
      }),
    );
  });

  it('never has -0 steps, also when a negative half is rounded', () => {
    expect(edoSizeOf(-50, 12)).toEqual({ steps: 0, offset: -50 });
  });

  it('is at most half a step away, and adds up to the size', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: -1_200_000, max: 1_200_000 }).map((n) => n / 100),
        anyEdo,
        (cents, edo) => {
          const { steps, offset } = edoSizeOf(cents, edo);
          expect(Math.abs(offset)).toBeLessThanOrEqual(600 / edo + 1e-9);
          expect(Math.abs(centsOfSteps(steps, edo) + offset - cents)).toBeLessThan(2e-9);
        },
      ),
    );
  });
});

describe('centsOfSteps', () => {
  it.each([
    [12, 12, 1200],
    [7, 12, 700],
    [-7, 12, -700],
    [0, 31, 0],
    [18, 31, 696.7741935],
  ])('gives the size of %i\\%i', (steps, edo, cents) => {
    expect(centsOfSteps(steps, edo)).toBeCloseTo(cents, 6);
  });
});
