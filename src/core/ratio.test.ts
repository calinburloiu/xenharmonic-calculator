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

import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  compareRatios,
  divide,
  formatRatio,
  hasSameNumbers,
  invert,
  isSameInterval,
  moveIntoOctave,
  multiply,
  normalize,
  power,
  ratio,
  reduce,
  UNISON,
} from './ratio.ts';

const LARGEST_INPUT = 10n ** 60n - 1n;

const anyInput = fc.bigInt({ min: 1n, max: LARGEST_INPUT });
const anyRatio = fc.tuple(anyInput, anyInput).map(([numerator, denominator]) => ratio(numerator, denominator));

function gcd(a: bigint, b: bigint): bigint {
  return b === 0n ? a : gcd(b, a % b);
}

function isPowerOfTwo(n: bigint): boolean {
  return (n & (n - 1n)) === 0n;
}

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

describe('reduce (RAT-7)', () => {
  it.each([
    [ratio(6, 4), ratio(3, 2)],
    [ratio(4, 6), ratio(2, 3)],
    [ratio(5, 4), ratio(5, 4)],
    [ratio(12, 4), ratio(3, 1)],
    [ratio(7, 7), UNISON],
  ])('reduces %o to %o', (r, reduced) => {
    expect(reduce(r)).toEqual(reduced);
  });

  it('removes any common factor and keeps the interval', async () => {
    await fc.assert(
      fc.property(anyRatio, anyInput, (r, factor) => {
        const reduced = reduce({ numerator: r.numerator * factor, denominator: r.denominator * factor });
        expect(gcd(reduced.numerator, reduced.denominator)).toBe(1n);
        expect(reduced.numerator * r.denominator).toBe(r.numerator * reduced.denominator);
      }),
    );
  });
});

describe('normalize (RAT-7)', () => {
  it.each([
    [ratio(3, 1), ratio(3, 2)],
    [ratio(9, 2), ratio(9, 8)],
    [ratio(1, 3), ratio(4, 3)],
    [ratio(4, 5), ratio(8, 5)],
    [ratio(5, 4), ratio(5, 4)],
    [ratio(1, 1), UNISON],
    [ratio(2, 1), UNISON],
    [ratio(1, 8), UNISON],
  ])('brings %o inside the octave as %o', (r, normalized) => {
    expect(normalize(r)).toEqual(normalized);
  });

  it('reduces a ratio that is already inside the octave', () => {
    expect(normalize(ratio(6, 4))).toEqual(ratio(3, 2));
  });

  it('is exact just below an octave (RAT-10)', () => {
    const justBelowOctave = ratio(LARGEST_INPUT, (LARGEST_INPUT + 1n) / 2n);
    expect(normalize(justBelowOctave)).toEqual(justBelowOctave);
  });

  it('is exact just above an octave (RAT-10)', () => {
    const half = (LARGEST_INPUT - 1n) / 2n;
    expect(normalize(ratio(LARGEST_INPUT, half))).toEqual(ratio(LARGEST_INPUT, 2n * half));
  });

  it('is exact for numbers too large for a double (RAT-10)', () => {
    expect(normalize(power(ratio(3, 1), 999))).toEqual(ratio(3n ** 999n, 2n ** 1583n));
  });

  it('gives a reduced ratio inside the octave, a whole number of octaves away', async () => {
    await fc.assert(
      fc.property(anyRatio, (r) => {
        const { numerator, denominator } = normalize(r);
        expect(numerator >= denominator && numerator < 2n * denominator).toBe(true);
        expect(gcd(numerator, denominator)).toBe(1n);
        const octaves = reduce(ratio(numerator * r.denominator, denominator * r.numerator));
        expect([octaves.numerator, octaves.denominator]).toContain(1n);
        expect(octaves.numerator * octaves.denominator).toSatisfy(isPowerOfTwo);
      }),
    );
  });
});

