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

import type { Locator, Page } from '@playwright/test';
import { closeKeyboard, expect, fontsLoaded, isVisibleAbove, openKeyboard, storeState, test } from './fixtures.ts';

const group = (page: Page, name: string) => page.getByRole('group', { name, exact: true });
const box = (page: Page, operand: string, name: string) => group(page, operand).getByRole('textbox', { name });
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true });
const operation = (page: Page, name: RegExp) => page.getByRole('radio', { name });
const swapButton = (page: Page) => button(page, 'Swap the ratios');
/** Not in the locator of the group: it is in a slot. The menus, which are closed, have an item of the same name. */
const normalizeButton = (page: Page) => button(page, 'Normalize');
const result = (page: Page) => group(page, 'Result');
const menuButton = (locator: Locator) => locator.getByRole('button', { name: 'Ratio menu' });
const heading = (page: Page, name: string) => page.getByRole('heading', { name, level: 1 });

async function openWith(page: Page, operations: object, hash = '#/operations'): Promise<void> {
  await storeState(page, { operations });
  await page.goto(`./${hash}`);
}

/** As the above, but keeps what the app saves. */
async function openOnce(page: Page, operations: object): Promise<void> {
  await page.goto('./');
  await page.evaluate(
    (json) => localStorage.setItem('xenharmonic-calculator/state', json),
    JSON.stringify({ operations }),
  );
  await page.goto('about:blank');
  await page.goto('./#/operations');
}

test('two ratios are divided, a power is taken, and all is there after a reload (OPS-1, OPS-2, OPS-3, SET-1)', async ({
  page,
  press,
}) => {
  await page.goto('./#/operations');
  await expect(button(page, 'Play 15/8, 1088.3 cents')).toHaveText('1088.3¢');

  await press(box(page, 'First ratio', 'Numerator'));
  await page.keyboard.type('7/4');
  await press(box(page, 'Second ratio', 'Numerator'));
  await page.keyboard.type('16/15');
  await press(operation(page, /^Divide/));
  await expect(button(page, 'Play 105/64, 857.1 cents')).toBeVisible();

  await press(operation(page, /^Power/));
  await press(page.getByRole('textbox', { name: 'Exponent' }));
  await page.keyboard.type('3');
  await press(button(page, 'Change sign'));
  await expect(button(page, 'Play 64/343, −2906.5 cents')).toBeVisible();

  await page.waitForTimeout(400); // until it is saved
  await page.reload();
  await expect(button(page, 'Play 64/343, −2906.5 cents')).toBeVisible();
  await press(operation(page, /^Divide/));
  await expect(button(page, 'Play 105/64, 857.1 cents')).toBeVisible();
});

test('the operation is chosen with the arrow keys (GEN-1)', async ({ page }) => {
  await page.goto('./#/operations');
  await operation(page, /^Multiply/).focus();

  await page.keyboard.press('ArrowDown');

  await expect(operation(page, /^Divide/)).toBeFocused();
  await expect(operation(page, /^Divide/)).toBeChecked();
  await expect(button(page, 'Play 6/5, 315.6 cents')).toBeVisible();
});

test('in a low window, the arrow keys show the whole operation with its focus ring (GEN-1)', async ({
  page,
  browserName,
}) => {
  await page.setViewportSize({ width: 390, height: 220 });
  await page.goto('./#/operations');
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'; // by default, Tab skips buttons in Safari
  await expect(async () => {
    await page.keyboard.press(tab);
    await expect(operation(page, /^Multiply/)).toBeFocused({ timeout: 100 });
  }).toPass();

  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');

  const power = operation(page, /^Power/);
  await expect(power).toBeFocused();
  await expect(power).toHaveCSS('outline-style', 'solid');
  await expect.poll(() => isVisibleAbove(power, 220)).toBe(true);
});

test('the ratios are swapped while one is typed, and are there after a reload (OPS-4, SET-1)', async ({
  page,
  press,
}) => {
  await page.goto('./#/operations');
  await press(operation(page, /^Divide/));
  await press(box(page, 'Second ratio', 'Numerator'));
  await page.keyboard.type('7/4');
  const denominator = box(page, 'Second ratio', 'Denominator');
  await expect(button(page, 'Play 6/7, −266.9 cents')).toBeVisible();

  await press(swapButton(page));

  await expect(button(page, 'Play 7/6, 266.9 cents')).toBeVisible();
  await expect(denominator).toBeFocused(); // so the on-screen keyboard stays open
  await expect(denominator).toHaveValue('2');

  await page.waitForTimeout(400); // until it is saved
  await page.reload();
  await expect(button(page, 'Play 7/6, 266.9 cents')).toBeVisible();
  await expect(box(page, 'First ratio', 'Numerator')).toHaveValue('7');
});

