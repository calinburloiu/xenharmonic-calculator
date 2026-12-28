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
import { expect, test } from './fixtures.ts';

const unitButton = (page: Page, unit: string) =>
  page.getByRole('button', { name: `Interval size unit: ${unit}`, exact: true });
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Show interval sizes in' });
const heading = (page: Page, name: string) => page.getByRole('heading', { name, level: 1 });

/**
 * Closes the sheet, and waits until its history entry is left. That comes a moment later, and a reload or Back that is
 * faster than any user would get in its way.
 */
async function closeWith(page: Page, close: () => Promise<unknown>): Promise<void> {
  const html = page.locator('html');
  await html.evaluate((element) => {
    delete element.dataset.history;
    window.addEventListener('popstate', () => (element.dataset.history = 'moved'), { once: true });
  });
  await close();
  await expect(sheet(page)).toBeHidden();
  await expect(html).toHaveAttribute('data-history', 'moved');
}

interface Context {
  readonly page: Page;
  readonly press: (locator: Locator) => Promise<void>;
  readonly hasTouch: boolean;
}

test.describe('the unit sheet closes and the focus returns to its button (GEN-1)', () => {
  for (const [way, close] of [
    ['Back', ({ page }) => page.goBack()],
    ['Escape', ({ page }) => page.keyboard.press('Escape')],
    ['Close', ({ page, press }) => press(page.getByRole('button', { name: 'Close' }))],
    ['a tap outside', ({ page, hasTouch }) => (hasTouch ? page.touchscreen.tap(20, 20) : page.mouse.click(20, 20))],
  ] as [string, (context: Context) => Promise<unknown>][]) {
    test(way, async ({ page, press, hasTouch }) => {
      await page.goto('./');
      await press(page.getByRole('link', { name: 'Chord' }));
      await press(unitButton(page, 'Cents'));
      await expect(sheet(page)).toBeVisible();
      await expect(page.getByRole('button', { name: 'Close' })).toBeFocused();

      await closeWith(page, () => close({ page, press, hasTouch: hasTouch ?? false }));

      await expect(unitButton(page, 'Cents')).toBeFocused();
      await expect(heading(page, 'Chord')).toBeAttached();

      await page.goBack(); // no entry of the sheet is left
      await expect(heading(page, 'From Ratio')).toBeAttached();
    });
  }
});

test('Back closes the sheet each time it is opened', async ({ page, press }) => {
  await page.goto('./');
  for (let round = 0; round < 2; round++) {
    await press(unitButton(page, 'Cents'));
    await expect(sheet(page)).toBeVisible();
    await closeWith(page, () => page.goBack());
  }
  await expect(heading(page, 'From Ratio')).toBeAttached();
});