describe('moveIntoOctave (OPS-5)', () => {
  it.each([
    [ratio(9, 4), ratio(9, 8), -1],
    [ratio(5, 6), ratio(5, 3), 1],
    [ratio(531441, 4096), ratio(531441, 524288), -7],
    [ratio(2, 1), UNISON, -1],
    [ratio(1, 2), UNISON, 1],
    [ratio(1, 3), ratio(4, 3), 2],
    [ratio(3, 4), ratio(3, 2), 1],
    [ratio(15, 8), ratio(15, 8), 0],
    [UNISON, UNISON, 0],
  ])('moves %o to %o, by %i octaves', (r, moved, octaves) => {
    expect(moveIntoOctave(r)).toEqual({ ratio: moved, octaves });
  });

  it('gives a reduced ratio inside the octave, and by how many octaves it was moved', async () => {
    await fc.assert(
      fc.property(anyRatio, fc.integer({ min: -4, max: 4 }), (r, exponent) => {
        const result = power(r, exponent);
        const { ratio: moved, octaves } = moveIntoOctave(result);
        expect(moved.numerator >= moved.denominator && moved.numerator < 2n * moved.denominator).toBe(true);
        expect(gcd(moved.numerator, moved.denominator)).toBe(1n);
        expect(moved).toEqual(multiply(result, power(ratio(2, 1), octaves)));
      }),
    );
  });

  it.each([999, -999])('is fast for the largest inputs raised to %i', (exponent) => {
    const result = power(ratio(LARGEST_INPUT, LARGEST_INPUT - 1n), exponent);
    const start = performance.now();
    moveIntoOctave(result);
    expect(performance.now() - start).toBeLessThan(100); // it takes about 1 ms, and seconds with a common divisor
  });
});

describe('invert (RAT-7)', () => {
  it('swaps the two numbers without reducing', () => {
    expect(invert(ratio(6, 4))).toEqual(ratio(4, 6));
  });
});

describe('multiply (OPS-2)', () => {
  it('adds the intervals and reduces the result (RAT-6)', () => {
    expect(multiply(ratio(5, 4), ratio(6, 5))).toEqual(ratio(3, 2));
    expect(multiply(ratio(6, 4), UNISON)).toEqual(ratio(3, 2));
  });

  it('is exact for the largest inputs (RAT-10)', () => {
    const r = ratio(LARGEST_INPUT, LARGEST_INPUT - 1n);
    expect(multiply(r, r)).toEqual(ratio(LARGEST_INPUT * LARGEST_INPUT, (LARGEST_INPUT - 1n) * (LARGEST_INPUT - 1n)));
  });

  it('gives the same result in any order', async () => {
    await fc.assert(
      fc.property(anyRatio, anyRatio, (a, b) => {
        expect(multiply(a, b)).toEqual(multiply(b, a));
      }),
    );
  });
});

describe('divide (OPS-2)', () => {
  it('subtracts the intervals and reduces the result (RAT-6)', () => {
    expect(divide(ratio(3, 2), ratio(5, 4))).toEqual(ratio(6, 5));
    expect(divide(ratio(6, 4), UNISON)).toEqual(ratio(3, 2));
    expect(divide(ratio(6, 4), ratio(3, 2))).toEqual(UNISON);
  });

  it('undoes a multiplication: a × b ÷ b = a', async () => {
    await fc.assert(
      fc.property(anyRatio, anyRatio, (a, b) => {
        expect(divide(multiply(a, b), b)).toEqual(reduce(a));
      }),
    );
  });
});

