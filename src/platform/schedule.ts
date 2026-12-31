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

import type { PlayRequest } from './ports.ts';

/** Times are in seconds. */
export interface NoteEvent {
  readonly frequency: number;
  /** From the start of the sound. */
  readonly start: number;
  /** Up to the start of the release. */
  readonly duration: number;
  readonly gain: number;
}

/**
 * In `Sound`, the peak of the first note can be 1.43 times its gain, so a note alone needs a limit. Several notes don't:
 * their phases differ, so even where all their waves are highest at once, the sum stays below 1.
 */
const TOGETHER = { duration: 3, totalGain: 0.8, maxGain: 0.68 };
/** The gain is for two notes, because the release of one overlaps the start of the next. */
const ONE_AT_A_TIME = { interval: 0.6, duration: 0.55, gain: 0.4 };

/** When and how loud each note sounds. What sounds at the same time never adds up to more than 1. */
export function schedule({ frequencies, mode }: PlayRequest): readonly NoteEvent[] {
  if (mode === 'together') {
    const { duration, totalGain, maxGain } = TOGETHER;
    const gain = Math.min(totalGain / frequencies.length, maxGain);
    return frequencies.map((frequency) => ({ frequency, start: 0, duration, gain }));
  }
  const { interval, duration, gain } = ONE_AT_A_TIME;
  return frequencies.map((frequency, i) => ({ frequency, start: i * interval, duration, gain }));
}