for (const [width, height] of [
  [320, 640],
  [390, 844],
  [844, 390],
  [1280, 800],
] as const) {
  test(`${width}×${height}: the swap button is level with the sizes, and takes no room from anything (OPS-4)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('./#/operations');
    await page.addStyleTag({ content: 'html { font-size: 135% }' });
    await expect(swapButton(page)).toBeVisible();
    await fontsLoaded(page);

    const swap = (await swapButton(page).boundingBox())!;
    const menu = (await menuButton(group(page, 'First ratio')).boundingBox())!;
    const second = (await group(page, 'Second ratio').boundingBox())!;
    expect(swap).toMatchObject({ width: 48, height: 44, y: menu.y });
    expect(swap.x - menu.x - menu.width).toBeCloseTo(6);
    expect(second.x - swap.x - swap.width).toBeCloseTo(6);

    const top = async (text: string) => (await page.getByText(text).first().boundingBox())!.y; // the line under the operands
    const before = await top('Multiplying adds the intervals.');
    await operation(page, /^Power/).evaluate((radio: HTMLElement) => radio.click());
    await expect(swapButton(page)).toBeHidden();
    expect(await top('A power repeats the interval, downward if negative.')).toBe(before);
  });
}

test('the result is normalized, says so, and still is after a reload (OPS-5, SET-1)', async ({ page, press }) => {
  await openOnce(page, { second: { numerator: '3', denominator: '2' } });
  await expect(normalizeButton(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(button(page, 'Play 9/4, 1403.9 cents')).toBeVisible();

  await press(normalizeButton(page));

  await expect(normalizeButton(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(button(page, 'Play 9/8, 203.9 cents')).toBeVisible();
  await expect(page.locator('.meaning')).toContainText('9/4 moved down 1 octave.');

  await page.waitForTimeout(400); // until it is saved
  await page.reload();
  await expect(button(page, 'Play 9/8, 203.9 cents')).toBeVisible();
  await expect(normalizeButton(page)).toHaveAttribute('aria-pressed', 'true');
});

test('the switch is pressed while a number is typed, and the box keeps the focus (OPS-5, PLT-5)', async ({
  page,
  press,
}) => {
  await page.goto('./#/operations');
  const numerator = box(page, 'Second ratio', 'Numerator');
  await press(numerator);
  await page.keyboard.type('9');

  await press(normalizeButton(page));

  await expect(button(page, 'Play 27/16, 905.9 cents')).toBeVisible();
  await expect(numerator).toBeFocused();
});

for (const isOn of [true, false]) {
  test(`with text at 135%, all fits at 320 px with Normalize ${isOn ? 'on' : 'off'} (OPS-5)`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openWith(page, { operation: 'power', exponent: '12', normalize: isOn });
    await page.addStyleTag({ content: 'html { font-size: 135% }' });
    const size = result(page).getByRole('button', { name: isOn ? /23.5 cents$/ : /too high to play$/ });
    await expect(size).toBeVisible();
    await fontsLoaded(page);

    const scroller = page.locator('xc-operations-tab .scroller');
    expect(await scroller.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
    const normalize = (await normalizeButton(page).boundingBox())!;
    const { x, width } = (await size.boundingBox())!;
    const menu = (await menuButton(result(page)).boundingBox())!;
    expect(normalize.x + normalize.width).toBeLessThanOrEqual(x);
    expect(x + width).toBeLessThanOrEqual(menu.x + 1);
  });
}

test('a long ratio before the move fits at 320 px with text at 135% (OPS-5)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const first = { numerator: '123456789013', denominator: '12345678901' };
  await openWith(page, { first, second: { numerator: '1', denominator: '1' }, normalize: true });
  await page.addStyleTag({ content: 'html { font-size: 135% }' });
  await expect(page.locator('.meaning')).toContainText('moved down 3 octaves.');
  await fontsLoaded(page);

  const scroller = page.locator('xc-operations-tab .scroller');
  expect(await scroller.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
});

test('a ratio is sent to another tab, and Back returns to the source tab (RAT-7)', async ({ page, press }) => {
  await page.goto('./');
  await expect(heading(page, 'From Ratio')).toBeAttached();
  await press(button(page, 'Increase numerator'));
  await press(button(page, 'Ratio menu'));
  await press(button(page, 'Send to Operations'));

  await expect(heading(page, 'Operations')).toBeFocused();
  await expect(page).toHaveURL((url) => url.hash === '#/operations');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(button(page, 'Play 4/2, 1200.0 cents')).toBeVisible();

  await page.goBack();

  await expect(heading(page, 'From Ratio')).toBeFocused();
  await expect(page).toHaveURL((url) => url.hash === '#/from');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('the result goes to the first ratio, and only the sheet closes (RAT-7, RAT-8)', async ({ page, press }) => {
  await page.goto('./');
  await press(page.getByRole('link', { name: 'Operations' }));
  await press(menuButton(result(page)));
  await expect(button(page, 'Paste')).toBeHidden();

  await press(button(page, 'Send to Operations'));

  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(menuButton(result(page))).toBeFocused();
  await expect(box(page, 'First ratio', 'Numerator')).toHaveValue('15');
  await expect(button(page, 'Play 75/32, 1474.6 cents')).toBeVisible();

  await page.goBack(); // no entry of the sheet is left
  await expect(heading(page, 'From Ratio')).toBeFocused();
});

for (const [name, first, exponent] of [
  ['long', { numerator: '531441', denominator: '524288' }, '-7'],
  ['shortened', { numerator: '9'.repeat(60), denominator: '7' }, '999'],
] as const) {
  test(`a ${name} result fits at 320 px (RAT-10)`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openWith(page, { first, operation: 'power', exponent });
    await expect(result(page).getByRole('button', { name: 'Ratio menu' })).toBeVisible();

    await fontsLoaded(page);
    const { right } = await page
      .locator('xc-operations-tab .scroller')
      .evaluate((element) => ({ right: element.scrollWidth - element.clientWidth }));
    expect(right).toBe(0);
    for (const number of await page.locator('xc-result-ratio .number').all()) {
      expect(await number.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);
    }
  });
}

test.describe('the on-screen keyboard (PLT-5)', () => {
  // The heights that were measured on an iPhone: docs/architecture/ui.md
  for (const [where, width, height, reported, hasRoomForResult] of [
    ['app', 390, 844, 474, true],
    ['small phone', 320, 568, 300, true],
    ['Safari', 390, 699, 395, true],
    ['app, on its side', 844, 390, 151, true],
    ['Safari, on its side', 844, 326, 88, true],
    ['Safari, on its side, lower', 844, 326, 87, false],
    ['Safari, on its side, with several tabs', 844, 280, 9, false],
    ['small phone on its side', 568, 320, 120, true],
  ] as const) {
    test(`${where}: the box in use stays visible${hasRoomForResult ? ', and the result' : ''}`, async ({ page }) => {
      const visible = Math.max(reported, 50);
      const size = result(page).getByRole('button', { name: /^Play/ });
      await page.setViewportSize({ width, height });
      await page.goto('./#/operations');
      const boxes = ['First ratio', 'Second ratio'].flatMap((operand) =>
        ['Numerator', 'Denominator'].map((name) => box(page, operand, name)),
      );
      await boxes[0]!.focus();
      await openKeyboard(page, reported);

      const expectVisible = async (locator: Locator) => {
        await locator.focus();
        await expect.poll(() => isVisibleAbove(locator, visible)).toBe(true);
        await expect.poll(() => isVisibleAbove(size, visible)).toBe(hasRoomForResult);
      };
      for (const locator of boxes) {
        await expectVisible(locator);
      }

      await operation(page, /^Power/).evaluate((radio: HTMLElement) => radio.click());
      const exponent = page.getByRole('textbox', { name: 'Exponent' });
      await expectVisible(exponent);

      await exponent.fill('1000');
      await expect.poll(() => isVisibleAbove(exponent, visible)).toBe(true);
      await expect.poll(() => isVisibleAbove(page.getByText('Complete the exponent.'), visible)).toBe(hasRoomForResult);

      await closeKeyboard(page);
      await expect(page.getByText('A power repeats the interval, downward if negative.').first()).toBeVisible();
    });
  }

  for (const [where, width, height, reported, isThere] of [
    ['upright', 390, 844, 474, true],
    ['on its side', 844, 390, 151, false],
  ] as const) {
    test(`the swap button is ${isThere ? 'there' : 'hidden'} ${where} (OPS-4)`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('./#/operations');
      await expect(swapButton(page)).toBeVisible();

      await box(page, 'First ratio', 'Numerator').focus();
      await openKeyboard(page, reported);

      await expect(swapButton(page)).toHaveCount(isThere ? 1 : 0); // also for screen readers
      if (isThere) {
        await expect.poll(() => isVisibleAbove(swapButton(page), reported)).toBe(true);
      }
    });
  }

  test('the pinned result says how far it was moved, without the switch (OPS-5)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openWith(page, { second: { numerator: '3', denominator: '2' }, normalize: true });
    await expect(normalizeButton(page)).toBeVisible();

    await box(page, 'First ratio', 'Numerator').focus();
    await openKeyboard(page, 474);

    await expect(normalizeButton(page)).toBeHidden();
    const moved = page.locator('xc-result-ratio .moved [aria-hidden]');
    await expect(moved).toHaveText('moved\u22121 oct.');
    await expect.poll(() => isVisibleAbove(moved, 474)).toBe(true);
  });

  test('only the operands scroll, not the area of the tab', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('./#/operations');
    await box(page, 'First ratio', 'Numerator').focus();
    await openKeyboard(page, 474);
    await expect.poll(async () => (await result(page).boundingBox())!.height).toBe(56);

    const scroller = page.locator('xc-operations-tab .scroller');
    expect(await scroller.evaluate((element) => element.scrollHeight - element.clientHeight)).toBe(0);
  });

  test('a sound goes on while the keyboard opens and closes (SND-2)', async ({ page, press }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('./#/operations');
    const size = button(page, 'Play 15/8, 1088.3 cents');
    await press(size);

    await openKeyboard(page, 474);
    await expect.poll(async () => (await result(page).boundingBox())!.height).toBe(56);
    await expect(size).toHaveAttribute('aria-pressed', 'true');

    await closeKeyboard(page);
    await expect.poll(async () => (await result(page).boundingBox())!.height).toBeGreaterThan(100);
    await expect(size).toHaveAttribute('aria-pressed', 'true');
  });
});
