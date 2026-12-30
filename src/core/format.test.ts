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

import { describe, expect, it } from 'vitest';
import {
  formatCents,
  formatEdoSize,
  formatFrequency,
  formatInteger,
  formatLongInteger,
  formatRatioText,
  formatSearch,
  formatShortInteger,
  formatSignedCents,
  formatSize,
  quote,
  speakCents,
  speakChordRatio,
  speakEdoSize,
  speakInteger,
  speakRatio,
  speakRatioText,
  speakSearch,
  speakSignedCents,
  speakSize,
  speakSteps,
  unitName,
  formatMove,
  formatOctaves,
  isShort,
  speakMove,
} from './format.ts';
import { DEFAULT_SEARCH, SEARCH_PRIMES } from './approximation.ts';
import { chordRatioOf } from './chord.ts';
import { centsOf, centsOfSteps } from './interval-size.ts';
import { power, ratio } from './ratio.ts';

const TINY_COMMA = centsOf(ratio(10n ** 60n - 1n, 10n ** 60n - 2n));

/** Thin spaces, U+2009, are hard to tell from spaces, so the expected texts have `_` for them. */
function thin(text: string): string {
  return text.replaceAll('_', '\u2009');
}

describe('frequency (SND-3)', () => {
  it.each([
    [261.6255653, '261.63 Hz'],
    [16.3516, '16.35 Hz'],
    [440, '440.00 Hz'],
  ])('has two decimals: %d', (frequency, text) => {
    expect(formatFrequency(frequency)).toBe(text);
  });
});

describe('size in cents (RAT-5)', () => {
  it.each([
    [386.3137, '386.3¢', '386.3 cents'],
    [-386.3137, '\u2212386.3¢', '\u2212386.3 cents'],
    [1200, '1200.0¢', '1200.0 cents'],
    [140390.96, '140391.0¢', '140391.0 cents'],
    [0.05, '0.1¢', '0.1 cents'],
  ])('has one decimal and no plus sign: %d', (cents, text, spoken) => {
    expect(formatCents(cents)).toBe(text);
    expect(speakCents(cents)).toBe(spoken);
  });

  it.each([0, -0])('has no sign if it is exactly zero: %d', (cents) => {
    expect(formatCents(cents)).toBe('0.0¢');
    expect(speakCents(cents)).toBe('0.0 cents');
  });

  it.each([
    [0.04, '+0.0¢', '+0.0 cents'],
    [-0.04, '\u22120.0¢', '\u22120.0 cents'],
    [TINY_COMMA, '+0.0¢', '+0.0 cents'],
    [-TINY_COMMA, '\u22120.0¢', '\u22120.0 cents'],
  ])('has a sign if it only rounds to zero: %d', (cents, text, spoken) => {
    expect(formatCents(cents)).toBe(text);
    expect(speakCents(cents)).toBe(spoken);
  });
});

describe('error or offset in cents', () => {
  it.each([
    [-13.6863, '\u221213.7¢', '\u221213.7 cents'],
    [0.1, '+0.1¢', '+0.1 cents'],
    [0.04, '+0.0¢', '+0.0 cents'],
    [-0.04, '\u22120.0¢', '\u22120.0 cents'],
  ])('is always signed: %d', (cents, text, spoken) => {
    expect(formatSignedCents(cents)).toBe(text);
    expect(speakSignedCents(cents)).toBe(spoken);
  });

  it.each([0, -0])('has no sign if it is exactly zero: %d', (cents) => {
    expect(formatSignedCents(cents)).toBe('0.0¢');
    expect(speakSignedCents(cents)).toBe('0.0 cents');
  });
});

describe('size in an EDO (UNIT-2)', () => {
  it.each([
    [centsOf(ratio(3, 2)), 31, '18\\31 +5.2¢', '18 steps of 31-EDO, +5.2 cents'],
    [centsOf(ratio(4, 5)), 31, '\u221210\\31 +0.8¢', '\u221210 steps of 31-EDO, +0.8 cents'],
    [centsOf(ratio(5, 4)), 12, '4\\12 \u221213.7¢', '4 steps of 12-EDO, \u221213.7 cents'],
    [1200, 12, '12\\12 0.0¢', '12 steps of 12-EDO, 0.0 cents'],
    [centsOfSteps(27, 31), 31, '27\\31 0.0¢', '27 steps of 31-EDO, 0.0 cents'],
    [0, 31, '0\\31 0.0¢', '0 steps of 31-EDO, 0.0 cents'],
    [TINY_COMMA, 31, '0\\31 +0.0¢', '0 steps of 31-EDO, +0.0 cents'],
    [-TINY_COMMA, 31, '0\\31 \u22120.0¢', '0 steps of 31-EDO, \u22120.0 cents'],
  ])('has the steps and the signed offset: %d in %i-EDO', (cents, edo, text, spoken) => {
    expect(formatEdoSize(cents, edo)).toBe(text);
    expect(speakEdoSize(cents, edo)).toBe(spoken);
  });

  it.each([
    [100, '1 step of 12-EDO, 0.0 cents'],
    [-100, '\u22121 step of 12-EDO, 0.0 cents'],
  ])('is read in the singular for one step: %d', (cents, spoken) => {
    expect(speakEdoSize(cents, 12)).toBe(spoken);
  });

  it('groups the digits of the steps like every computed integer, but not those of the EDO', () => {
    expect(formatEdoSize(12000, 9999)).toBe(thin('99_990\\9999 0.0¢'));
    expect(formatEdoSize(-12000, 9999)).toBe(thin('\u221299_990\\9999 0.0¢'));
    expect(speakEdoSize(12000, 9999)).toBe('99990 steps of 9999-EDO, 0.0 cents');
  });
});

