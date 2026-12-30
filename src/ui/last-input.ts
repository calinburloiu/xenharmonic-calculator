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

/** In ms. What a press causes in the system may be reported just before the press itself. */
const PRESS_DELAY = 100;
/**
 * In ms. A second tap may follow as long as systems usually allow for a double click. That is also enough for a browser
 * that waits for a double tap: it sends the click up to 350 ms after the finger is lifted.
 */
const NEXT_TAP_DELAY = 500;

/** The click is for a tap whose end iOS doesn't report, see `lost-touch.ts`. */
const RELEASES = ['pointerup', 'pointercancel', 'click'];

let isKeyLast = false;
let isPressed = false;
let releasedAt = -Infinity;

window.addEventListener(
  'keydown',
  () => {
    isKeyLast = true;
    isPressed = false; // the system may have taken over the press without reporting its end
  },
  { capture: true },
);
window.addEventListener(
  'pointerdown',
  () => {
    isKeyLast = false;
    isPressed = true;
  },
  { capture: true },
);
for (const type of RELEASES) {
  window.addEventListener(
    type,
    () => {
      if (isPressed || type !== 'click') {
        isPressed = false;
        releasedAt = performance.now();
      }
    },
    { capture: true },
  );
}

/**
 * Whether the last input was a key, and not a tap or the mouse. For a focus that is moved by code: the engines disagree
 * on when to show it.
 */
export function isKeyboardInUse(): boolean {
  return isKeyLast;
}

/**
 * Waits until no finger or mouse button is down, and for the click and the second tap that may follow. For something that
 * moves the page while the user may be tapping: otherwise they land on what is under the finger by then.
 */
export async function pressEnd(): Promise<void> {
  await delay(PRESS_DELAY);
  while (isPressed || untilNextTap() > 0) {
    await (isPressed ? nextRelease() : delay(untilNextTap()));
  }
}

function untilNextTap(): number {
  return releasedAt + NEXT_TAP_DELAY - performance.now();
}

function nextRelease(): Promise<void> {
  return new Promise((resolve) => {
    for (const type of [...RELEASES, 'keydown']) {
      window.addEventListener(type, () => resolve(), { capture: true, once: true });
    }
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