test('the focus shows when the keyboard is used, and not after a tap', async ({ page, press }) => {
  const close = page.getByRole('button', { name: 'Close' });
  const isRingShown = (locator: Locator) => locator.evaluate((element) => element.matches(':focus-visible'));
  await page.goto('./');

  for (const leave of [() => press(close), () => page.goBack(), () => press(close)]) {
    await press(unitButton(page, 'Cents'));
    await expect(close).toBeFocused();
    expect(await isRingShown(close)).toBe(false);
    await closeWith(page, leave);
    await expect(unitButton(page, 'Cents')).toBeFocused();
    expect(await isRingShown(unitButton(page, 'Cents'))).toBe(false);
  }

  await page.keyboard.press('Enter');
  await expect(close).toBeFocused();
  expect(await isRingShown(close)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(unitButton(page, 'Cents')).toBeFocused();
  expect(await isRingShown(unitButton(page, 'Cents'))).toBe(true);
});

test('after a reload the sheet stays closed', async ({ page, press }) => {
  await page.goto('./');
  await press(unitButton(page, 'Cents'));
  await expect(sheet(page)).toBeVisible();

  await page.reload();

  await expect(unitButton(page, 'Cents')).toBeVisible();
  await expect(sheet(page)).toBeHidden();
});

test('every unit can be reached and chosen with the keyboard (UNIT-1, GEN-1)', async ({ page, browserName }) => {
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'; // by default, Tab skips buttons in Safari
  await page.goto('./');
  await unitButton(page, 'Cents').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Close' })).toBeFocused();

  for (const name of [/^Cents/, /^12-EDO/, /^31-EDO/, /^72-EDO/]) {
    await page.keyboard.press(tab);
    await expect(page.getByRole('button', { name })).toBeFocused();
  }
  await page.keyboard.press(tab);
  await expect(page.getByRole('textbox', { name: 'Another EDO' })).toBeFocused();
  await page.keyboard.press(tab);
  await expect(page.getByRole('button', { name: 'Use EDO' })).toBeFocused();
  await expect(sheet(page)).toBeVisible();

  await page.keyboard.press(`Shift+${tab}`);
  await page.keyboard.type('53');
  await closeWith(page, () => page.keyboard.press('Enter'));
  await expect(unitButton(page, '53-EDO')).toBeFocused();

  for (const [key, name, unit] of [
    ['Enter', /^12-EDO/, '12-EDO'],
    ['Space', /^Cents/, 'Cents'],
  ] as const) {
    await page.keyboard.press('Enter');
    await expect(sheet(page)).toBeVisible();
    await page.getByRole('button', { name }).focus();
    await closeWith(page, () => page.keyboard.press(key));
    await expect(unitButton(page, unit)).toBeFocused();
  }
});

test('a sixth EDO replaces the least recently used one, also after a reload (UNIT-3, SET-1)', async ({
  page,
  press,
}) => {
  await page.goto('./');
  let unit = 'Cents';
  // 12, 31 and 72 are there at first, from the most recent one to the least
  for (const edo of [19, 72, 53, 22]) {
    await press(unitButton(page, unit));
    await page.getByRole('textbox', { name: 'Another EDO' }).fill(`${edo}`);
    unit = `${edo}-EDO`;
    await closeWith(page, () => press(page.getByRole('button', { name: `Use ${unit}` })));
  }

  await page.reload();
  await press(unitButton(page, '22-EDO'));

  await expect(page.getByRole('list', { name: 'Unit' }).getByRole('button')).toHaveText([
    /^\s*Cents/,
    /^\s*12-EDO/,
    /^\s*19-EDO/,
    /^\s*22-EDO/,
    /^\s*53-EDO/,
    /^\s*72-EDO/,
  ]);
  await expect(page.getByRole('button', { pressed: true })).toHaveText(/^\s*22-EDO/);
});

for (const [width, height] of [
  [320, 640],
  [844, 390],
  [568, 320],
  [1280, 800],
] as const) {
  test(`${width}×${height}, large text: the sheet fits and scrolls to its end (PLT-5)`, async ({ page, press }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => {
      const settings = { unit: { kind: 'edo', edo: 9999 }, recentEdos: [9999, 8888, 7777, 6666, 5555] };
      localStorage.setItem('xenharmonic-calculator/state', JSON.stringify({ version: 1, settings }));
    });
    await page.goto('./#/operations'); // the longest name beside the button
    await page.addStyleTag({ content: 'html { font-size: 200% }' });
    const overflowOf = (locator: Locator) => locator.evaluate((element) => element.scrollWidth - element.clientWidth);
    if (width < 640) {
      expect(await overflowOf(heading(page, 'Operations'))).toBeLessThanOrEqual(0); // hidden where the app is wide
    }
    await expect(unitButton(page, '9999-EDO')).toBeInViewport({ ratio: 1 });

    await press(unitButton(page, '9999-EDO'));

    await expect(page.getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 });
    const use = page.getByRole('button', { name: 'Use EDO' });
    await use.scrollIntoViewIfNeeded();
    await expect(use).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 });
    expect(await overflowOf(page.locator('xc-sheet .content'))).toBeLessThanOrEqual(0);
  });
}