describe('formatInteger', () => {
  it.each([
    [1n, '1'],
    [9999n, '9999'],
    [10000n, '10_000'],
    [531441n, '531_441'],
    [1000000n, '1_000_000'],
    [147808829414345923316083210206383297601n, '147_808_829_414_345_923_316_083_210_206_383_297_601'],
  ])('separates groups of three with thin spaces from 5 digits on: %d', (n, text) => {
    expect(formatInteger(n)).toBe(thin(text));
  });
});

describe('formatLongInteger (RAT-10)', () => {
  it.each([
    [9999n, '9999'],
    [531441n, '531_441'],
    [10n ** 59n, `100${'_000'.repeat(19)}`],
    [10n ** 60n + 123456789n, '1_000_000_000_000 … 123_456_789 (61\u00a0digits)'],
    [10n ** 95n * 26n, '2_600_000_000_000 … 000_000_000 (97\u00a0digits)'],
    [10n ** 95n, '100_000_000_000_000 … 000_000_000 (96\u00a0digits)'],
  ])('groups the digits, and over 60 keeps the first 5 groups, the last 3 and the length: %d', (n, text) => {
    expect(formatLongInteger(n)).toBe(thin(text));
  });
});

describe('formatShortInteger', () => {
  it.each([
    [9999n, '9999'],
    [531441n, '531_441'],
    [999999999n, '999_999_999'],
    [2147483648n, '2_147…648'],
    [3486784401n, '3_486…401'],
    [147808829414345923316083210206383297601n, '147_808…601'],
  ])('keeps the first two groups and the last one over 9 digits: %d', (n, text) => {
    expect(formatShortInteger(n)).toBe(thin(text));
  });
});

describe('speakInteger', () => {
  it.each([
    [15n, '15'],
    [531441n, '531441'],
    [999999999999n, '999999999999'],
    [1000000000000n, '13-digit number'],
    [147808829414345923316083210206383297601n, '39-digit number'],
  ])('gives the length of a number over 12 digits: %d', (n, spoken) => {
    expect(speakInteger(n)).toBe(spoken);
  });
});

describe('speakRatio', () => {
  it.each([
    [ratio(6, 4), '6/4'],
    [ratio(10n ** 38n, 3n), '39-digit number/3'],
  ])('%o', (r, spoken) => {
    expect(speakRatio(r)).toBe(spoken);
  });
});

describe('size in the unit chosen (UNIT-1)', () => {
  it.each([
    [{ kind: 'cents' }, 'Cents', '702.0¢', '702.0 cents'],
    [{ kind: 'edo', edo: 31 }, '31-EDO', '18\\31 +5.2¢', '18 steps of 31-EDO, +5.2 cents'],
  ] as const)('%o', (unit, name, text, spoken) => {
    const fifth = centsOf(ratio(3n, 2n));

    expect(unitName(unit)).toBe(name);
    expect(formatSize(fifth, unit)).toBe(text);
    expect(speakSize(fifth, unit)).toBe(spoken);
  });
});

describe('quote (RAT-7)', () => {
  it.each([
    ['hello', '“hello”'],
    ['x'.repeat(20), `“${'x'.repeat(20)}”`],
    ['x'.repeat(21), `“${'x'.repeat(20)}…”`],
    ['  two\n\n lines ', '“two lines”'],
    [`${'𝄞'.repeat(21)}`, `“${'𝄞'.repeat(20)}…”`], // never half a character
  ])('%j is %s', (text, quoted) => {
    expect(quote(text)).toBe(quoted);
  });
});

describe('steps of an EDO', () => {
  it.each([
    [18, '18 steps of 31-EDO'],
    [1, '1 step of 31-EDO'],
    [0, '0 steps of 31-EDO'],
  ])('are read without an offset: %d', (steps, spoken) => {
    expect(speakSteps(steps, 31)).toBe(spoken);
  });
});

