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

import type { ReactiveController, ReactiveControllerHost } from 'lit';

/** In ms. While a stepper is held, a screen reader would otherwise read every value. */
const SPEAK_DELAY = 500;

/** A text for a polite live region: it follows some time after the last change, and is empty at the start. */
export class SpokenText implements ReactiveController {
  readonly #host: ReactiveControllerHost;
  #current = '';
  #latest: string | undefined;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(host: ReactiveControllerHost) {
    this.#host = host;
    host.addController(this);
  }

  /** What the live region has. */
  get current(): string {
    return this.#current;
  }

  /** Call it on every update. The first text isn't said. */
  follow(text: string): void {
    const isFirst = this.#latest === undefined;
    if (text === this.#latest) {
      return;
    }
    this.#latest = text;
    if (!isFirst) {
      clearTimeout(this.#timer);
      this.#timer = setTimeout(() => {
        this.#current = text;
        this.#host.requestUpdate();
      }, SPEAK_DELAY);
    }
  }

  /** Instead of `follow`, for a text that isn't said. Neither is one that still waits, and the live region gets empty. */
  skip(text: string): void {
    clearTimeout(this.#timer);
    this.#latest = text;
    this.#current = '';
  }

  hostDisconnected(): void {
    clearTimeout(this.#timer);
  }
}
