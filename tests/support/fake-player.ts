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

import type { PlayerPort, PlayRequest } from '../../src/platform/ports.ts';

/** Plays nothing, but tells what it was asked for. A sound goes on until it is stopped, or `finish` is called. */
export class FakePlayer implements PlayerPort {
  readonly requests: PlayRequest[] = [];
  #current: object | undefined;
  readonly #listeners = new Set<() => void>();

  get current(): object | undefined {
    return this.#current;
  }

  play(owner: object, request: PlayRequest): void {
    this.requests.push(request);
    this.#setCurrent(owner);
  }

  stop(owner: object): void {
    if (owner === this.#current) {
      this.#setCurrent(undefined);
    }
  }

  /** What happens at the end of the sound. */
  finish(): void {
    this.#setCurrent(undefined);
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  #setCurrent(owner: object | undefined): void {
    this.#current = owner;
    this.#listeners.forEach((listener) => listener());
  }
}