describe('the settings of a search (TO-4)', () => {
  it.each([
    [{}, '±16¢, primes 2–13, up to 128', 'tolerance 16 cents, primes 2 to 13, up to 128'],
    [{ tolerance: 0.5 }, '±0.5¢, primes 2–13, up to 128', 'tolerance 0.5 cents, primes 2 to 13, up to 128'],
    [{ maximum: 10000 }, '±16¢, primes 2–13, up to 10000', 'tolerance 16 cents, primes 2 to 13, up to 10000'],
    [{ primes: [2, 3] }, '±16¢, primes 2–3, up to 128', 'tolerance 16 cents, primes 2 to 3, up to 128'],
    [{ primes: [3, 5, 7] }, '±16¢, primes 3, 5, 7, up to 128', 'tolerance 16 cents, primes 3, 5, 7, up to 128'],
    [{ primes: SEARCH_PRIMES }, '±16¢, primes 2–37, up to 128', 'tolerance 16 cents, primes 2 to 37, up to 128'],
    [{ primes: [2, 5] }, '±16¢, primes 2, 5, up to 128', 'tolerance 16 cents, primes 2, 5, up to 128'],
    [{ primes: [2] }, '±16¢, prime 2, up to 128', 'tolerance 16 cents, prime 2, up to 128'],
  ])('are short, and list primes that are not a full run from 2: %o', (changed, text, spoken) => {
    const settings = { ...DEFAULT_SEARCH, ...changed };
    expect(formatSearch(settings)).toBe(text);
    expect(speakSearch(settings)).toBe(spoken);
  });
});

describe('a ratio as it was typed (CHD-1)', () => {
  it.each([
    ['7', '4', '7/4', '7/4'],
    [' 06 ', '4', '6/4', '6/4'],
    ['3', '', '3/?', '3/?'],
    ['0', '5a', '?/?', '?/?'],
    ['531441', '524288', '531\u2009441/524\u2009288', '531441/524288'],
    ['1'.repeat(61), '4', '1\u2009111…111/4', '61-digit number/4'],
  ])('"%s"/"%s" is short, with ? for what is missing or wrong', (numerator, denominator, text, spoken) => {
    expect(formatRatioText({ numerator, denominator })).toBe(text);
    expect(speakRatioText({ numerator, denominator })).toBe(spoken);
  });
});

describe('a chord ratio (CHD-3)', () => {
  const long = 10n ** 38n;

  it.each([
    [[ratio(5, 4), ratio(3, 2)], '4 to 5 to 6, 1/1 is 4'],
    [[ratio(5, 6), ratio(5, 4), ratio(3, 2)], '10 to 12 to 15 to 18, 1/1 is 12'],
    [[ratio(long + 1n, long)], '39-digit number to 39-digit number, 1/1 is 39-digit number'],
  ])('is spoken with the number of 1/1, and long numbers by their length: %#', (ratios, spoken) => {
    expect(speakChordRatio(chordRatioOf(ratios))).toBe(spoken);
  });
});

describe('a result that was moved into the octave (OPS-5)', () => {
  it.each([
    [ratio(9, 4), -1, '9/4 moved down 1 octave.'],
    [ratio(5, 6), 1, '5/6 moved up 1 octave.'],
    [ratio(1, 3), 2, '1/3 moved up 2 octaves.'],
  ])('says from where, and by how many octaves: %o', (from, octaves, text) => {
    expect(formatMove({ from, octaves })).toBe(text);
    expect(speakMove({ from, octaves })).toBe(text);
  });

  it('has long numbers in groups on the screen, and their length for screen readers', () => {
    const move = { from: ratio(531441, 4096), octaves: -7 };
    expect(formatMove(move)).toBe('531\u2009441/4096 moved down 7 octaves.');
    expect(speakMove(move)).toBe('531441/4096 moved down 7 octaves.');

    expect(speakMove({ from: ratio(1234567890123, 4), octaves: -38 })).toBe('13-digit number/4 moved down 38 octaves.');
  });

  it('leaves out a ratio of more than 24 characters, not counting the spaces', () => {
    const longest = ratio(123456789013, 12345678901);
    expect(isShort(longest)).toBe(true);
    expect(formatMove({ from: longest, octaves: -3 })).toBe(
      '123\u2009456\u2009789\u2009013/12\u2009345\u2009678\u2009901 moved down 3 octaves.',
    );

    const tooLong = { from: power(ratio(3, 2), 999), octaves: -584 };
    expect(isShort(tooLong.from)).toBe(false);
    expect(formatMove(tooLong)).toBe('Moved down 584 octaves.');
    expect(speakMove(tooLong)).toBe('Moved down 584 octaves.');
  });

  it('has the octaves in groups, too, from 5 digits on', () => {
    const move = { from: power(ratio(10n ** 60n - 1n, 1), 999), octaves: -199116 };
    expect(formatMove(move)).toBe('Moved down 199\u2009116 octaves.');
    expect(speakMove(move)).toBe('Moved down 199116 octaves.');
  });

  it.each([
    [-1, '\u22121 oct.'],
    [1, '+1 oct.'],
    [-584, '\u2212584 oct.'],
    [199117, '+199\u2009117 oct.'],
  ])('has a short form: %d', (octaves, text) => {
    expect(formatOctaves(octaves)).toBe(text);
  });
});
