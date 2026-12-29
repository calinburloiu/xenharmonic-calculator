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

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures.ts';

/** What `GEN-1` asks for. Without the last one, axe skips the size of touch targets. */
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** The states of the tabs to scan: what is scanned, the hash, and the part of the stored state that brings it about. */
const VIEWS = [
  ['From Ratio', '#/from', { from: { ratio: { numerator: '45', denominator: '32' } } }],
  ['From Ratio, invalid', '#/from', { from: { ratio: { numerator: '45', denominator: '' } } }],
] as const;

for (const [name, hash, state] of VIEWS) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`${name}, ${colorScheme}: axe finds nothing (GEN-1, GEN-2)`, async ({ page }) => {
      await page.addInitScript(
        (json) => {
          localStorage.setItem('xenharmonic-calculator/state', json);
        },
        JSON.stringify({ version: 1, ...state }),
      );
      await page.emulateMedia({ colorScheme });
      await page.goto(`./${hash}`);
      await expect(page.locator('.scroller')).toBeVisible();

      const { violations, passes } = await new AxeBuilder({ page }).withTags(TAGS).analyze();

      expect(violations).toEqual([]);
      expect(passes.map(({ id }) => id)).toEqual(expect.arrayContaining(['color-contrast', 'target-size']));
    });
  }
}
