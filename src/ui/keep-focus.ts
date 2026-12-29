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

/**
 * For the `mousedown` of radio buttons: a box that is in use keeps the focus. Otherwise the on-screen keyboard would
 * close, and the app would scroll to the box, away from what is tapped. From one option to the other, the focus goes
 * along: otherwise its ring would stay at the one not chosen.
 */
export function keepFocusInBox(event: Event): void {
  if (!(event.currentTarget as Element).matches(':focus-within')) {
    event.preventDefault();
  }
}
