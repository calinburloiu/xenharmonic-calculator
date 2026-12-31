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

import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';

const heading = (page: Page, name: string) => page.getByRole('heading', { name, level: 1 });
const link = (page: Page, name: string) => page.getByRole('link', { name });

async function expectTab(page: Page, name: string, hash: string): Promise<void> {
  await expect(heading(page, name)).toBeAttached();
  await expect(link(page, name)).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('[aria-current]:visible')).toHaveCount(1);
  await expect(page).toHaveURL((url) => url.hash === hash);
}

test('the links open the tabs', async ({ page, press }) => {
  await page.goto('./');
  await expectTab(page, 'From Ratio', '#/from');

  for (const [name, hash] of [
    ['To Ratio', '#/to'],
    ['Operations', '#/operations'],
    ['Chord', '#/chord'],
    ['From Ratio', '#/from'],
  ] as const) {
    await press(link(page, name));

    await expectTab(page, name, hash);
    await expect(heading(page, name)).not.toBeFocused();
  }
});

test('the links work with the keyboard', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'By default, Tab skips links in Safari');
  await page.goto('./');
  await expectTab(page, 'From Ratio', '#/from');

  await link(page, 'From Ratio').focus();
  await page.keyboard.press('Tab');
  await expect(link(page, 'To Ratio')).toBeFocused();
  await page.keyboard.press('Enter');

  await expectTab(page, 'To Ratio', '#/to');
  await expect(link(page, 'To Ratio')).toBeFocused();
});

test('Back and Forward change the tab and focus the heading', async ({ page, press }) => {
  await page.goto('./');
  await press(link(page, 'To Ratio'));
  await press(link(page, 'Chord'));
  await expectTab(page, 'Chord', '#/chord');

  await page.goBack();
  await expectTab(page, 'To Ratio', '#/to');
  await expect(heading(page, 'To Ratio')).toBeFocused();

  await page.goBack();
  await expectTab(page, 'From Ratio', '#/from');
  await expect(heading(page, 'From Ratio')).toBeFocused();

  await page.goForward();
  await expectTab(page, 'To Ratio', '#/to');
  await expect(heading(page, 'To Ratio')).toBeFocused();
});

test('an address opens its tab, and an unknown one the current tab', async ({ page }) => {
  await page.goto('./#/operations');
  await expectTab(page, 'Operations', '#/operations');

  await page.goto('./#/nothing');
  await expectTab(page, 'Operations', '#/operations');
});

test('a reload keeps the tab', async ({ page, press }) => {
  await page.goto('./');
  await press(link(page, 'Operations'));
  await expectTab(page, 'Operations', '#/operations');

  await page.reload();

  await expectTab(page, 'Operations', '#/operations');
});

test('the next launch opens the last tab, also right after the change (SET-1)', async ({ page, press }) => {
  await page.goto('./');
  await press(link(page, 'Chord'));

  await page.goto('./'); // has no hash, so the tab can only come from the storage

  await expectTab(page, 'Chord', '#/chord');
});
