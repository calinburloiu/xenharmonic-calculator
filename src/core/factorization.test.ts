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
import { factorize, factorizePower, factorizeRatio } from './factorization.ts';
import { normalize, power, ratio, type Ratio } from './ratio.ts';

/** The first primes above the limit of the trial division, and the last one below it. */
const ABOVE = 1_000_003n;
const NEXT_ABOVE = 1_000_033n;
const BELOW = 999_983n;

const factorsOf = (n: bigint) => factorize(n).factors.map(({ prime, exponent }) => [prime, exponent]);

describe('factorize (FROM-2)', () => {
  it.each([
    [1n, []],
    [2n, [[2n, 1]]],
    [4n, [[2n, 2]]],
    [7n, [[7n, 1]]],
    [
      45n,
      [
        [3n, 2],
        [5n, 1],
      ],
    ],
    [3n ** 39n, [[3n, 39]]],
    [BELOW, [[BELOW, 1]]],
    [BELOW ** 2n, [[BELOW, 2]]],
    [ABOVE, [[ABOVE, 1]]],
    [
      14n * ABOVE,
      [
        [2n, 1],
        [7n, 1],
        [ABOVE, 1],
      ],
    ],
    // Mersenne primes
    [2n ** 61n - 1n, [[2n ** 61n - 1n, 1]]],
    [6n * (2n ** 127n - 1n), [[2n, 1], [3n, 1], [2n ** 127n - 1n, 1]]], // prettier-ignore
  ])('finds all prime factors of %s, ascending', (n, factors) => {
    expect(factorsOf(n)).toEqual(factors);
    expect(factorize(n)).not.toHaveProperty('rest');
  });

  it.each([
    [ABOVE * NEXT_ABOVE, [], ABOVE * NEXT_ABOVE],
    [ABOVE ** 2n, [], ABOVE ** 2n],
    [56n * ABOVE * NEXT_ABOVE, [[2n, 3], [7n, 1]], ABOVE * NEXT_ABOVE], // prettier-ignore
    // Passes the test of Miller and Rabin with the first 13 primes as bases
    [3_317_044_064_679_887_385_961_981n, [], 3_317_044_064_679_887_385_961_981n],
  ])('gives what it could not factor of %s as the rest', (n, factors, rest) => {
    expect(factorsOf(n)).toEqual(factors);
    expect(factorize(n).rest).toEqual({ number: rest, exponent: 1 });
  });

  it('always gives factors with the product n, and all of them below 10^12', async () => {
    await fc.assert(
      fc.property(fc.bigInt(1n, 10n ** 60n - 1n), fc.bigInt(1n, 10n ** 12n - 1n), (large, small) => {
        const { factors, rest } = factorize(large);
        expect(
          factors.reduce((product, { prime, exponent }) => product * prime ** BigInt(exponent), rest?.number ?? 1n),
        ).toBe(large);
        expect(factorize(small).rest).toBeUndefined();
      }),
    );
  });

  it.each([0n, -6n])('refuses %s', (n) => {
    expect(() => factorize(n)).toThrow(RangeError);
  });
});

describe('factorizeRatio (FROM-2)', () => {
  it('factors both numbers, and does not reduce', () => {
    expect(factorizeRatio(ratio(6, 4))).toEqual({ numerator: factorize(6n), denominator: factorize(4n) });
  });
});

describe('factorizePower (OPS-3)', () => {
  /** Slow for large powers, but it needs to know nothing about them. */
  const expected = (result: Ratio) => factorizeRatio(result);

  it.each([
    [ratio(3, 2), 12],
    [ratio(6, 4), 3], // not reduced
    [ratio(10, 9), -4],
    [ratio(7, 1), 0],
    [ratio(1, 1), 999],
    [ratio(8, 3), 5],
  ])('gives the factors of %o to the power of %i, also inside the octave', (base, exponent) => {
    const result = power(base, exponent);
    expect(factorizePower(base, exponent, result)).toEqual(expected(result));
    expect(factorizePower(base, exponent, normalize(result))).toEqual(expected(normalize(result)));
  });

  it('agrees with the factors of the result', async () => {
    const number = fc.integer({ min: 1, max: 1000 });
    await fc.assert(
      fc.property(number, number, fc.integer({ min: -12, max: 12 }), fc.boolean(), (n, d, exponent, isNormalized) => {
        const result = power(ratio(n, d), exponent);
        const shown = isNormalized ? normalize(result) : result;
        expect(factorizePower(ratio(n, d), exponent, shown)).toEqual(expected(shown));
      }),
    );
  });

  it('gives what it could not factor of the base, with its exponent', () => {
    const base = ratio(3n * ABOVE * NEXT_ABOVE, 7);
    expect(factorizePower(base, -2, power(base, -2))).toEqual({
      numerator: { factors: [{ prime: 7n, exponent: 2 }] },
      denominator: { factors: [{ prime: 3n, exponent: 2 }], rest: { number: ABOVE * NEXT_ABOVE, exponent: 2 } },
    });
  });

  it('needs no time for the largest results', () => {
    const base = ratio(10n ** 60n - 3n, 10n ** 60n - 161n); // no small factors, and a prime
    const result = power(base, 999);
    const start = performance.now();

    const { numerator, denominator } = factorizePower(base, 999, result);

    expect(performance.now() - start).toBeLessThan(500);
    expect((numerator.rest?.exponent ?? numerator.factors.at(-1)!.exponent) % 999).toBe(0);
    expect(denominator).toEqual({ factors: [{ prime: 10n ** 60n - 161n, exponent: 999 }] });
  });
});
