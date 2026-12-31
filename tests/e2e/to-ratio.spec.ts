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
import { closeKeyboard, expect, fontsLoaded, isVisibleAbove, openKeyboard, storeState, test } from './fixtures.ts';

const box = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true });
const kind = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });
const settingsButton = (page: Page) => button(page, 'Search settings');
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const rows = (page: Page) => page.locator('xc-ratio-row');
/** What plays the candidate in a row, counted from 0. */
const candidate = (page: Page, index: number) => rows(page).nth(index).getByRole('button', { name: /^Play/ });
/** What opens it. */
const opener = (page: Page, index: number) =>
  rows(page)
    .nth(index)
    .getByRole('button', { name: /, error / });

/** After a tap on something that has put something else in its place, which ignores taps for so long. */
const afterDoubleClick = (page: Page) => page.waitForTimeout(500);

const RATIO = { numerator: '729', denominator: '512' };
/** 114 candidates near 400¢. */
const WIDE_SEARCH = { tolerance: 100, primes: [2, 3, 5, 7, 11, 13], maximum: 300, sort: 'simplest' };

test('each kind of input finds its ratios, plays, and is there after a reload (TO-1, TO-2, TO-5, SET-1)', async ({
  page,
  press,
}) => {
  await page.goto('./#/to');
  await expect(heading(page, '10 ratios near 400 cents')).toBeVisible();
  await expect(candidate(page, 0)).toHaveAccessibleName('Play 5/4, 386.3 cents');

  await press(box(page, 'Cents'));
  await page.keyboard.type('702');
  await expect(candidate(page, 0)).toHaveAccessibleName('Play 3/2, 702.0 cents');
  await press(button(page, 'Play 702.0 cents'));
  await expect(button(page, 'Play 702.0 cents')).toHaveAttribute('aria-pressed', 'true');
  await expect(box(page, 'Cents')).toBeFocused(); // or the on-screen keyboard closes
  await press(candidate(page, 0));
  await expect(candidate(page, 0)).toHaveAttribute('aria-pressed', 'true');
  await expect(button(page, 'Play 702.0 cents')).toHaveAttribute('aria-pressed', 'false');

  await press(kind(page, 'EDO steps'));
  await press(box(page, 'Steps'));
  await page.keyboard.type('7');
  await expect(heading(page, '9 ratios near 7 steps of 31-EDO')).toBeVisible();
  await expect(candidate(page, 0)).toHaveAccessibleName('Play 7/6, 266.9 cents');

  await press(kind(page, 'Ratio'));
  await expect(heading(page, '9 simpler ratios near 729/512')).toBeVisible();
  await expect(rows(page)).toHaveCount(9);

  await page.waitForTimeout(400); // until it is saved
  await page.reload();
  await expect(kind(page, 'Ratio')).toBeChecked();
  await expect(heading(page, '9 simpler ratios near 729/512')).toBeVisible();
  await press(kind(page, 'Cents'));
  await expect(box(page, 'Cents')).toHaveValue('702');
  await press(kind(page, 'EDO steps'));
  await expect(box(page, 'Steps')).toHaveValue('7');
});

test('a wrong input is there after a reload, and says why (TO-1)', async ({ page }) => {
  await page.goto('./#/to');
  await box(page, 'Cents').fill('12001');
  await expect(page.getByRole('alert')).toHaveText('Enter 0 to 12000 cents.');
  await expect(rows(page)).toHaveCount(0);

  await page.waitForTimeout(400); // until it is saved
  await page.reload();

  await expect(page.getByRole('alert')).toHaveText('Enter 0 to 12000 cents.');
  await expect(page.getByText('Enter a size to see the ratios near it.')).toBeVisible();
});

test('a ratio that is sent here is searched, and Back returns to its tab (RAT-7)', async ({ page, press }) => {
  await storeState(page, { from: { ratio: { numerator: '81', denominator: '64' } } });
  await page.goto('./');
  await press(button(page, 'Ratio menu'));
  await press(button(page, 'Send to To Ratio'));

  await expect(page.getByRole('heading', { name: 'To Ratio', level: 1 })).toBeFocused();
  await expect(kind(page, 'Ratio')).toBeChecked();
  await expect(heading(page, '6 simpler ratios near 81/64')).toBeVisible();

  await page.goBack();
  await expect(page.getByRole('heading', { name: 'From Ratio', level: 1 })).toBeFocused();
});

