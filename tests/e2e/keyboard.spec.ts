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

import type { Locator, Page } from '@playwright/test';
import { closeKeyboard, expect, openKeyboard, test } from './fixtures.ts';

const unitButton = (page: Page) => page.getByRole('button', { name: /^Interval size unit/ });
const box = (page: Page) => page.getByRole('textbox', { name: 'Another EDO' });
const close = (page: Page) => page.getByRole('button', { name: 'Close' });

/** With ten recent EDOs, which make the sheet as high as it gets. */
async function openSheet(page: Page, press: (locator: Locator) => Promise<void>): Promise<void> {
  await page.addInitScript(() => {
    const settings = { unit: { kind: 'cents' }, recentEdos: [5, 7, 12, 17, 19, 22, 31, 41, 53, 72] };
    localStorage.setItem('xenharmonic-calculator/state', JSON.stringify({ version: 1, settings }));
  });
  await page.goto('./');
  await press(unitButton(page));
  await expect(page.getByRole('dialog')).toBeVisible();
}

async function expectAbove(locator: Locator, height: number): Promise<void> {
  await expect
    .poll(async () => {
      const { y, height: own } = (await locator.boundingBox())!;
      return y >= 0 && y + own <= height;
    })
    .toBe(true);
}

test.describe('the on-screen keyboard (PLT-5)', () => {
  // The heights that were measured on an iPhone: docs/architecture/ui.md
  for (const [where, width, height, reported, hasRoomForError] of [
    ['app', 390, 844, 474, true],
    ['Safari', 390, 699, 395, true],
    ['app, on its side', 844, 390, 151, true],
    ['Safari, on its side', 844, 326, 87, true],
    ['Safari, turned while typing', 844, 326, 41, false],
    ['Safari, on its side, with several tabs', 844, 280, 9, false],
    ['small phone on its side', 568, 320, 120, true],
  ] as const) {
    test(`${where}: the field of the unit sheet, its button and its error stay visible`, async ({ page, press }) => {
      const visible = Math.max(reported, 51); // what can be seen when Safari reports only 9 px
      await page.setViewportSize({ width, height });
      await openSheet(page, press);

      await box(page).focus();
      await openKeyboard(page, reported);

      await expectAbove(box(page), visible);
      await expectAbove(page.getByRole('button', { name: 'Use EDO' }), visible);
      await expectAbove(close(page), visible);

      await box(page).fill('10000');
      await page.keyboard.press('Enter');
      await expect(page.getByRole('alert')).toBeVisible();
      await expectAbove(box(page), visible);
      if (hasRoomForError) {
        await expectAbove(page.getByRole('alert'), visible);
      }

      await box(page).blur(); // as "Done" does, and a tap on the button in Safari
      await closeKeyboard(page);
      await expect(page.getByRole('heading', { name: 'Show interval sizes in' })).toBeInViewport({ ratio: 1 });
      await expect(page.getByText('Another EDO')).toBeInViewport({ ratio: 1 });
      await expect(box(page)).toBeInViewport({ ratio: 1 });
      await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 });
    });
  }

  for (const [where, width, height, reported, hasRoomForRow] of [
    ['app', 390, 844, 474, true],
    ['Safari', 390, 699, 395, true],
    ['app, on its side', 844, 390, 151, true],
    ['Safari, on its side', 844, 326, 87, true],
    ['Safari, turned while typing', 844, 326, 41, false],
    ['small phone on its side', 568, 320, 120, true],
  ] as const) {
    test(`${where}: the field of the search and the first interval stay visible (FROM-4)`, async ({ page, press }) => {
      const visible = Math.max(reported, 51);
      const field = page.getByRole('textbox', { name: 'Name, ratio, number or prime factor' });
      const rows = page.locator('xc-name-search-sheet li button');
      await page.setViewportSize({ width, height });
      await page.goto('./');
      await press(page.getByRole('button', { name: 'Find by name, ratio, number or prime factor' }));
      await openKeyboard(page, reported);

      await field.fill('second');

      await expectAbove(field, visible);
      await expectAbove(close(page), visible);
      if (hasRoomForRow) {
        await expectAbove(rows.first(), visible);
        await expectAbove(page.getByRole('status'), visible);
      }
      await rows.last().scrollIntoViewIfNeeded();
      await expectAbove(field, visible); // only the list scrolls
      if (hasRoomForRow) {
        await expectAbove(rows.last(), visible);
      }

      await closeKeyboard(page);
      await expect(page.getByRole('heading', { name: 'Find an interval' })).toBeInViewport({ ratio: 1 });
      await expect(field).toBeInViewport({ ratio: 1 });
    });
  }

  for (const [query, last] of [
    ['4:5:6', 'status'], // the longest text without a result
    ['8/27', 'row'],
  ] as const) {
    test(`Safari, on its side: what the search says about ${query} stays visible (FROM-4)`, async ({ page, press }) => {
      await page.setViewportSize({ width: 844, height: 326 });
      await page.goto('./');
      await press(page.getByRole('button', { name: 'Find by name, ratio, number or prime factor' }));
      await openKeyboard(page, 87);

      await page.getByRole('textbox', { name: 'Name, ratio, number or prime factor' }).fill(query);

      await expectAbove(page.getByRole('status'), 87);
      if (last === 'row') {
        await expectAbove(page.locator('xc-name-search-sheet li button'), 87);
      }
    });
  }

  // With a hardware keyboard, iOS shows only a low bar at the bottom. It isn't an on-screen keyboard
  for (const [width, height, visible] of [
    [844, 390, 335],
    [568, 320, 265],
    [844, 326, 281],
    [1180, 400, 330],
  ] as const) {
    test(`a low bar over ${width}×${height}: the field stays visible, and the toolbar too`, async ({ page, press }) => {
      await page.setViewportSize({ width, height });
      await openSheet(page, press);
      await box(page).focus();

      await openKeyboard(page, visible);

      await expectAbove(box(page), visible);
      await expect(page.getByRole('main')).toHaveJSProperty('offsetTop', 48);
    });
  }

  test('on its side, the focus returns to the unit button after an EDO is typed, and the bar comes back', async ({
    page,
    press,
  }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await openSheet(page, press);
    await box(page).focus();
    await openKeyboard(page, 155);
    await expect(page.getByRole('main')).toHaveJSProperty('offsetTop', 0); // no bar

    await box(page).fill('53');
    await page.keyboard.press('Enter');

    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(unitButton(page)).toBeFocused();
    await closeKeyboard(page);
    await expect(unitButton(page)).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('main')).toHaveJSProperty('offsetTop', 48);
  });

  test("a low window isn't taken for a keyboard", async ({ page, press }) => {
    await page.setViewportSize({ width: 1280, height: 280 });

    await openSheet(page, press);

    await expect(page.getByRole('main')).toHaveJSProperty('offsetTop', 48);
    await expect(page.getByRole('heading', { name: 'Show interval sizes in' })).toBeInViewport({ ratio: 1 });
  });
});