describe('power (OPS-2)', () => {
  it.each([
    [ratio(3, 2), 2, ratio(9, 4)],
    [ratio(3, 2), 1, ratio(3, 2)],
    [ratio(3, 2), 0, UNISON],
    [ratio(3, 2), -1, ratio(2, 3)],
    [ratio(3, 2), -2, ratio(4, 9)],
    [ratio(2, 3), -2, ratio(9, 4)],
  ])('raises %o to %i', (r, exponent, result) => {
    expect(power(r, exponent)).toEqual(result);
  });

  it('reduces the result (RAT-6)', () => {
    expect(power(ratio(6, 4), 2)).toEqual(ratio(9, 4));
    expect(power(ratio(6, 4), -1)).toEqual(ratio(2, 3));
  });

  it.each([999, -999])('is exact for the largest inputs raised to %i (RAT-10)', (exponent) => {
    const result = power(ratio(LARGEST_INPUT, LARGEST_INPUT - 1n), exponent);
    const positive = exponent > 0 ? result : invert(result);
    expect(positive.numerator === LARGEST_INPUT ** 999n).toBe(true);
    expect(positive.denominator === (LARGEST_INPUT - 1n) ** 999n).toBe(true);
  });

  it('is a repeated multiplication: a^(n+1) = a^n × a, also for zero and negative n', async () => {
    await fc.assert(
      fc.property(anyRatio, fc.integer({ min: -20, max: 20 }), (r, exponent) => {
        expect(power(r, exponent + 1)).toEqual(multiply(power(r, exponent), r));
      }),
    );
  });

  it.each([1.5, NaN, 1000, -1000])('rejects the exponent %d, which is not an integer from -999 to 999', (exponent) => {
    expect(() => power(ratio(3, 2), exponent)).toThrow(RangeError);
  });
});

// Their sizes differ by about 1e-117 cents, far below the precision of a double
const LARGE = ratio(LARGEST_INPUT, LARGEST_INPUT - 1n);
const SLIGHTLY_LARGER = ratio(LARGEST_INPUT - 1n, LARGEST_INPUT - 2n);

describe('isSameInterval', () => {
  it('ignores common factors', () => {
    expect(isSameInterval(ratio(6, 4), ratio(3, 2))).toBe(true);
    expect(isSameInterval(ratio(3, 2), ratio(3, 4))).toBe(false);
    expect(isSameInterval(ratio(3, 2), ratio(2, 3))).toBe(false);
  });

  it('is exact for the largest inputs (RAT-10)', () => {
    expect(isSameInterval(LARGE, SLIGHTLY_LARGER)).toBe(false);
  });
});

describe('hasSameNumbers', () => {
  it('compares both numbers', () => {
    expect(hasSameNumbers(ratio(3, 2), ratio(3, 2))).toBe(true);
    expect(hasSameNumbers(ratio(6, 4), ratio(3, 2))).toBe(false);
    expect(hasSameNumbers(ratio(3, 4), ratio(3, 2))).toBe(false);
  });
});

describe('compareRatios', () => {
  it('sorts by size', () => {
    const sorted = [ratio(4, 5), ratio(1, 1), ratio(5, 4), ratio(3, 2), ratio(2, 1)];
    expect(sorted.toReversed().sort(compareRatios)).toEqual(sorted);
  });

  it('gives 0 for the same interval', () => {
    expect(compareRatios(ratio(6, 4), ratio(3, 2))).toBe(0);
  });

  it('is exact for the largest inputs (RAT-10)', () => {
    expect(compareRatios(LARGE, SLIGHTLY_LARGER)).toBeLessThan(0);
    expect(compareRatios(SLIGHTLY_LARGER, LARGE)).toBeGreaterThan(0);
  });

  it('agrees with the division: a > b if a ÷ b > 1/1', async () => {
    await fc.assert(
      fc.property(anyRatio, anyRatio, (a, b) => {
        const quotient = divide(a, b);
        expect(compareRatios(a, b) > 0).toBe(quotient.numerator > quotient.denominator);
        expect(compareRatios(a, b) < 0).toBe(quotient.numerator < quotient.denominator);
      }),
    );
  });
});

describe('formatRatio (RAT-7)', () => {
  it('writes the ratio as text for the clipboard, as it is', () => {
    expect(formatRatio(ratio(5, 4))).toBe('5/4');
    expect(formatRatio(ratio(6, 4))).toBe('6/4');
  });

  it('writes every digit of the largest inputs', () => {
    expect(formatRatio(ratio(LARGEST_INPUT, 1))).toBe(`${'9'.repeat(60)}/1`);
  });
});
