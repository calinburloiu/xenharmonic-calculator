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

import type { NoteEvent } from './schedule.ts';

/** To be tuned by ear. Times are in seconds. */
const TIMBRE = {
  harmonics: 19,
  /** The amplitude of the 1st harmonic. That of harmonic k is this / k^fade. */
  level: 0.87,
  fade: 1.5,
  attack: 0.01,
  decay: 0.2,
  /** The part of the gain that is left after the decay. */
  sustain: 0.7,
  release: 0.15,
  /** When the sound is stopped early. Without it there is a click. */
  shortRelease: 0.03,
};

/** In radians. Any number of notes that are this far apart are spread evenly. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** The notes of one interval or chord, from the first to the last. */
export class Sound {
  /** All notes go through it, so that they can be stopped together, whatever each one is doing. */
  readonly #output: GainNode;
  readonly #oscillators: readonly OscillatorNode[];

  /** `onEnded` is called when the last note is silent, but not after `stop` or `disconnect`. */
  constructor(context: BaseAudioContext, notes: readonly NoteEvent[], start: number, onEnded: () => void) {
    this.#output = new GainNode(context);
    this.#output.connect(context.destination);
    this.#oscillators = notes.map((note, i) => playNote(context, waveOf(context, i), note, start, this.#output));
    const last = this.#oscillators.at(-1);
    if (last !== undefined) {
      last.onended = onEnded;
    }
  }

  /** Fades out quickly. Returns the time when the sound is silent. */
  stop(at: number): number {
    const silentAt = at + TIMBRE.shortRelease;
    this.#output.gain.setValueAtTime(1, at).linearRampToValueAtTime(0, silentAt);
    for (const oscillator of this.#oscillators) {
      oscillator.onended = null;
      oscillator.stop(silentAt);
    }
    return silentAt;
  }

  /** Ends the sound at once, which can click. For a context that doesn't run, where nothing can fade out. */
  disconnect(): void {
    this.#oscillators.forEach((oscillator) => (oscillator.onended = null));
    this.#output.disconnect();
  }
}

/**
 * The timbre, for the note with this index. Neither its harmonics nor the notes start in phase, or their peaks would
 * add up to a buzz. The browser leaves out harmonics that are too high for it. It must not scale the wave, because its
 * peak depends on the phases, and so would the loudness.
 */
function waveOf(context: BaseAudioContext, noteIndex: number): PeriodicWave {
  const { harmonics, level, fade } = TIMBRE;
  const real = [0];
  const imag = [0];
  for (let k = 1; k <= harmonics; k++) {
    const amplitude = level / k ** fade;
    const phase = (Math.PI * k ** 2) / harmonics + noteIndex * GOLDEN_ANGLE;
    real.push(amplitude * Math.sin(phase));
    imag.push(amplitude * Math.cos(phase));
  }
  return new PeriodicWave(context, { real, imag, disableNormalization: true });
}

function playNote(
  context: BaseAudioContext,
  wave: PeriodicWave,
  { frequency, start, duration, gain }: NoteEvent,
  soundStart: number,
  output: AudioNode,
): OscillatorNode {
  const attackStart = soundStart + start;
  const decayStart = attackStart + TIMBRE.attack;
  const releaseStart = attackStart + duration;
  const end = releaseStart + TIMBRE.release;
  const envelope = new GainNode(context, { gain: 0 });
  envelope.gain
    .setValueAtTime(0, attackStart)
    .linearRampToValueAtTime(gain, decayStart)
    .linearRampToValueAtTime(gain * TIMBRE.sustain, decayStart + TIMBRE.decay)
    .setValueAtTime(gain * TIMBRE.sustain, releaseStart)
    .linearRampToValueAtTime(0, end);
  const oscillator = new OscillatorNode(context, { type: 'custom', periodicWave: wave, frequency });
  oscillator.connect(envelope).connect(output);
  oscillator.start(attackStart);
  oscillator.stop(end);
  return oscillator;
}