test('an open candidate has its factors and names, and is sent on from there (TO-3, RAT-7)', async ({
  page,
  press,
}) => {
  await page.goto('./#/to');
  await press(opener(page, 0));
  const row = rows(page).first();
  await expect(row).toContainText('5 is prime');
  await expect(row.getByRole('heading', { name: 'Names' })).toBeVisible();
  await expect(row.getByRole('link', { name: '5/4 on the Xenharmonic Wiki' })).toBeVisible();

  await press(button(page, 'More…, 5/4'));
  await expect(page.getByRole('dialog', { name: 'Ratio 5/4' })).toBeVisible();
  await page.goBack(); // closes only the menu
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(button(page, 'More…, 5/4')).toBeFocused();

  await press(button(page, 'More…, 5/4'));
  await afterDoubleClick(page);
  await press(button(page, 'Send to Operations'));
  await expect(page.getByRole('heading', { name: 'Operations', level: 1 })).toBeFocused();
  await expect(box(page, 'Numerator').first()).toHaveValue('5');
});

test('a candidate is opened, used and closed with the keyboard (TO-3, GEN-1)', async ({ page, browserName }) => {
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'; // by default, Tab skips buttons in Safari
  await page.goto('./#/to');
  await opener(page, 0).focus();
  await page.keyboard.press('Enter');
  await expect(opener(page, 0)).toHaveAttribute('aria-expanded', 'true');

  for (const next of [
    candidate(page, 0),
    page.getByRole('link', { name: '5/4 on the Xenharmonic Wiki' }),
    button(page, 'Copy 5/4'),
    button(page, 'More…, 5/4'),
    opener(page, 1),
  ]) {
    await page.keyboard.press(tab);
    await expect(next).toBeFocused();
  }

  await opener(page, 0).focus();
  await page.keyboard.press('Space');
  await expect(opener(page, 0)).toHaveAttribute('aria-expanded', 'false');
});

test('a double click opens a candidate, and does nothing to what is under it by then (TO-3)', async ({
  page,
  press,
  hasTouch,
}) => {
  await page.goto('./#/to');
  await press(opener(page, 0));
  await expect(opener(page, 0)).toHaveAttribute('aria-expanded', 'true');
  await afterDoubleClick(page);

  await opener(page, 5).scrollIntoViewIfNeeded();
  const { x, y } = (await opener(page, 5).boundingBox())!;
  if (hasTouch) {
    await page.touchscreen.tap(x + 60, y + 30);
    await page.touchscreen.tap(x + 60, y + 30);
  } else {
    await page.mouse.dblclick(x + 60, y + 30);
  }

  await expect(opener(page, 5)).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('xc-ratio-row[open]')).toHaveCount(1);
  expect(page.context().pages()).toHaveLength(1);
});

test('50 candidates are shown, and more with the keyboard, whose focus goes on from there (TO-2, GEN-1)', async ({
  page,
}) => {
  await storeState(page, { to: { search: WIDE_SEARCH } });
  await page.goto('./#/to');
  await expect(rows(page)).toHaveCount(50);
  const more = button(page, 'Show 50 more');

  for (const [shown, first] of [
    [100, 50],
    [114, 100],
  ] as const) {
    await more.focus();
    await page.keyboard.press('Enter');
    await expect(rows(page)).toHaveCount(shown);
    await expect(opener(page, first)).toBeFocused();
    await expect(opener(page, first)).toBeInViewport({ ratio: 1 });
    await expect(opener(page, first)).toHaveCSS('outline-style', 'solid');
  }
  await expect(more).toHaveCount(0);
});

