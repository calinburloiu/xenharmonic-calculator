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
import { centsOf } from './interval-size.ts';
import { audibility, baseFrequencyOf, chordFrequencies, NOTE_NAMES, type BaseNote } from './notes.ts';
import { ratio } from './ratio.ts';

const C4: BaseNote = { kind: 'note', note: 'C', octave: 4, a4: 440, frequency: 100 };

const centsOfRatios = (...ratios: [number, number][]) => ratios.map(([n, d]) => centsOf(ratio(n, d)));

describe('baseFrequencyOf', () => {
  it.each([
    [{}, 261.6256],
    [{ note: 'A' }, 440],
    [{ note: 'A', a4: 432 }, 432],
    [{ note: 'B♭' }, 466.1638],
    [{ note: 'B', octave: 3 }, 246.9417],
    [{ octave: 0 }, 16.3516],
    [{ note: 'B', octave: 8 }, 7902.1328],
  ] as const)('gives a note its frequency in 12-EDO from A4: %o', (change, frequency) => {
    expect(baseFrequencyOf({ ...C4, ...change })).toBeCloseTo(frequency, 3);
  });

  it('goes up by a semitone from each note name to the next', () => {
    const frequencies = NOTE_NAMES.map((note) => baseFrequencyOf({ ...C4, note }));
    for (const [i, frequency] of frequencies.entries()) {
      expect(frequency).toBeCloseTo(261.6256 * 2 ** (i / 12), 3);
    }
  });

  it('gives the frequency itself if that is in use', () => {
    expect(baseFrequencyOf({ ...C4, kind: 'frequency' })).toBe(100);
  });
});

describe('chordFrequencies (SND-1)', () => {
  it('adds 1/1 to an interval', () => {
    const [base, fifth, ...others] = chordFrequencies(200, centsOfRatios([3, 2]));

    expect(base).toBe(200);
    expect(fifth).toBeCloseTo(300, 9);
    expect(others).toEqual([]);
  });

  it('goes from low to high, also below 1/1', () => {
    const frequencies = chordFrequencies(200, centsOfRatios([3, 2], [4, 5], [5, 4]));

    expect(frequencies.map((frequency) => Math.round(frequency * 1000) / 1000)).toEqual([160, 200, 250, 300]);
  });

  it('gives equal notes once', () => {
    expect(chordFrequencies(200, [])).toEqual([200]);
    expect(chordFrequencies(200, centsOfRatios([1, 1], [7, 7]))).toEqual([200]);
    expect(chordFrequencies(200, [700, 700 + 5e-10, 0])).toHaveLength(2);
    expect(chordFrequencies(200, [700, 700 + 2e-9])).toHaveLength(3);
  });

  it('is ascending, and has 1/1', async () => {
    const anyCents = fc.array(
      fc.integer({ min: -1_200_000, max: 1_200_000 }).map((n) => n / 100),
      { maxLength: 32 },
    );
    await fc.assert(
      fc.property(anyCents, (cents) => {
        const frequencies = chordFrequencies(200, cents);
        expect(frequencies).toEqual([...frequencies].sort((a, b) => a - b));
        expect(frequencies.some((frequency) => Math.abs(frequency - 200) < 1e-6)).toBe(true);
      }),
    );
  });
});

describe('audibility (SND-1)', () => {
  it.each([
    [[261.6, 392.4], 'audible'],
    [[20, 20_000], 'audible'],
    [[19.9, 261.6], 'tooLow'],
    [[261.6, 20_001], 'tooHigh'],
  ] as const)('of %o is %s', (frequencies, expected) => {
    expect(audibility(frequencies)).toBe(expected);
  });

  it('includes 20 Hz and 20 kHz, whatever the rounding', () => {
    expect(audibility(chordFrequencies(220, centsOfRatios([1, 11])))).toBe('audible');
    expect(audibility(chordFrequencies(1000, centsOfRatios([20, 1])))).toBe('audible');
    expect(audibility([19.99999])).toBe('tooLow');
    expect(audibility([20_000.01])).toBe('tooHigh');
  });

  it('is known for intervals of any size', () => {
    expect(audibility(chordFrequencies(200, [1200 * 199_000]))).toBe('tooHigh');
    expect(audibility(chordFrequencies(200, [-1200 * 199_000]))).toBe('tooLow');
  });
});
