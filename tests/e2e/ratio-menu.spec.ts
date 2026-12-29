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
import { expect, fontsLoaded, test } from './fixtures.ts';

const numerator = (page: Page) => page.getByRole('textbox', { name: 'Numerator' });
const denominator = (page: Page) => page.getByRole('textbox', { name: 'Denominator' });
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true });
const menuButton = (page: Page) => button(page, 'Ratio menu');
const menu = (page: Page) => page.getByRole('dialog', { name: /^Ratio/ });

async function type(page: Page, ratio: string): Promise<void> {
  await numerator(page).focus();
  await page.keyboard.type(ratio);
}

/** Pastes with the keyboard, as the browser does it. */
async function pasteInto(page: Page, box: ReturnType<typeof numerator>, text: string): Promise<void> {
  await page.evaluate((text) => navigator.clipboard.writeText(text), text);
  await box.focus();
  await page.keyboard.press('ControlOrMeta+V');
}

test('a ratio is transformed, and the change is there after a reload (RAT-7, SET-1)', async ({ page, press }) => {
  await page.goto('./');
  await type(page, '12/4');

  for (const [item, changed] of [
    ['Invert 4/12', ['4', '12']],
    ['Simplify 1/3', ['1', '3']],
    ['Normalize 4/3', ['4', '3']],
  ] as const) {
    await press(menuButton(page));
    await expect(menu(page)).toBeVisible();
    await press(button(page, item));
    await expect(menu(page)).toBeHidden();
    await expect(menuButton(page)).toBeFocused();
    await expect(numerator(page)).toHaveValue(changed[0]);
    await expect(denominator(page)).toHaveValue(changed[1]);
  }

  await page.waitForTimeout(400); // until it is saved
  await page.reload();
  await expect(button(page, 'Play 4/3, 498.0 cents')).toBeVisible();
});

test('a sound started from the menu goes on after it has closed, and the size stops it (SND-2)', async ({
  page,
  press,
}) => {
  await page.goto('./');
  const size = button(page, 'Play 3/2, 702.0 cents');
  await press(menuButton(page));

  await press(button(page, 'One at a time'));

  await expect(menu(page)).toBeHidden();
  await expect(size).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(300); // longer than going back in the history takes
  await expect(size).toHaveAttribute('aria-pressed', 'true');
  await press(size);
  await expect(size).toHaveAttribute('aria-pressed', 'false');
});

test('Back closes the menu and stays in the tab', async ({ page, press }) => {
  await page.goto('./');
  await press(page.getByRole('link', { name: 'Chord' }));
  await press(page.getByRole('link', { name: 'From Ratio' }));
  await press(menuButton(page));
  await expect(menu(page)).toBeVisible();

  await page.goBack();

  await expect(menu(page)).toBeHidden();
  await expect(menuButton(page)).toBeFocused();
});

test('everything in the menu can be reached with the keyboard (GEN-1)', async ({ page, browserName }) => {
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'; // by default, Tab skips buttons in Safari
  await page.goto('./');
  await type(page, '6/4');
  for (const name of ['Increase denominator', 'Play 6/4, 702.0 cents', 'Ratio menu']) {
    await page.keyboard.press(tab);
    await expect(button(page, name)).toBeFocused();
  }

  await page.keyboard.press('Enter');

  await expect(button(page, 'Close')).toBeFocused();
  for (const name of [
    'Copy 6/4',
    'Paste',
    'Normalize 3/2',
    'Simplify 3/2',
    'Invert 4/6',
    'Together',
    'One at a time',
  ]) {
    await page.keyboard.press(tab);
    await expect(button(page, name)).toBeFocused();
  }
  await page.keyboard.press('Escape');
  await expect(menuButton(page)).toBeFocused();
});

test.describe('with a clipboard', () => {
  test.skip(({ browserName }) => browserName === 'webkit', 'Headless WebKit always refuses to read it');

  test.beforeEach(async ({ context, browserName, page }) => {
    if (browserName === 'chromium') {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    }
    await page.goto('./');
  });

  test('a ratio is copied and pasted from the menu (RAT-7)', async ({ page, press }) => {
    await type(page, '6/4');
    await press(menuButton(page));
    await press(button(page, 'Copy 6/4'));
    await expect(page.getByRole('status')).toHaveText('Copied');
    await expect(menu(page)).toBeHidden();
    await expect(menuButton(page)).toBeFocused();

    await type(page, '5/');
    await press(menuButton(page));
    await press(button(page, 'Paste'));

    await expect(menu(page)).toBeHidden();
    await expect(button(page, 'Play 6/4, 702.0 cents')).toBeVisible();
  });

  test('other text is refused with a message (RAT-7)', async ({ page, press }) => {
    await page.evaluate(() => navigator.clipboard.writeText('hello'));
    await press(menuButton(page));
    await press(button(page, 'Paste'));

    await expect(page.getByRole('alert')).toHaveText('“hello” is not a ratio. Copy something like 5/4 first.');
    await expect(menu(page)).toBeVisible();
  });

  test('a ratio pasted into a box fills both, and other text goes into the box', async ({ page }) => {
    await pasteInto(page, denominator(page), '5/4');
    await expect(numerator(page)).toHaveValue('5');
    await expect(denominator(page)).toHaveValue('4');

    await pasteInto(page, numerator(page), '7');
    await expect(button(page, 'Play 7/4, 968.8 cents')).toBeVisible();

    await pasteInto(page, denominator(page), 'hello');
    await expect(denominator(page)).toHaveValue('hello');
    await expect(page.getByRole('alert')).toHaveText('Use digits only.');
  });
});

test('a browser that refuses to read the clipboard is explained (RAT-7)', async ({ page, press, browserName }) => {
  test.skip(browserName !== 'webkit', 'The others allow it, or ask');
  await page.goto('./');
  await press(menuButton(page));

  await press(button(page, 'Paste'));
  await expect(page.getByRole('alert')).toHaveText(
    'The clipboard could not be read. Allow pasting, or type the ratio.',
  );
});

for (const [width, height] of [
  [320, 640],
  [844, 390],
  [568, 320],
  [1280, 800],
] as const) {
  test(`${width}×${height}, large text: the menu fits and scrolls to its end (PLT-5)`, async ({ page, press }) => {
    await page.setViewportSize({ width, height });
    await page.goto('./');
    await page.addStyleTag({ content: 'html { font-size: 200% }' });
    await type(page, '123456789012/12345678901'); // the longest that is shown

    await menuButton(page).scrollIntoViewIfNeeded();
    await press(menuButton(page));

    await expect(button(page, 'Close')).toBeInViewport({ ratio: 1 });
    const last = button(page, 'One at a time');
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
    await fontsLoaded(page);
    const overflow = await page
      .locator('xc-ratio-sheet .content')
      .evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
