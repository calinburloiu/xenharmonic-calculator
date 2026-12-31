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

import { centsOf, PRECISION } from './interval-size.ts';
import { divide, ratio, reduce, type Ratio } from './ratio.ts';

export interface SearchSettings {
  /** The largest error allowed, in cents. */
  readonly tolerance: number;
  /** The primes allowed as factors: at least one of `SEARCH_PRIMES`, ascending. */
  readonly primes: readonly number[];
  /** The largest numerator or denominator allowed. */
  readonly maximum: number;
  readonly sort: 'simplest' | 'closest';
}

export interface Candidate {
  /** Reduced. */
  readonly ratio: Ratio;
  readonly cents: number;
  /** The candidate's size minus the target's, in cents. */
  readonly error: number;
}

/** For a ratio, only simpler ones are found: numerator × denominator smaller than that of the reduced target. */
export type SearchTarget = { readonly cents: number } | { readonly ratio: Ratio };

export const SEARCH_PRIMES: readonly number[] = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37];

export const DEFAULT_SEARCH: SearchSettings = {
  tolerance: 16,
  primes: [2, 3, 5, 7, 11, 13],
  maximum: 128,
  sort: 'simplest',
};

/** A number that may be a numerator or a denominator, with its size over 1. */
interface Term {
  readonly value: number;
  readonly cents: number;
}

/** All candidates, in the order of the settings. Fast enough for every key press, also with the widest settings. */
export function findCandidates(target: SearchTarget, settings: SearchSettings): readonly Candidate[] {
  const targetCents = 'ratio' in target ? centsOf(target.ratio) : target.cents;
  const isSimpler = 'ratio' in target ? simplerThan(target.ratio) : () => true;
  const tolerance = settings.tolerance + PRECISION;
  const terms = termsOf(settings);
  const candidates: Candidate[] = [];
  // The numerators that match a denominator follow each other. As the denominator grows, both ends only move up
  let start = 0;
  let end = 0;
  for (const denominator of terms) {
    const matching = denominator.cents + targetCents;
    start = skipTo(terms, start, (cents) => cents >= matching - tolerance);
    end = skipTo(terms, end, (cents) => cents > matching + tolerance);
    for (const numerator of terms.slice(start, end)) {
      if (areCoprime(numerator.value, denominator.value) && isSimpler(numerator.value * denominator.value)) {
        const found = ratio(numerator.value, denominator.value);
        const cents = numerator.cents - denominator.cents;
        candidates.push({ ratio: found, cents, error: errorOf(found, cents - targetCents, target) });
      }
    }
  }
  return candidates.sort(settings.sort === 'simplest' ? compareSimplicity : compareError);
}

/** The numbers up to the maximum that have only the allowed primes as factors, ascending. */
function termsOf({ primes, maximum }: SearchSettings): readonly Term[] {
  const terms: Term[] = [];
  for (let value = 1; value <= maximum; value++) {
    let rest = value;
    for (const prime of primes) {
      while (rest % prime === 0) {
        rest /= prime;
      }
    }
    if (rest === 1) {
      terms.push({ value, cents: centsOf(ratio(value, 1)) });
    }
  }
  return terms;
}

/** The first index from `index` on whose size passes the test, or the length. */
function skipTo(terms: readonly Term[], index: number, test: (cents: number) => boolean): number {
  let term = terms[index];
  while (term !== undefined && !test(term.cents)) {
    term = terms[++index];
  }
  return index;
}

function simplerThan(r: Ratio): (complexity: number) => boolean {
  const limit = complexityOf(reduce(r));
  return (complexity) => complexity < limit;
}

/**
 * An error so small that it may be only rounding is 0 for a target in cents. A target ratio is never the candidate, so
 * there it is calculated exactly.
 */
function errorOf(candidate: Ratio, difference: number, target: SearchTarget): number {
  if (Math.abs(difference) >= PRECISION) {
    return difference;
  }
  return 'ratio' in target ? centsOf(divide(candidate, target.ratio)) : 0;
}

function complexityOf(r: Ratio): bigint {
  return r.numerator * r.denominator;
}

function compareSimplicity(a: Candidate, b: Candidate): number {
  return Number(complexityOf(a.ratio) - complexityOf(b.ratio) || a.ratio.numerator - b.ratio.numerator);
}

/**
 * Errors that differ only by rounding are equal, as those of 81/58 and 116/81 for 600 cents. At most two candidates can
 * be equally close, one on each side of the target, so this is a consistent order.
 */
function compareError(a: Candidate, b: Candidate): number {
  const difference = Math.abs(a.error) - Math.abs(b.error);
  return Math.abs(difference) < PRECISION ? compareSimplicity(a, b) : difference;
}

function areCoprime(a: number, b: number): boolean {
  while (b !== 0) {
    [a, b] = [b, a % b];
  }
  return a === 1;
}