test('the search settings apply at once, are there after a reload, and can be restored (TO-4, SET-1)', async ({
  page,
  press,
}) => {
  await page.goto('./#/to');
  await press(settingsButton(page));
  await box(page, 'Tolerance ±¢').fill('100');
  await expect(page.getByText('±100¢, primes 2–13, up to 128')).toBeVisible();
  await box(page, 'Maximum number').fill('300');
  await expect(heading(page, '114 ratios near 400 cents')).toBeVisible();
  await press(button(page, '2'));
  await press(kind(page, 'Closest first'));
  const inUse = page.getByText('±100¢, primes 3, 5, 7, 11, 13, up to 300');
  await expect(inUse).toBeVisible();
  const best = await candidate(page, 0).getAttribute('aria-label');

  await box(page, 'Maximum number').fill('1');
  await expect(page.getByRole('alert')).toHaveText('Enter 2 to 10000.');
  await expect(inUse).toBeVisible();

  await page.waitForTimeout(400); // until it is saved
  await page.reload();
  await expect(inUse).toBeVisible();
  await expect(candidate(page, 0)).toHaveAccessibleName(best!);
  await expect(settingsButton(page)).toHaveAttribute('aria-expanded', 'false');
  await press(settingsButton(page));
  await expect(box(page, 'Maximum number')).toHaveValue('300');
  await expect(button(page, '2')).toHaveAttribute('aria-pressed', 'false');
  await expect(kind(page, 'Closest first')).toBeChecked();

  await press(button(page, 'Restore defaults'));
  await expect(page.getByText('±16¢, primes 2–13, up to 128')).toBeVisible();
  await expect(candidate(page, 0)).toHaveAccessibleName('Play 5/4, 386.3 cents');
});

test('prime 37 is used, and is there after a reload; the primes are two rows of six at 390 px (TO-4, SET-1)', async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./#/to');
  await press(settingsButton(page));
  const primes = page.getByRole('group', { name: 'Primes allowed as factors' }).getByRole('button');
  const rowSizes = () =>
    primes.evaluateAll((buttons) => {
      const tops = buttons.map((each) => each.getBoundingClientRect().top);
      return [...new Set(tops)].map((top) => tops.filter((each) => each === top).length);
    });
  expect(await rowSizes()).toEqual([6, 6]);

  await box(page, 'Cents').fill('251');
  await press(button(page, '37'));
  const inUse = page.getByText('±16¢, primes 2, 3, 5, 7, 11, 13, 37, up to 128');
  await expect(inUse).toBeVisible();
  await expect(page.getByRole('button', { name: /^Play 37\/32, / })).toBeVisible();

  await page.waitForTimeout(400); // until it is saved
  await page.reload();
  await expect(inUse).toBeVisible();
  await press(settingsButton(page));
  await expect(button(page, '37')).toHaveAttribute('aria-pressed', 'true');
});

test('the search settings are used with the keyboard (TO-4, GEN-1)', async ({ page, browserName }) => {
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'; // by default, Tab skips buttons in Safari
  await page.goto('./#/to');
  await settingsButton(page).focus();
  await page.keyboard.press('Enter');

  for (const next of [
    box(page, 'Tolerance ±¢'),
    box(page, 'Maximum number'),
    ...[2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37].map((prime) => button(page, `${prime}`)),
    kind(page, 'Simplest first'),
    button(page, 'Restore defaults'),
    opener(page, 0),
  ]) {
    await page.keyboard.press(tab);
    await expect(next).toBeFocused();
    await expect(next).toBeInViewport({ ratio: 1 });
  }

  await button(page, '17').focus();
  await page.keyboard.press('Space');
  await expect(button(page, '17')).toHaveAttribute('aria-pressed', 'true');
  await expect(button(page, '17')).toBeFocused();
});

test('the kind of input is chosen with the arrow keys (GEN-1)', async ({ page }) => {
  await page.goto('./#/to');
  await kind(page, 'Cents').focus();

  await page.keyboard.press('ArrowRight');

  await expect(kind(page, 'EDO steps')).toBeFocused();
  await expect(kind(page, 'EDO steps')).toBeChecked();
  await expect(box(page, 'EDO')).toHaveValue('31');
});

