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

/**
 * Replaces the accidentals in the options of a select by a dash, which is as wide as `♯` and `♭` are on Linux: 1 em. Our
 * font has neither, so they come from a font of the system, and on a Mac that one is only half as wide. It uses nothing
 * from outside, so that Playwright can run it in the page.
 */
export function widenAccidentals(element: Element): void {
  for (const option of (element as HTMLSelectElement).options) {
    for (const node of option.childNodes) {
      if (node instanceof Text) {
        node.data = node.data.replace(/[♯♭]/, '—');
      }
    }
  }
}
