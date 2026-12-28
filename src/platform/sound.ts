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
  partials: 24,
  /** The amplitudes are 1/k. Above this partial they fade faster, which keeps high notes soft. */
  lastStrongPartial: 8,
  attack: 0.01,
  decay: 0.2,
  /** The part of the gain that is left after the decay. */
  sustain: 0.7,
  release: 0.15,
  /** When the sound is stopped early. Without it there is a click. */
  shortRelease: 0.03,
};

/** The notes of one interval or chord, from the first to the last. */
export class Sound {
  /** All notes go through it, so that they can be stopped together, whatever each one is doing. */
  readonly #output: GainNode;
  readonly #oscillators: readonly OscillatorNode[];

  /** `onEnded` is called when the last note is silent, but not after `stop` or `disconnect`. */
  constructor(context: BaseAudioContext, notes: readonly NoteEvent[], start: number, onEnded: () => void) {
    this.#output = new GainNode(context);
    this.#output.connect(context.destination);
    const wave = waveOf(context);
    this.#oscillators = notes.map((note) => playNote(context, wave, note, start, this.#output));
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

/** Its peak is 1: the browser scales the amplitudes. It also leaves out partials that are too high for it. */
function waveOf(context: BaseAudioContext): PeriodicWave {
  const amplitudes = Array.from({ length: TIMBRE.partials + 1 }, (_, partial) =>
    partial === 0 ? 0 : Math.min(1, TIMBRE.lastStrongPartial / partial) / partial,
  );
  return new PeriodicWave(context, { imag: amplitudes });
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
