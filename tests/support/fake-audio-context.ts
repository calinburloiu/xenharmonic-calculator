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

const SAMPLE_RATE = 44_100;
const SECONDS = 10;

/**
 * An audio context whose state and time the test controls. It is a real `OfflineAudioContext`, so what was scheduled
 * can be rendered.
 */
export class FakeAudioContext extends OfflineAudioContext {
  /**
   * What `resume` does: a phone call can make it fail, or wait for the end of the call, and headphones can make it run
   * only after 1 s.
   */
  whenResumed: 'runs' | 'runsLate' | 'waits' | 'fails' = 'runs';
  #state: AudioContextState = 'suspended';
  #time = 0;
  /** `resume` and `suspend` take effect one after the other, and later than the call. */
  #lastChange = Promise.resolve();

  constructor() {
    super(1, SECONDS * SAMPLE_RATE, SAMPLE_RATE);
  }

  override get state(): AudioContextState {
    return this.#state;
  }

  override get currentTime(): number {
    return this.#time;
  }

  setTime(seconds: number): void {
    this.#time = seconds;
  }

  /** As a phone call does. */
  interrupt(): void {
    this.#changeState('interrupted');
  }

  override resume(): Promise<void> {
    switch (this.whenResumed) {
      case 'runs':
        return this.#changeLater('running');
      case 'runsLate':
        return new Promise((resolve) => setTimeout(resolve, 1000)).then(() => this.#changeLater('running'));
      case 'waits':
        return new Promise(() => {});
      case 'fails':
        return Promise.reject(new DOMException('Interrupted', 'InvalidStateError'));
    }
  }

  override suspend(): Promise<void> {
    return this.#changeLater('suspended');
  }

  close(): Promise<void> {
    return this.#changeLater('closed');
  }

  /** The loudest sample between two times, of all that was scheduled. Ends the sounds, too. Call it once. */
  async render(): Promise<(from: number, to: number) => number> {
    const samples = (await this.startRendering()).getChannelData(0);
    return (from, to) =>
      samples
        .subarray(from * SAMPLE_RATE, to * SAMPLE_RATE)
        .reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);
  }

  #changeLater(state: AudioContextState): Promise<void> {
    this.#lastChange = this.#lastChange.then(() => this.#changeState(state));
    return this.#lastChange;
  }

  #changeState(state: AudioContextState): void {
    if (state !== this.#state) {
      this.#state = state;
      this.dispatchEvent(new Event('statechange'));
    }
  }
}
