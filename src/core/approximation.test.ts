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
  DEFAULT_SEARCH,
  findCandidates,
  SEARCH_PRIMES,
  type SearchSettings,
  type SearchTarget,
} from './approximation.ts';
import { factorize } from './factorization.ts';
import { centsOf, centsOfSteps } from './interval-size.ts';
import { compareRatios, formatRatio, ratio, reduce } from './ratio.ts';

const find = (target: SearchTarget, changed: Partial<SearchSettings> = {}) =>
  findCandidates(target, { ...DEFAULT_SEARCH, ...changed });

const ratiosOf = (target: SearchTarget, changed: Partial<SearchSettings> = {}) =>
  find(target, changed).map((candidate) => formatRatio(candidate.ratio));

/** With the errors: "5/4 -13.7" */
const summaryOf = (target: SearchTarget, changed: Partial<SearchSettings> = {}) =>
  find(target, changed).map((candidate) => `${formatRatio(candidate.ratio)} ${candidate.error.toFixed(1)}`);

describe('findCandidates (TO-1, TO-2)', () => {
  it.each([
    {
      name: '400 cents',
      target: { cents: 400 },
      count: 10,
      simplest: ['5/4 -13.7', '33/26 12.7', '44/35 -3.8', '49/39 -4.8', '63/50 0.1'],
      closest: ['63/50 0.1', '121/96 0.7', '125/99 3.7'],
    },
    {
      name: '7 steps of 31-EDO',
      target: { cents: centsOfSteps(7, 31) },
      count: 9,
      simplest: ['7/6 -4.1', '33/28 13.5', '64/55 -8.6', '65/56 -13.0', '75/64 3.6'],
      closest: ['117/100 0.8', '90/77 -0.9', '75/64 3.6'],
    },
    {
      name: '729/512',
      target: { ratio: ratio(729, 512) },
      count: 9,
      simplest: ['10/7 5.8', '56/39 14.6', '63/44 9.7', '64/45 -2.0', '77/54 2.5'],
      closest: ['64/45 -2.0', '91/64 -2.4', '77/54 2.5'],
    },
    {
      name: '45/32',
      target: { ratio: ratio(45, 32) },
      count: 1,
      simplest: ['7/5 -7.7'],
      closest: ['7/5 -7.7'],
    },
    {
      name: '531441/524288',
      target: { ratio: ratio(531441, 524288) },
      count: 16,
      simplest: ['45/44 15.4', '49/48 12.2', '50/49 11.5', '55/54 8.3', '56/55 7.7'],
      closest: ['78/77 -1.1', '81/80 -2.0', '66/65 3.0'],
    },
  ])('finds the ratios near $name', ({ target, count, simplest, closest }) => {
    const simplestFirst = summaryOf(target, { sort: 'simplest' });
    const closestFirst = summaryOf(target, { sort: 'closest' });
    expect(simplestFirst).toHaveLength(count);
    expect(closestFirst).toHaveLength(count);
    expect(simplestFirst.slice(0, simplest.length)).toEqual(simplest);
    expect(closestFirst.slice(0, closest.length)).toEqual(closest);
  });

  it('gives the size of each candidate', () => {
    expect(find({ cents: 400 })[0]?.cents).toBeCloseTo(386.3137138648348, 9);
  });
});

describe('a ratio as the target (TO-1)', () => {
  it('finds only simpler ratios than the reduced target', () => {
    expect(ratiosOf({ ratio: ratio(90, 64) })).toEqual(['7/5']);
    expect(ratiosOf({ ratio: ratio(5, 4) })).toEqual([]);
    expect(ratiosOf({ ratio: ratio(7, 7) }, { tolerance: 100, maximum: 10000 })).toEqual([]);
  });

  it('finds descending ratios for a descending one', () => {
    expect(summaryOf({ ratio: ratio(32, 45) })).toEqual(['5/7 7.7']);
  });
});

