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
import { chordRatioOf, formatChordRatio, termIndexOf } from './chord.ts';
import { isSameInterval, ratio, reduce, UNISON, type Ratio } from './ratio.ts';

const chordOf = (...ratios: readonly string[]) =>
  chordRatioOf(
    ratios.map((text) => {
      const [numerator, denominator] = text.split('/').map(BigInt);
      return ratio(numerator!, denominator!);
    }),
  );

const positive = fc.bigInt({ min: 1n, max: 10n ** 60n - 1n });
const anyRatio = fc
  .oneof(fc.tuple(positive, positive), fc.tuple(fc.integer({ min: 1, max: 20 }), fc.integer({ min: 1, max: 20 })))
  .map(([numerator, denominator]) => ratio(numerator, denominator));
const anyChord = fc.array(anyRatio, { maxLength: 32 });

const greatestCommonDivisor = (a: bigint, b: bigint): bigint => (b === 0n ? a : greatestCommonDivisor(b, a % b));

describe('chordRatioOf (CHD-3, CHD-4)', () => {
  it.each([
    [['5/4', '3/2'], '4:5:6', 0],
    [['5/6', '5/4', '3/2'], '10:12:15:18', 1], // 1/1 isn't always the first
    [['1/2'], '1:2', 1],
    [['3/2', '5/4', '7/4'], '4:5:6:7', 0], // ascending, whatever the order in the list
    [['6/4', '10/8'], '4:5:6', 0], // not reduced
    [['5/4', '3/2', '6/4', '1/1', '7/7'], '4:5:6', 0], // each one once
    [['2/1', '3/1'], '1:2:3', 0],
    [['1/1'], '1', 0],
    [[], '1', 0],
  ])('%j gives %s', (ratios, text, rootIndex) => {
    const chord = chordOf(...ratios);

    expect(chord.terms.join(':')).toBe(text);
    expect(chord.rootIndex).toBe(rootIndex);
  });

  it('gives ascending terms without a common divisor, one for each interval', async () => {
    await fc.assert(
      fc.property(anyChord, (ratios) => {
        const { terms, rootIndex } = chordRatioOf(ratios);

        expect(terms.every((term, i) => i === 0 || term > terms[i - 1]!)).toBe(true);
        expect(terms.reduce(greatestCommonDivisor)).toBe(1n);
        const root = terms[rootIndex]!;
        const intervals = [UNISON, ...ratios];
        for (const term of terms) {
          expect(intervals.some((r) => isSameInterval(r, { numerator: term, denominator: root }))).toBe(true);
        }
      }),
      { endOnFailure: true },
    );
  });
});

describe('termIndexOf', () => {
  it('finds the term of each ratio, reduced or not', async () => {
    expect(termIndexOf(chordOf('5/6', '5/4', '3/2'), ratio(6, 4))).toBe(3);
    expect(termIndexOf(chordOf('5/6', '5/4', '3/2'), UNISON)).toBe(1);

    await fc.assert(
      fc.property(anyChord, (ratios) => {
        const chord = chordRatioOf(ratios);
        const found = (r: Ratio) =>
          reduce({ numerator: chord.terms[termIndexOf(chord, r)]!, denominator: chord.terms[chord.rootIndex]! });

        expect(ratios.map(found)).toEqual(ratios.map(reduce));
      }),
      { endOnFailure: true },
    );
  });
});

describe('formatChordRatio (CHD-5)', () => {
  it('has every digit, and no spaces', () => {
    expect(formatChordRatio(chordOf('5/4', '3/2'))).toBe('4:5:6');
    const long = '9'.repeat(60);
    expect(formatChordRatio(chordOf(`${long}/1`))).toBe(`1:${long}`);
    expect(formatChordRatio(chordOf('531441/524288'))).toBe('524288:531441');
  });
});
