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

type Place = readonly [x: number, y: number];

/** A finger on the screen, for tests in the browser. It has no `pointercancel` of its own: the browser doesn't see it. */
export class Finger {
  readonly #target: Element;
  readonly #init: PointerEventInit;
  #place: Place;

  /** Comes down on the target, by default on its middle. */
  constructor(target: Element, init: PointerEventInit & { readonly at?: Place } = {}) {
    const { x, y, width, height } = target.getBoundingClientRect();
    this.#target = target;
    this.#place = init.at ?? [x + width / 2, y + height / 2];
    this.#init = { pointerId: 2, isPrimary: true, pointerType: 'touch', ...init };
    this.fire('pointerdown');
  }

  /** By so many px from where it is. */
  move(x: number, y = 0): this {
    this.#place = [this.#place[0] + x, this.#place[1] + y];
    return this.fire('pointermove');
  }

  lift(): this {
    return this.fire('pointerup');
  }

  fire(type: string): this {
    const [clientX, clientY] = this.#place;
    const at = { bubbles: true, composed: true, cancelable: true, button: type === 'pointermove' ? -1 : 0 };
    this.#target.dispatchEvent(new PointerEvent(type, { ...at, clientX, clientY, ...this.#init }));
    return this;
  }
}