describe('precision', () => {
  const MAJOR_THIRD = 386.3137138648348;

  it('includes the tolerance itself, with some slack for rounding errors', () => {
    expect(ratiosOf({ cents: 1216 })).toContain('2/1');
    expect(ratiosOf({ cents: MAJOR_THIRD + 16 + 5e-10 })).toContain('5/4');
    expect(ratiosOf({ cents: MAJOR_THIRD - 16 - 5e-10 })).toContain('5/4');
    expect(ratiosOf({ cents: MAJOR_THIRD + 16 + 2e-9 })).not.toContain('5/4');
    expect(ratiosOf({ cents: MAJOR_THIRD - 16 - 2e-9 })).not.toContain('5/4');
  });

  it('gives no error to a target in cents that is the size of the candidate', () => {
    expect(find({ cents: 1200 }, { sort: 'closest' })[0]?.error).toBe(0);
    expect(find({ cents: MAJOR_THIRD + 1e-10 }, { sort: 'closest' })[0]?.error).toBe(0);
    expect(find({ cents: MAJOR_THIRD - 1e-10 }, { sort: 'closest' })[0]?.error).toBe(0);
  });

  it('never gives the error 0 for a target ratio, which is a different interval', () => {
    const large = 10n ** 58n;
    const errorNear = (numerator: bigint) =>
      find({ ratio: ratio(numerator, 2n * large) }, { sort: 'closest' })[0]?.error;
    expect(errorNear(3n * large + 1n)).toBeLessThan(0);
    expect(errorNear(3n * large - 1n)).toBeGreaterThan(0);
    expect(errorNear(3n * large - 1n)).toBeLessThan(1e-9);
  });
});

describe('order (TO-4)', () => {
  it('puts the simpler of two equally close ratios first', () => {
    const ratios = ratiosOf({ cents: 600 }, { sort: 'closest', primes: [2, 3, 29], tolerance: 50 });
    expect(ratios.indexOf('81/58')).toBe(ratios.indexOf('116/81') - 1);
  });

  it.each(['simplest', 'closest'] as const)('puts the smaller of two equally simple ratios first: %s', (sort) => {
    expect(ratiosOf({ cents: 0 }, { sort, primes: [2, 3, 5], maximum: 25, tolerance: 75 })).toEqual([
      '1/1',
      '24/25',
      '25/24',
    ]);
  });
});

describe('search settings (TO-4)', () => {
  it.each([
    [100, '16/15'],
    [200, '9/8'],
    [300, '6/5'],
    [400, '5/4'],
    [500, '4/3'],
    [600, '45/32'],
    [700, '3/2'],
    [800, '8/5'],
    [900, '5/3'],
    [1000, '16/9'],
    [1100, '15/8'],
  ])('find the usual ratio of a step of 12-EDO by default: %i cents, %s', (cents, usual) => {
    expect(ratiosOf({ cents })).toContain(usual);
  });

  it('allow the primes from 2 to 37', () => {
    expect(SEARCH_PRIMES).toEqual([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37]);
    expect(ratiosOf({ cents: 251 }, { primes: SEARCH_PRIMES })).toContain('37/32');
    expect(ratiosOf({ cents: 251 })).not.toContain('37/32');
  });

  /** The rules of the search, checked on every pair of numbers. */
  const checkEveryPair = (cents: number, { tolerance, primes, maximum }: SearchSettings) => {
    const allowed = Array.from({ length: maximum }, (_, i) => BigInt(i + 1)).filter((n) =>
      factorize(n).factors.every(({ prime }) => primes.includes(Number(prime))),
    );
    return allowed
      .flatMap((numerator) => allowed.map((denominator) => ratio(numerator, denominator)))
      .filter((r) => reduce(r).numerator === r.numerator && Math.abs(centsOf(r) - cents) <= tolerance + 1e-9);
  };

  it('finds what a check of every pair of numbers finds', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: -130_000, max: 500_000 }).map((n) => n / 100),
        fc.record({
          tolerance: fc.double({ min: 0.1, max: 100, noNaN: true }),
          primes: fc.subarray([...SEARCH_PRIMES], { minLength: 1 }),
          maximum: fc.integer({ min: 2, max: 60 }),
          sort: fc.constantFrom('simplest', 'closest'),
        }),
        (cents, settings) => {
          const found = find({ cents }, settings).map((candidate) => candidate.ratio);
          expect(found.toSorted(compareRatios)).toEqual(checkEveryPair(cents, settings).toSorted(compareRatios));
        },
      ),
    );
  });

  it('takes under 100 ms with the widest settings', () => {
    const widest = { tolerance: 100, primes: SEARCH_PRIMES, maximum: 10000 };
    // The fastest of some runs, because a busy machine can slow down any one of them
    const times = Array.from({ length: 10 }, () => {
      const start = performance.now();
      expect(find({ cents: 0 }, widest)).toHaveLength(26875);
      return performance.now() - start;
    });
    expect(Math.min(...times)).toBeLessThan(100);
  });
});
