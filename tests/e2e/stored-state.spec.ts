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

import { expect, test } from '@playwright/test';

const KEY = 'xenharmonic-calculator/state';

test.describe('the app starts whatever is stored (SET-1)', () => {
  for (const [name, json] of [
    ['damaged data', '{"version":1,"tab":'],
    ['data of another shape', '{"version":1,"tab":5,"settings":null,"chord":{"ratios":[null]}}'],
  ] as const) {
    test(name, async ({ page }) => {
      await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [KEY, json] as const);
      await page.goto('./');

      await expect(page.getByRole('heading', { name: 'Xenharmonic Calculator' })).toBeVisible();
    });
  }

  test('storage is refused', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          document.documentElement.dataset.storage = 'refused';
          throw new DOMException('Refused', 'SecurityError');
        },
      });
    });
    await page.goto('./');

    await expect(page.getByRole('heading', { name: 'Xenharmonic Calculator' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-storage', 'refused'); // the app did ask for it
  });
});
