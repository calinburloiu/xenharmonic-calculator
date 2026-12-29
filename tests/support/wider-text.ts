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
 * How much wider each character is made, in px. Chromium on Linux, in CI, draws text a little wider than on a Mac: a
 * layout with too little room to spare then fails only there. In 5bd5579, 0.2 px was the least that found on a Mac what
 * had failed in CI, and 0.3 px also found what passes there.
 */
const WIDER = 0.2;

const isLinux = navigator.userAgent.includes('Linux');

/**
 * The problems that `measure` finds with the text in `root` as it is, and those with wider characters. Nested shadow
 * roots inherit them, but what has a `letter-spacing` of its own, as number boxes do, doesn't: pass that element as
 * `root`. On Linux the text is wide enough as it is.
 */
export function alsoWithWiderText(root: HTMLElement, measure: () => readonly string[]): string[] {
  const problems = [...measure()];
  if (!isLinux) {
    const own = parseFloat(getComputedStyle(root).letterSpacing) || 0; // it can be `normal`
    root.style.letterSpacing = `${own + WIDER}px`;
    problems.push(...measure().map((problem) => `with wider text: ${problem}`));
    root.style.letterSpacing = '';
  }
  return problems;
}