test.describe('the on-screen keyboard (PLT-5)', () => {
  // The heights that were measured on an iPhone: docs/architecture/ui.md
  for (const [where, width, height, reported, hasRoomForSize, hasRoomForRatioSize] of [
    ['app', 390, 844, 474, true, true],
    ['Safari', 390, 699, 395, true, true],
    ['app, on its side', 844, 390, 151, true, true],
    ['Safari, on its side', 844, 326, 88, true, true],
    ['Safari, on its side, lower', 844, 326, 87, false, false],
    ['Safari, on its side, with several tabs', 844, 280, 9, false, false],
    ['small phone on its side', 568, 320, 120, true, false],
  ] as const) {
    test(`${where}: the box in use stays visible, and its size where there is room`, async ({ page, press }) => {
      const visible = Math.max(reported, 50);
      const size = page.locator('.input').getByRole('button', { name: /^Play/ });
      await page.setViewportSize({ width, height });
      await page.goto('./#/to');

      for (const [name, boxes, hasRoom] of [
        ['Cents', ['Cents'], hasRoomForSize],
        ['EDO steps', ['Steps', 'EDO'], hasRoomForSize],
        ['Ratio', ['Numerator', 'Denominator'], hasRoomForRatioSize],
      ] as const) {
        await press(kind(page, name));
        await box(page, boxes[0]).focus();
        await openKeyboard(page, reported);
        for (const each of boxes) {
          await box(page, each).focus();
          await expect.poll(() => isVisibleAbove(box(page, each), visible), each).toBe(true);
          await expect.poll(() => isVisibleAbove(size, visible), `the size for ${each}`).toBe(hasRoom);
        }

        await box(page, boxes[0]).fill('x');
        await expect.poll(() => isVisibleAbove(box(page, boxes[0]), visible)).toBe(true);
        await expect.poll(() => isVisibleAbove(page.getByRole('alert'), visible)).toBe(hasRoom);
        await closeKeyboard(page);
        await expect.poll(() => isVisibleAbove(kind(page, name), height)).toBe(true);
      }
    });
  }

  for (const [where, width, height, visible] of [
    ['app', 390, 844, 474],
    ['Safari', 390, 699, 395],
    ['app, on its side', 844, 390, 151],
    ['Safari, on its side', 844, 326, 88],
  ] as const) {
    test(`${where}: a candidate that is opened is visible, and the keyboard stays (TO-3)`, async ({ page, press }) => {
      await page.setViewportSize({ width, height });
      await page.goto('./#/to');
      await box(page, 'Cents').focus();
      await openKeyboard(page, visible);
      for (const index of [3, 9, 0]) {
        await opener(page, index).scrollIntoViewIfNeeded();
        await press(opener(page, index));

        await expect(opener(page, index)).toHaveAttribute('aria-expanded', 'true');
        await expect.poll(() => isVisibleAbove(opener(page, index), visible)).toBe(true);
        await expect(box(page, 'Cents')).toBeFocused();
        await afterDoubleClick(page);
      }
    });
  }

  for (const [where, width, height, reported, hasRoomForError] of [
    ['app', 390, 844, 474, true],
    ['Safari', 390, 699, 395, true],
    ['app, on its side', 844, 390, 151, true],
    ['Safari, on its side', 844, 326, 88, true],
    ['Safari, on its side, with several tabs', 844, 280, 9, false],
    ['small phone on its side', 568, 320, 120, true],
  ] as const) {
    test(`${where}: a search setting that is typed stays visible, and its error where there is room (TO-4)`, async ({
      page,
      press,
    }) => {
      const visible = Math.max(reported, 50);
      await page.setViewportSize({ width, height });
      await page.goto('./#/to');
      await press(settingsButton(page));
      await afterDoubleClick(page);

      for (const [name, text] of [
        ['Tolerance ±¢', '20'],
        ['Maximum number', '10000'],
      ] as const) {
        const field = box(page, name);
        await field.focus();
        await openKeyboard(page, reported);
        await expect.poll(() => isVisibleAbove(field, visible)).toBe(true);
        for (const typed of [text, 'x']) {
          await field.fill(typed);
          await expect(field).toHaveValue(typed);
          await expect.poll(() => isVisibleAbove(field, visible), typed).toBe(true);
        }
        await expect.poll(() => isVisibleAbove(page.getByRole('alert'), visible)).toBe(hasRoomForError);
        await field.fill(text);
        await expect(page.getByRole('alert')).toHaveCount(0);
        await closeKeyboard(page);
      }

      await box(page, 'Tolerance ±¢').focus();
      await openKeyboard(page, reported);
      await button(page, '17').scrollIntoViewIfNeeded();
      await press(button(page, '17'));
      await expect(button(page, '17')).toHaveAttribute('aria-pressed', 'true');
      await expect(box(page, 'Tolerance ±¢')).toBeFocused(); // or the keyboard closes
      await expect.poll(() => isVisibleAbove(button(page, '17'), visible)).toBe(true);
      await kind(page, 'Closest first').scrollIntoViewIfNeeded();
      await press(kind(page, 'Closest first'));
      await expect(kind(page, 'Closest first')).toBeChecked();
      await expect(box(page, 'Tolerance ±¢')).toBeFocused();
    });
  }

  test('on its side, the candidates scroll by themselves', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('./#/to');
    await box(page, 'Cents').focus();
    await openKeyboard(page, 155);
    await expect.poll(() => isVisibleAbove(candidate(page, 0), 155)).toBe(true);
    expect(await isVisibleAbove(candidate(page, 9), 155)).toBe(false);

    await page.locator('.results').evaluate((results) => (results.scrollTop = results.scrollHeight));

    expect(await isVisibleAbove(candidate(page, 9), 155)).toBe(true);
    expect(await isVisibleAbove(box(page, 'Cents'), 155)).toBe(true);

    await box(page, 'Cents').fill('702');

    await expect(candidate(page, 0)).toHaveAccessibleName('Play 3/2, 702.0 cents');
    await expect.poll(() => isVisibleAbove(candidate(page, 0), 155)).toBe(true);
  });
});

