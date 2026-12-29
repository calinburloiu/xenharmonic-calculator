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
import { factorize } from './factorization.ts';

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
    expect(factorize(n).rest).toBe(rest);
  });

  it('always gives factors with the product n, and all of them below 10^12', async () => {
    await fc.assert(
      fc.property(fc.bigInt(1n, 10n ** 60n - 1n), fc.bigInt(1n, 10n ** 12n - 1n), (large, small) => {
        const { factors, rest = 1n } = factorize(large);
        expect(factors.reduce((product, { prime, exponent }) => product * prime ** BigInt(exponent), rest)).toBe(large);
        expect(factorize(small).rest).toBeUndefined();
      }),
    );
  });

  it.each([0n, -6n])('refuses %s', (n) => {
    expect(() => factorize(n)).toThrow(RangeError);
  });
});
