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

import type { PlayerPort, PlayRequest } from './ports.ts';
import { schedule } from './schedule.ts';
import { Sound } from './sound.ts';

/** In milliseconds. After an interruption, some contexts never run again. */
const RESUME_TIMEOUT = 500;
/** In milliseconds. For a new context: replacing it wouldn't help, and headphones can take a while. */
const START_TIMEOUT = 3000;
/** In milliseconds. A context that runs keeps the music of other apps paused. */
const SUSPEND_DELAY = 1000;
/** In seconds. The audio is calculated a little ahead: a change for right now could come late, and click. */
const LOOKAHEAD = 0.02;

/** What was asked for last. It has no sound until the context runs. */
interface Playing {
  readonly owner: object;
  sound?: Sound;
}

/** Plays with the Web Audio API. */
export class WebAudioPlayer implements PlayerPort {
  readonly #createContext: () => AudioContext;
  #context: AudioContext | undefined;
  /** Whether the context has started. Until then it gets more time. */
  #hasRun = false;
  #playing: Playing | undefined;
  /** When the last sound that was stopped has faded out, in the time of the context. */
  #silentAt = 0;
  #suspendTimer: ReturnType<typeof setTimeout> | undefined;
  readonly #listeners = new Set<() => void>();

  constructor(createContext: () => AudioContext = () => new AudioContext()) {
    this.#createContext = createContext;
  }

  get current(): object | undefined {
    return this.#playing?.owner;
  }

  play(owner: object, request: PlayRequest): void {
    const previous = this.current;
    clearTimeout(this.#suspendTimer);
    this.#fadeOut();
    this.#playing = { owner };
    void this.#start(this.#playing, request);
    if (owner !== previous) {
      this.#notify();
    }
  }

  stop(owner: object): void {
    if (owner === this.current) {
      this.#fadeOut();
      this.#end();
    }
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  /** Until the first `await` it runs inside the tap, where browsers allow a context to start. */
  async #start(playing: Playing, request: PlayRequest): Promise<void> {
    if (this.#context !== undefined && this.#hasRun && !(await runs(this.#context, RESUME_TIMEOUT))) {
      if (playing !== this.#playing) {
        return;
      }
      this.#closeContext();
    }
    // For a context that was just resumed, this only confirms that it runs
    const context = this.#context ?? this.#openContext();
    const isRunning = context !== undefined && (await runs(context, START_TIMEOUT));
    if (playing !== this.#playing) {
      return; // stopped, or another one was started
    }
    if (!isRunning) {
      this.#closeContext();
      this.#end();
      return;
    }
    const start = Math.max(context.currentTime + LOOKAHEAD, this.#silentAt);
    playing.sound = new Sound(context, schedule(request), start, () => this.#end());
  }

  /** Returns nothing if the browser can't create a context. */
  #openContext(): AudioContext | undefined {
    if (navigator.audioSession !== undefined) {
      navigator.audioSession.type = 'playback'; // or the mute switch of an iPhone silences the app
    }
    try {
      const context = this.#createContext();
      context.addEventListener('statechange', () => {
        if (context === this.#context) {
          this.#onStateChange(context.state);
        }
      });
      this.#context = context;
      return context;
    } catch {
      return undefined;
    }
  }

  /** The next sound gets a new one. */
  #closeContext(): void {
    this.#context?.close().catch(ignore);
    this.#context = undefined;
    this.#hasRun = false;
    this.#silentAt = 0;
  }

  #onStateChange(state: AudioContextState): void {
    if (state === 'running') {
      this.#hasRun = true;
    } else {
      this.#onInterrupted();
    }
  }

  /** For example by a phone call. Otherwise the rest of the sound would come after it. */
  #onInterrupted(): void {
    if (this.#playing?.sound !== undefined) {
      this.#playing.sound.disconnect();
      this.#end();
    }
  }

  #fadeOut(): void {
    const sound = this.#playing?.sound;
    if (sound !== undefined && this.#context !== undefined) {
      this.#silentAt = sound.stop(this.#context.currentTime + LOOKAHEAD);
    }
  }

  #end(): void {
    this.#playing = undefined;
    this.#suspendTimer = setTimeout(() => void this.#context?.suspend().catch(ignore), SUSPEND_DELAY);
    this.#notify();
  }

  #notify(): void {
    this.#listeners.forEach((listener) => listener());
  }
}

/**
 * Whether the context runs, at the latest after the timeout. It is resumed even if it runs: it may be about to be
 * suspended.
 */
async function runs(context: AudioContext, timeout: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<void>((resolve) => (timer = setTimeout(resolve, timeout)));
  await Promise.race([context.resume().catch(ignore), timedOut]);
  clearTimeout(timer);
  return context.state === 'running';
}

/** The state of the context tells whether it worked. */
function ignore(): void {}
