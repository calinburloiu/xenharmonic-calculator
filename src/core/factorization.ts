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

import { TRIAL_DIVISION_LIMIT } from './limits.ts';
import { invert, reduce, twosIn, type Ratio } from './ratio.ts';

export interface PrimePower {
  readonly prime: bigint;
  readonly exponent: number;
}

export interface Factorization {
  /** Ascending. Empty for 1. */
  readonly factors: readonly PrimePower[];
  readonly rest?: UnfactoredPower;
}

/** A composite number whose prime factors are all above 1,000,000. Finding them could take forever. */
export interface UnfactoredPower {
  readonly number: bigint;
  /** Above 1 only in a power of a ratio. */
  readonly exponent: number;
}

export interface RatioFactorization {
  readonly numerator: Factorization;
  readonly denominator: Factorization;
}

/**
 * The bases of the test of Miller and Rabin: the first 24 primes. It is proven for numbers up to 3.3 × 10^24. Above, the
 * chance that it takes a composite number for a prime is negligible.
 */
const BASES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89].map(BigInt);

/** `n` is positive. Every number under 10^12 is factored completely. */
export function factorize(n: bigint): Factorization {
  if (n <= 0n) {
    throw new RangeError(`Only a positive number has prime factors: ${n}`);
  }
  const factors: PrimePower[] = [];
  let rest = n;
  let isRestPrime = false;
  for (const prime of smallPrimes()) {
    if (prime * prime > rest) {
      isRestPrime = true; // or it is 1
      break;
    }
    let exponent = 0;
    while (rest % prime === 0n) {
      rest /= prime;
      exponent++;
    }
    if (exponent > 0) {
      factors.push({ prime, exponent });
    }
  }
  if (rest === 1n) {
    return { factors };
  }
  return isRestPrime || isPrime(rest)
    ? { factors: [...factors, { prime: rest, exponent: 1 }] }
    : { factors, rest: { number: rest, exponent: 1 } };
}

/** The ratio isn't reduced for it. */
export function factorizeRatio(r: Ratio): RatioFactorization {
  return { numerator: factorize(r.numerator), denominator: factorize(r.denominator) };
}

/**
 * The factors of `result`, which is `base` to the power of `exponent`, reduced, and maybe moved by octaves. They come from
 * those of `base`, because factoring the largest powers takes minutes.
 */
export function factorizePower(base: Ratio, exponent: number, result: Ratio): RatioFactorization {
  const { numerator, denominator } = reduce(exponent < 0 ? invert(base) : base);
  const times = Math.abs(exponent);
  return {
    numerator: raise(numerator, times, twosIn(result.numerator)),
    denominator: raise(denominator, times, twosIn(result.denominator)),
  };
}

/** `twos` are the factors of 2 that the power really has: octaves add and remove some. */
function raise(base: bigint, exponent: number, twos: number): Factorization {
  const { factors, rest } = exponent === 0 ? { factors: [] } : factorize(base);
  const odd = factors.filter(({ prime }) => prime !== 2n);
  return {
    factors: [
      ...(twos === 0 ? [] : [{ prime: 2n, exponent: twos }]),
      ...odd.map((factor) => ({ prime: factor.prime, exponent: factor.exponent * exponent })),
    ],
    ...(rest === undefined ? {} : { rest: { number: rest.number, exponent: rest.exponent * exponent } }),
  };
}

let primes: readonly bigint[] | undefined;

/** All primes under the limit, from a sieve that is built on first use. */
function smallPrimes(): readonly bigint[] {
  if (primes === undefined) {
    const isComposite = new Uint8Array(TRIAL_DIVISION_LIMIT);
    const found: bigint[] = [];
    for (let i = 2; i < TRIAL_DIVISION_LIMIT; i++) {
      if (isComposite[i] === 0) {
        found.push(BigInt(i));
        for (let multiple = i * i; multiple < TRIAL_DIVISION_LIMIT; multiple += i) {
          isComposite[multiple] = 1;
        }
      }
    }
    primes = found;
  }
  return primes;
}

/** The test of Miller and Rabin, for an odd number above all bases. */
function isPrime(n: bigint): boolean {
  let odd = n - 1n;
  let twos = 0;
  while (odd % 2n === 0n) {
    odd /= 2n;
    twos++;
  }
  return BASES.every((base) => {
    let x = powerModulo(base, odd, n);
    if (x === 1n) {
      return true;
    }
    for (let i = 0; i < twos; i++) {
      if (x === n - 1n) {
        return true;
      }
      x = (x * x) % n;
    }
    return false;
  });
}

function powerModulo(base: bigint, exponent: bigint, modulus: bigint): bigint {
  let result = 1n;
  for (let square = base; exponent > 0n; exponent /= 2n) {
    if (exponent % 2n === 1n) {
      result = (result * square) % modulus;
    }
    square = (square * square) % modulus;
  }
  return result;
}