for (const [width, height] of [
  [320, 640],
  [360, 740],
  [390, 844],
  [640, 360],
  [844, 390],
  [1280, 800],
] as const) {
  test(`${width}×${height}, larger text: nothing is wider than its column (PLT-5)`, async ({ page, press }) => {
    const long = { numerator: '9'.repeat(60), denominator: '8'.repeat(60) };
    const wide = { ...WIDE_SEARCH, maximum: 10000 };
    await page.setViewportSize({ width, height });
    for (const to of [
      { kind: 'cents', cents: '11999.123456789012345', search: wide },
      { kind: 'edo', steps: '99980', edo: '9999', search: wide },
      { kind: 'ratio', ratio: long, search: wide },
      { kind: 'ratio', ratio: RATIO, search: wide },
    ]) {
      await page.goto('about:blank');
      await storeState(page, { settings: { unit: { kind: 'edo', edo: 9999 }, recentEdos: [9999] }, to });
      await page.goto('./#/to');
      await page.addStyleTag({ content: 'html { font-size: 135% }' });
      await expect(rows(page).first()).toBeVisible();
      await press(opener(page, 0));
      await expect(rows(page).first().getByRole('heading', { name: 'Names' })).toBeVisible();
      await press(settingsButton(page));
      await box(page, 'Maximum number').fill('x');
      await box(page, 'Tolerance ±¢').fill('0');
      await expect(page.getByRole('alert')).toHaveCount(2);

      await fontsLoaded(page);
      const { inside, outside } = await page.evaluate(() => {
        const tab = document.querySelector('xc-app')!.shadowRoot!.querySelector('xc-to-tab')!.shadowRoot!;
        const spare = (element: Element) => element.scrollWidth - element.clientWidth;
        return {
          outside: spare(tab.querySelector('.scroller')!),
          inside: [
            ...tab.querySelectorAll(
              '.input, .results, .header, .header > *, li, xc-candidate-details, xc-search-settings',
            ),
            ...tab.querySelector('xc-search-settings')!.shadowRoot!.querySelectorAll('*'),
          ].map(spare),
        };
      });
      expect(outside).toBe(0);
      expect(Math.max(...inside)).toBe(0);
    }
  });
}
