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

let isKeyLast = false;

window.addEventListener('keydown', () => (isKeyLast = true), { capture: true });
window.addEventListener('pointerdown', () => (isKeyLast = false), { capture: true });

/**
 * Whether the last input was a key, and not a tap or the mouse. For a focus that is moved by code: the engines disagree
 * on when to show it.
 */
export function isKeyboardInUse(): boolean {
  return isKeyLast;
}
