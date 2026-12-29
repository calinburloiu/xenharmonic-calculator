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

/** In ms, as long as systems usually allow between the two clicks. */
const DOUBLE_CLICK = 500;

/**
 * For a click that puts something else under the pointer: the second click of a double click would press that. Listens to
 * the clicks of whatever is around it, with `capture`.
 */
export class DoubleClickGuard implements EventListenerObject {
  readonly capture = true;
  #place = new DOMRect();
  #startedAt = -Infinity;

  /** From now on, for a short time, clicks in this place of the window are ignored: where the button was when it was pressed. */
  start(place: DOMRect): void {
    this.#place = place;
    this.#startedAt = performance.now();
  }

  handleEvent(event: MouseEvent): void {
    const isByKeyboard = event.detail === 0; // the place then means nothing
    if (isByKeyboard || performance.now() - this.#startedAt >= DOUBLE_CLICK) {
      return;
    }
    const { left, right, top, bottom } = this.#place;
    const { clientX: x, clientY: y } = event;
    if (x >= left && x <= right && y >= top && y <= bottom) {
      event.stopPropagation();
      event.preventDefault(); // otherwise a link still opens, and a radio button is chosen
    }
  }
}
