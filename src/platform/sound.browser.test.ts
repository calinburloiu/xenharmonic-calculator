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

import { describe, expect, it, vi } from 'vitest';
import type { PlayRequest } from './ports.ts';
import { schedule, type NoteEvent } from './schedule.ts';
import { Sound } from './sound.ts';

const SAMPLE_RATE = 44_100;
const NOTE: NoteEvent = { frequency: 200, start: 0, duration: 1.5, gain: 0.5 };
const CHORD = Array.from({ length: 33 }, (_, i) => 100 * (1 + i / 8));

/** Renders the sound, which starts at 0.1 s, into samples. */
async function render(
  notes: readonly NoteEvent[],
  seconds: number,
  change: (sound: Sound) => void = () => {},
  onEnded: () => void = () => {},
): Promise<Float32Array> {
  const context = new OfflineAudioContext(1, seconds * SAMPLE_RATE, SAMPLE_RATE);
  change(new Sound(context, notes, 0.1, onEnded));
  return (await context.startRendering()).getChannelData(0);
}

const between = (samples: Float32Array, from: number, to: number) =>
  samples.subarray(Math.round(from * SAMPLE_RATE), Math.round(to * SAMPLE_RATE));

const peak = (samples: Float32Array) => samples.reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);

/** The largest step from one sample to the next. A click is a step that is larger than those of the note itself. */
const largestStep = (samples: Float32Array) =>
  samples.reduce((max, sample, i) => (i === 0 ? 0 : Math.max(max, Math.abs(sample - samples[i - 1]!))), 0);

/** The amplitude of one frequency, by a Fourier transform. */
function amplitudeOf(frequency: number, samples: Float32Array): number {
  let real = 0;
  let imaginary = 0;
  samples.forEach((sample, i) => {
    const angle = (2 * Math.PI * frequency * i) / SAMPLE_RATE;
    real += sample * Math.cos(angle);
    imaginary += sample * Math.sin(angle);
  });
  return (2 * Math.hypot(real, imaginary)) / samples.length;
}

/** A sample of a note while it is held, at a time in seconds from its start. The index is its place in the chord. */
function heldNote({ frequency, gain }: NoteEvent, index: number, time: number): number {
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  let sum = 0;
  for (let harmonic = 1; harmonic <= 19; harmonic++) {
    const phase = (Math.PI * harmonic ** 2) / 19 + index * goldenAngle;
    sum += (0.87 / harmonic ** 1.5) * Math.sin(2 * Math.PI * harmonic * frequency * time + phase);
  }
  return sum * gain * 0.7;
}

/** How much the loudness near one frequency changes: the highest amplitude divided by the lowest. */
function beating(frequency: number, samples: Float32Array): number {
  const window = 0.03;
  const amplitudes = Array.from({ length: 50 }, (_, i) =>
    amplitudeOf(frequency, between(samples, i * 0.01, i * 0.01 + window)),
  );
  return Math.max(...amplitudes) / Math.min(...amplitudes);
}

describe('timbre (SND-1)', () => {
  it('has all harmonics from the 1st to the 19th, which fade by 1 / k^1.5, and no others', async () => {
    const sustained = between(await render([NOTE], 2), 0.5, 1.5);
    const fundamental = amplitudeOf(200, sustained);

    expect(fundamental).toBeCloseTo(0.87 * 0.5 * 0.7, 3);
    for (let harmonic = 2; harmonic <= 19; harmonic++) {
      const relative = amplitudeOf(200 * harmonic, sustained) / fundamental;
      expect(relative * harmonic ** 1.5, `harmonic ${harmonic}`).toBeCloseTo(1, 1);
    }
    for (const other of [0.5, 1.5, 7.5, 20, 21, 24]) {
      expect(amplitudeOf(200 * other, sustained) / fundamental).toBeLessThan(0.001);
    }
  });

  it.each(['together', 'oneAtATime'] as const)('has fixed phases, not aligned: %s', async (mode) => {
    const notes = schedule({ frequencies: [200, 250, 300], mode });
    const samples = await render(notes, 4);

    for (const { start } of notes) {
      let largestError = 0;
      for (let time = start + 0.25; time < start + 0.5; time += 0.001) {
        const position = Math.round((0.1 + time) * SAMPLE_RATE);
        const exactTime = position / SAMPLE_RATE - 0.1;
        const expected = notes
          .map((note, i) => (note.start === start ? heldNote(note, i, exactTime - start) : 0))
          .reduce((sum, sample) => sum + sample);
        largestError = Math.max(largestError, Math.abs(samples[position]! - expected));
      }
      expect(largestError, `notes at ${start} s`).toBeLessThan(0.005);
    }
  });

  it('lets the beating of 400¢ be heard, which 5/4 does not have', async () => {
    const thirds = [2 ** (1 / 3), 5 / 4].map(async (third) => {
      const samples = await render(schedule({ frequencies: [261.6, 261.6 * third], mode: 'together' }), 2);
      return beating(261.6 * 5, between(samples, 0.5, 1.5));
    });
    const [tempered, just] = await Promise.all(thirds);

    expect(tempered).toBeGreaterThan(3);
    expect(just).toBeLessThan(1.5);
  });

  it('starts quickly but without a click, and decays to 70%', async () => {
    const samples = await render([NOTE], 2);

    expect(peak(between(samples, 0, 0.099))).toBe(0);
    expect(peak(between(samples, 0.1, 0.102))).toBeLessThan(0.2);
    const loudest = peak(between(samples, 0.1, 0.125));
    expect(loudest).toBeGreaterThan(0.6);
    expect(peak(between(samples, 0.35, 1.5)) / loudest).toBeCloseTo(0.7, 1);
  });

  it.each([
    ['one note alone', { frequencies: [262], mode: 'together' }],
    ['one high note alone', { frequencies: [3000], mode: 'together' }],
    ['two notes whose peaks meet', { frequencies: [214, 483.3], mode: 'together' }],
    ['three notes whose peaks meet', { frequencies: [173.9, 412.9, 472.7], mode: 'together' }],
    ['low notes together', { frequencies: [30, 45], mode: 'together' }],
    ['high notes together', { frequencies: [8000, 12_000], mode: 'together' }],
    ['a chord of 33 notes together', { frequencies: CHORD, mode: 'together' }],
    ['equal phases together', { frequencies: [200, 200.0001, 200.0002], mode: 'together' }],
    ['one note after the other', { frequencies: [200, 200.0001, 300, 400], mode: 'oneAtATime' }],
  ] as [string, PlayRequest][])('never clips: %s', async (_, request) => {
    const loudest = peak(await render(schedule(request), 4));

    expect(loudest).toBeGreaterThan(0.1);
    expect(loudest).toBeLessThanOrEqual(1);
  });
});

