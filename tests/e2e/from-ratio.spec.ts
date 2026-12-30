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

import type { Page } from '@playwright/test';
import { closeKeyboard, expect, fontsLoaded, isVisibleAbove, openKeyboard, test } from './fixtures.ts';

const numerator = (page: Page) => page.getByRole('textbox', { name: 'Numerator' });
const denominator = (page: Page) => page.getByRole('textbox', { name: 'Denominator' });
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const size = (page: Page) => button(page, /^Play/);

test('a ratio typed in one go shows its size, plays, and is there after a reload (FROM-1, RAT-9, SET-1)', async ({
  page,
  press,
}) => {
  await page.goto('./');
  await expect(button(page, 'Play 3/2, 702.0 cents')).toHaveText('702.0¢');

  await press(numerator(page));
  await page.keyboard.type('5/4');
  await expect(button(page, 'Play 5/4, 386.3 cents')).toHaveText('386.3¢');

  await press(size(page));
  await expect(size(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(denominator(page)).toBeFocused(); // or the on-screen keyboard closes

  await press(button(page, 'Increase numerator'));
  await expect(button(page, 'Play 6/4, 702.0 cents')).toHaveAttribute('aria-pressed', 'false');
  await expect(denominator(page)).toBeFocused();

  await page.reload();
  await expect(numerator(page)).toHaveValue('6');
  await expect(denominator(page)).toHaveValue('4');
});

test('a number that is wrong is there after a reload, and says why (RAT-4)', async ({ page }) => {
  await page.goto('./');
  await numerator(page).fill('');
  await expect(page.getByRole('alert')).toHaveText('Enter a number.');

  await page.reload();

  await expect(page.getByRole('alert')).toHaveText('Enter a number.');
  await expect(numerator(page)).toHaveAttribute('aria-invalid', 'true');
});

test('the prime factors follow what is typed, also where a number is too hard to factor (FROM-2)', async ({ page }) => {
  const line = (text: string) => page.getByText(text, { exact: true });
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Prime factors' })).toBeVisible();

  await numerator(page).fill('45');
  await denominator(page).fill('32');
  await expect(line('45 = 3 to the power of 2 · 5')).toBeAttached();
  await expect(line('32 = 2 to the power of 5')).toBeAttached();

  // A product with two large primes
  await numerator(page).fill((56n * (10n ** 18n + 3n) * (10n ** 40n + 121n)).toString());
  await expect(line('60-digit number = 2 to the power of 3 · 7 · 59-digit number (not factored)')).toBeAttached();

  await numerator(page).fill('');
  await expect(line('Prime factors and names appear when the ratio is valid.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Prime factors' })).toBeHidden();
});

test.describe('the on-screen keyboard (PLT-5)', () => {
  // The heights that were measured on an iPhone: docs/architecture/ui.md
  for (const [where, width, height, reported, hasRoomForSize] of [
    ['app', 390, 844, 474, true],
    ['Safari', 390, 699, 395, true],
    ['app, on its side', 844, 390, 151, true],
    ['Safari, on its side', 844, 326, 88, true],
    ['Safari, on its side, lower', 844, 326, 87, false],
    ['Safari, on its side, with several tabs', 844, 280, 9, false],
    ['small phone on its side', 568, 320, 120, false],
  ] as const) {
    test(`${where}: the box in use stays visible${hasRoomForSize ? ', and the size' : ''}`, async ({ page }) => {
      const visible = Math.max(reported, 56);
      await page.setViewportSize({ width, height });
      await page.goto('./');
      await numerator(page).focus();
      await openKeyboard(page, reported);

      for (const box of [numerator(page), denominator(page), numerator(page)]) {
        await box.focus();
        await expect.poll(() => isVisibleAbove(box, visible)).toBe(true);
        await expect.poll(() => isVisibleAbove(size(page), visible)).toBe(hasRoomForSize);
      }

      await numerator(page).fill('0');
      await expect.poll(() => isVisibleAbove(numerator(page), visible)).toBe(true);
      await expect.poll(() => isVisibleAbove(page.getByRole('alert'), visible)).toBe(hasRoomForSize);
    });
  }
});

test('the keyboard is open on a phone on its side: the results scroll by themselves (PLT-5)', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 326 });
  await page.goto('./');
  await numerator(page).fill('9'.repeat(60));
  await denominator(page).fill('8'.repeat(60));
  await openKeyboard(page, 91);
  const link = page.getByRole('link', { name: /on the Xenharmonic Wiki$/ }); // is the last of them
  const isAtEnd = () => link.evaluate((link) => link.getBoundingClientRect().bottom <= 91 + 1);
  await expect.poll(() => isVisibleAbove(denominator(page), 91)).toBe(true);
  expect(await isAtEnd()).toBe(false);

  await page.locator('.results').evaluate((results) => (results.scrollTop = results.scrollHeight));

  expect(await isAtEnd()).toBe(true);
  expect(await isVisibleAbove(denominator(page), 91)).toBe(true);
  expect(await isVisibleAbove(size(page), 91)).toBe(true);
});

