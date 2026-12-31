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
import { expect, fontsLoaded, isVisibleAbove, openFromMenu, openKeyboard, test } from './fixtures.ts';

const ITEMS = ['Settings', 'Help', 'About', 'Credits and licenses'] as const;

const menuButton = (page: Page) => page.getByRole('button', { name: 'Menu', exact: true });
const row = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

for (const item of ITEMS) {
  test(`${item}: Back closes it, and neither it nor the menu leaves a history entry (GEN-1)`, async ({
    page,
    press,
  }) => {
    await page.goto('./');
    await press(page.getByRole('link', { name: 'Chord' }));
    await openFromMenu(page, press, item);
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Close' })).toBeFocused();

    await page.goBack();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(menuButton(page)).toBeFocused();
    await expect(page.getByRole('heading', { name: 'Chord', level: 1 })).toBeAttached();

    await page.goBack();
    await expect(page.getByRole('heading', { name: 'From Ratio', level: 1 })).toBeAttached();
  });
}

for (const [width, height, reported] of [
  [320, 640],
  [390, 844],
  [568, 320],
  [640, 360],
  [844, 390],
  // With the on-screen keyboard: docs/architecture/ui.md
  [390, 844, 474],
  [390, 844, 395],
  [320, 640, 300],
] as const) {
  for (const textSize of [100, 135]) {
    test(`${width}×${reported ?? height}, text at ${textSize}%: the whole menu is visible (PLT-5)`, async ({
      page,
      press,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto('./');
      await page.addStyleTag({ content: `html { font-size: ${textSize}% }` });
      await press(menuButton(page));
      if (reported !== undefined) {
        await openKeyboard(page, reported);
      }
      await fontsLoaded(page);

      for (const name of ITEMS) {
        await expect.poll(() => isVisibleAbove(row(page, name), reported ?? height), name).toBe(true);
      }
    });
  }
}

test('a double tap on a row opens its sheet, which stays', async ({ page, press, hasTouch }) => {
  await page.goto('./');
  await press(menuButton(page));
  const { x, y } = (await row(page, 'About').boundingBox())!;

  for (let i = 0; i < 2; i++) {
    await (hasTouch ? page.touchscreen.tap(x + 20, y + 20) : page.mouse.click(x + 20, y + 20));
  }

  await expect(page.getByRole('dialog', { name: 'About' })).toBeVisible();
});

test('the keyboard opens an item and scrolls the license texts (GEN-1)', async ({ page, browserName }) => {
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'; // by default, Tab skips links in Safari
  const texts = page.getByRole('region', { name: 'License texts' });
  const scrolled = () => page.locator('xc-licenses-sheet .content').evaluate((element) => element.scrollTop);
  await page.goto('./');
  await menuButton(page).focus();
  await page.keyboard.press('Enter');
  await row(page, 'Credits and licenses').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Credits and licenses' })).toBeVisible();

  await expect(async () => {
    await page.keyboard.press(tab);
    await expect(texts).toBeFocused({ timeout: 100 });
  }).toPass();
  for (const key of ['ArrowDown', 'PageDown', 'End']) {
    const before = await scrolled();
    await expect(async () => {
      await page.keyboard.press(key); // WebKit ignores a key that comes right after the focus
      await expect.poll(scrolled, { timeout: 500 }).toBeGreaterThan(before);
    }, key).toPass();
  }
  await page.keyboard.press('Home');
  await expect.poll(scrolled).toBe(0);

  await page.keyboard.press('Escape');
  await expect(menuButton(page)).toBeFocused();
});

for (const [width, height] of [
  [844, 390],
  [320, 480],
  [390, 844],
] as const) {
  test(`${width}×${height}, text at 135%: with Tab, the license texts begin at the top`, async ({
    page,
    browserName,
  }) => {
    const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
    const texts = page.getByRole('region', { name: 'License texts' });
    const fromTop = () =>
      texts.evaluate((element) => {
        const scroller = element.closest('xc-sheet')!.shadowRoot!.querySelector('.content')!;
        return Math.abs(element.getBoundingClientRect().top - scroller.getBoundingClientRect().top);
      });
    await page.setViewportSize({ width, height });
    await page.goto('./');
    await page.addStyleTag({ content: 'html { font-size: 135% }' });
    await menuButton(page).focus();
    await page.keyboard.press('Enter');
    await row(page, 'Credits and licenses').focus();
    await page.keyboard.press('Enter');

    await expect(async () => {
      await page.keyboard.press(tab);
      await expect(texts).toBeFocused({ timeout: 100 });
    }).toPass();
    await page.waitForTimeout(300); // the browser may scroll only after the focus

    expect(await fromTop()).toBeLessThan(10);

    // As when the user comes back to the window: there is no element that had the focus before
    const scroller = page.locator('xc-licenses-sheet .content');
    await scroller.evaluate((element) => element.scrollBy(0, 500));
    const before = await scroller.evaluate((element) => element.scrollTop);
    await texts.evaluate((element) => {
      element.blur();
      element.focus();
    });
    await page.waitForTimeout(300);
    expect(await scroller.evaluate((element) => element.scrollTop)).toBe(before);
  });
}

test('a click or a tap on the license texts does not scroll them', async ({ page, press, hasTouch }) => {
  const scroller = page.locator('xc-licenses-sheet .content');
  await page.goto('./');
  await openFromMenu(page, press, 'Credits and licenses');
  await scroller.evaluate((element) => element.scrollTo(0, 2000));
  const { x, y, width, height } = (await scroller.boundingBox())!;

  const at = [x + width / 2, y + height / 2] as const;
  await (hasTouch ? page.touchscreen.tap(...at) : page.mouse.click(...at));

  await expect(page.getByRole('region', { name: 'License texts' })).toBeFocused();
  await page.waitForTimeout(300);
  expect(await scroller.evaluate((element) => element.scrollTop)).toBe(2000);
});

test('Help and About have their links, which open outside the app', async ({ page, press }) => {
  const repository = 'https://github.com/calinburloiu/xenharmonic-calculator';
  for (const [item, name, href] of [
    ['Help', 'User guide', `${repository}#what-it-does`],
    ['About', 'Source code', repository],
    ['About', 'Privacy policy', `${repository}/blob/main/PRIVACY.md`],
  ] as const) {
    await page.goto('about:blank');
    await page.goto('./');
    await openFromMenu(page, press, item);
    const link = page.getByRole('link', { name, exact: true });
    await expect(link).toBeInViewport({ ratio: 1 });
    await expect(link).toHaveAttribute('href', href);
    await expect(link).toHaveAttribute('target', '_blank'); // or the app is gone when the user comes back
  }
});

test('About and the licenses name the copyright holder and the license of the code', async ({ page, press }) => {
  await page.goto('./');
  await openFromMenu(page, press, 'About');
  await expect(page.getByText('© 2026 Călin-Andrei Burloiu', { exact: true })).toBeVisible();
  await expect(page.getByText('Open source, under the Apache License 2.0', { exact: true })).toBeVisible();
  await press(page.getByRole('button', { name: 'Close' }));

  await openFromMenu(page, press, 'Credits and licenses');
  await expect(page.locator('xc-licenses-sheet').getByRole('heading', { level: 3 })).toHaveText([
    'Xenharmonic Calculator',
    'Interval names',
    'Typeface and libraries',
    'License texts',
  ]);
  await expect(
    page.getByText(
      '© 2026 Călin-Andrei Burloiu. The code is under the Apache License 2.0. The interval names have their own ' +
        'license, described below.',
      { exact: true },
    ),
  ).toBeVisible();
});