describe('the longest chord, 1/1 and 32 ratios (CHD-6)', () => {
  it('has every note at its time, one after the other, and never clips', async () => {
    const onEnded = vi.fn();
    const samples = await render(schedule({ frequencies: CHORD, mode: 'oneAtATime' }), 21, undefined, onEnded);

    expect(peak(samples)).toBeLessThanOrEqual(0.8);
    CHORD.forEach((frequency, i) => {
      const alone = between(samples, 0.1 + i * 0.6 + 0.2, 0.1 + i * 0.6 + 0.5); // the one before has ended
      expect(amplitudeOf(frequency, alone), `note ${i}`).toBeGreaterThan(0.15);
    });
    expect(peak(between(samples, 0.1 + 33 * 0.6 + 0.11, 21))).toBe(0);
    await expect.poll(() => onEnded.mock.calls.length).toBe(1);
  });

  it('has all notes at once, equally loud', async () => {
    const samples = between(await render(schedule({ frequencies: CHORD, mode: 'together' }), 4), 0.5, 2.9);

    // Of the lowest ones, no other note has a partial at the same frequency
    const amplitudes = CHORD.slice(0, 8).map((frequency) => amplitudeOf(frequency, samples));
    expect(Math.min(...amplitudes)).toBeGreaterThan(0.005);
    expect(Math.max(...amplitudes) / Math.min(...amplitudes)).toBeLessThan(1.1);
  });
});

describe('the end of a sound', () => {
  it.each([
    ['together', 3.1, 3.25],
    ['oneAtATime', 1.25, 1.4],
  ] as const)('comes without a click: %s', async (mode, release, end) => {
    // Not multiples of each other, or the notes would be at 0 when the release starts, where nothing can click
    const samples = await render(schedule({ frequencies: [201.3, 301.1], mode }), 4);

    expect(peak(between(samples, release + 0.04, release + 0.05))).toBeGreaterThan(0.1);
    expect(peak(between(samples, end - 0.001, end))).toBeLessThan(0.01);
    expect(peak(between(samples, end + 0.001, 4))).toBe(0);
    const whileHeld = largestStep(between(samples, release - 0.3, release));
    expect(largestStep(between(samples, release, 4))).toBeLessThanOrEqual(whileHeld * 1.001);
  });

  it.each([
    ['during the attack', 0.105],
    ['during the decay', 0.2],
    ['while the note is held', 0.7],
    ['during the release', 1.65],
  ])('comes early and without a click after stop: %s', async (_, at) => {
    let silentAt = 0;
    const samples = await render([NOTE], 2, (sound) => (silentAt = sound.stop(at)));

    expect(silentAt).toBeCloseTo(at + 0.03, 9);
    expect(peak(between(samples, at - 0.005, at))).toBeGreaterThan(0.01);
    expect(peak(between(samples, silentAt - 0.001, silentAt))).toBeLessThan(0.04);
    expect(peak(between(samples, silentAt + 0.001, 2))).toBe(0);
    const ofTheNote = largestStep(between(await render([NOTE], 2), 0.1, 0.2));
    expect(largestStep(samples)).toBeLessThanOrEqual(ofTheNote);
  });

  it('leaves out the notes that have not started when it is stopped', async () => {
    const notes = schedule({ frequencies: [200, 300, 400], mode: 'oneAtATime' });
    const samples = await render(notes, 2, (sound) => sound.stop(0.4));

    expect(peak(between(samples, 0.2, 0.4))).toBeGreaterThan(0.1);
    expect(peak(between(samples, 0.44, 2))).toBe(0);
  });

  it('is reported once, after the last note', async () => {
    const onEnded = vi.fn();
    await render(schedule({ frequencies: [200, 300], mode: 'oneAtATime' }), 2, undefined, onEnded);

    await expect.poll(() => onEnded.mock.calls.length).toBe(1);
  });

  it('is not reported after stop, because who stops it knows', async () => {
    const onEnded = vi.fn();
    await render([NOTE], 2, (sound) => sound.stop(0.5), onEnded);
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(onEnded).not.toHaveBeenCalled();
  });

  it('is immediate after disconnect', async () => {
    const samples = await render([NOTE], 2, (sound) => sound.disconnect());

    expect(peak(samples)).toBe(0);
  });
});