test('on its side, the focus returns to the search bar, which has no room while the keyboard is open (FROM-4)', async ({
  page,
  press,
}) => {
  const button = page.getByRole('button', { name: 'Find by name, ratio, number or prime factor' });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('./');
  await press(button);
  await openKeyboard(page, 155);
  await press(page.getByRole('button', { name: 'Close' }));

  await expect(button).toBeFocused();
  expect((await button.boundingBox())!.height).toBeLessThanOrEqual(1);

  await closeKeyboard(page);
  await expect(button).toBeInViewport({ ratio: 1 });
});

test.describe('the search bar (FROM-4)', () => {
  const bar = (page: Page) => page.getByRole('button', { name: 'Find by name, ratio, number or prime factor' });
  const boxOf = async (page: Page, part: 'bar' | 'ratio' | 'results') => {
    const locator = { bar: bar(page), ratio: page.locator('xc-ratio'), results: page.locator('.results') }[part];
    return (await locator.boundingBox())!;
  };

  for (const [width, height, keyboard, place] of [
    [390, 844, undefined, 'above the ratio'],
    [390, 844, 474, 'above the ratio'],
    [390, 699, 395, 'above the ratio'], // Safari: it stays while the user types
    [1280, 800, undefined, 'above the ratio'],
    [844, 390, undefined, 'above the results'],
    [844, 280, undefined, 'above the results'], // Safari, with several tabs
    [568, 320, undefined, 'below the ratio'],
  ] as const) {
    const state = keyboard === undefined ? '' : `, ${keyboard} above the keyboard`;
    test(`${width}×${height}${state}: is ${place}, and the size is visible`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('./');
      await expect(bar(page)).toBeVisible();
      if (keyboard !== undefined) {
        await numerator(page).focus();
        await openKeyboard(page, keyboard);
        await expect.poll(async () => (await page.getByRole('main').boundingBox())!.height).toBeLessThan(keyboard);
      }
      const [own, ratio, results] = [
        await boxOf(page, 'bar'),
        await boxOf(page, 'ratio'),
        await boxOf(page, 'results'),
      ];

      const bottom = own.y + own.height;
      if (place === 'above the ratio') {
        expect(own.x).toBe(ratio.x);
        expect(ratio.y - bottom).toBeCloseTo(16, 0);
      } else if (place === 'above the results') {
        expect(own.y).toBeCloseTo(ratio.y, 0);
        expect(own.x).toBe(results.x);
        expect(results.y - bottom).toBeCloseTo(16, 0);
      } else {
        expect(own.y - ratio.y - ratio.height).toBeCloseTo(16, 0);
        expect(results.y).toBeGreaterThan(bottom);
      }
      expect(await isVisibleAbove(size(page), keyboard ?? height)).toBe(true);
    });
  }

  test('has room around its text where it wraps (GEN-1)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('./');
    await page.addStyleTag({ content: 'html { font-size: 135% }' });
    await fontsLoaded(page);

    const { height, text } = await bar(page).evaluate((button) => {
      const range = document.createRange();
      range.selectNodeContents(button);
      const rects = [...range.getClientRects()];
      const [top, bottom] = [Math.min(...rects.map((r) => r.top)), Math.max(...rects.map((r) => r.bottom))];
      return { height: button.getBoundingClientRect().height, text: bottom - top };
    });

    expect(height).toBeGreaterThan(44);
    expect(height - text).toBeGreaterThanOrEqual(16);
  });
});

for (const [width, height, column] of [
  [320, 640, 288],
  [390, 844, 358],
  [844, 390, 321],
  [1280, 800, 420],
] as const) {
  test(`${width}×${height}: the ratio has its column, and nothing is wider than the window`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('./');

    const { width: own } = (await page.getByRole('group', { name: 'Ratio' }).boundingBox())!;

    expect(Math.abs(own - column)).toBeLessThan(3);
    const scroller = page.locator('.scroller');
    await fontsLoaded(page);
    expect(await scroller.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
  });
}
