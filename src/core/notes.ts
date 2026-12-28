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

export const NOTE_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'] as const;
export type NoteName = (typeof NOTE_NAMES)[number];

/** The note that sounds as 1/1. The values of the kind that isn't in use are kept. */
export interface BaseNote {
  readonly kind: 'note' | 'frequency';
  readonly note: NoteName;
  readonly octave: number;
  /** In Hz. */
  readonly a4: number;
  /** In Hz. */
  readonly frequency: number;
}

/** A4 in semitones above C0. */
const A4_POSITION = 57;

/** Notes closer than this, in cents, are one note. */
const SAME_NOTE = 1e-9;

/** What people can hear, in Hz. */
const LOWEST_AUDIBLE = 20;
const HIGHEST_AUDIBLE = 20_000;
/** Relative. Rounding must not exclude a note that is exactly at a limit. */
const TOLERANCE = 1e-9;

/** In Hz. A note is in 12-EDO, from A4. */
export function baseFrequencyOf(base: BaseNote): number {
  if (base.kind === 'frequency') {
    return base.frequency;
  }
  const position = 12 * base.octave + NOTE_NAMES.indexOf(base.note);
  return base.a4 * 2 ** ((position - A4_POSITION) / 12);
}

/** The frequencies of 1/1 and of the intervals with the given sizes, ascending. Equal notes are there once. */
export function chordFrequencies(baseFrequency: number, cents: readonly number[]): readonly number[] {
  const sizes = [0, ...cents].sort((a, b) => a - b);
  return sizes
    .filter((size, i) => i === 0 || size - sizes[i - 1]! >= SAME_NOTE)
    .map((size) => baseFrequency * 2 ** (size / 1200));
}

/** Whether all notes can be heard, and otherwise why not. */
export function audibility(frequencies: readonly number[]): 'audible' | 'tooLow' | 'tooHigh' {
  if (frequencies.some((frequency) => frequency < LOWEST_AUDIBLE * (1 - TOLERANCE))) {
    return 'tooLow';
  }
  return frequencies.some((frequency) => frequency > HIGHEST_AUDIBLE * (1 + TOLERANCE)) ? 'tooHigh' : 'audible';
}
