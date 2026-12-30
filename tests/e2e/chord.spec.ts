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
import { closeKeyboard, expect, fontsLoaded, isVisibleAbove, openKeyboard, storeState, test } from './fixtures.ts';

const box = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true });
const add = (page: Page) => button(page, 'Add ratio');
const remove = (page: Page) => button(page, 'Remove from chord');
const undo = (page: Page) => button(page, 'Undo');
const rows = (page: Page) => page.locator('xc-ratio-row');
/** What opens a row, counted from 0. */
const opener = (page: Page, index: number) => rows(page).nth(index).locator('.main');
const chordRatio = (page: Page, name: string) => page.getByRole('group', { name, exact: true });
const pane = (page: Page) => page.getByRole('region', { name: 'Chord ratio' });
const heading = (page: Page, name: string) => page.getByRole('heading', { name, level: 1 });

/** After a tap on something that has put something else in its place, which ignores taps for so long. */
const afterDoubleClick = (page: Page) => page.waitForTimeout(500);

const chordOf = (...ratios: readonly string[]) => ({
  ratios: ratios.map((ratio) => {
    const [numerator, denominator] = ratio.split('/');
    return { numerator, denominator };
  }),
});
const harmonics = (count: number) => chordOf(...Array.from({ length: count }, (_, i) => `${i + 33}/32`));

async function expectRatios(page: Page, ...ratios: readonly string[]): Promise<void> {
  await expect(rows(page)).toHaveCount(ratios.length);
  for (const [index, ratio] of ratios.entries()) {
    await expect(opener(page, index)).toHaveAccessibleName(ratio);
  }
}

test('a chord is built, changed, and there after a reload (CHD-1, SET-1)', async ({ page, press }) => {
  await page.goto('./#/chord');
  for (const [numerator, denominator] of ['54', '32', '74'] as const) {
    await press(add(page));
    await expect(box(page, 'Numerator')).toBeFocused();
    await page.keyboard.type(numerator!);
    await box(page, 'Denominator').focus();
    await page.keyboard.type(denominator!);
    await afterDoubleClick(page);
  }
  await expectRatios(page, '5/4', '3/2', '7/4');

  await press(opener(page, 0));
  await expect(opener(page, 0)).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('xc-ratio-row[open]')).toHaveCount(1);
  await afterDoubleClick(page);
  await press(button(page, 'Increase numerator'));
  await press(opener(page, 1));
  await afterDoubleClick(page);
  await box(page, 'Denominator').fill('');
  await expectRatios(page, '6/4', '3/?, unfinished', '7/4');

  await page.waitForTimeout(400); // until it is saved
  await page.reload();
  await expectRatios(page, '6/4', '3/?, unfinished', '7/4');
});

test('a removed ratio comes back in its place (CHD-1)', async ({ page, press }) => {
  await storeState(page, { chord: chordOf('5/4', '3/2', '7/4') });
  await page.goto('./#/chord');
  await press(opener(page, 1));
  await afterDoubleClick(page);

  await press(remove(page));
  await expect(page.getByText('Removed 3/2').first()).toBeVisible();
  await expect(undo(page)).toBeFocused();
  await expectRatios(page, '5/4', '7/4');
  await afterDoubleClick(page);

  await press(undo(page));
  await expectRatios(page, '5/4', '3/2', '7/4');
  await expect(opener(page, 1)).toBeFocused();
  await expect(undo(page)).toHaveCount(0);
});

test('a ratio is sent to the chord until it is full (CHD-1, RAT-7)', async ({ page, press }) => {
  await storeState(page, { from: { ratio: { numerator: '7', denominator: '4' } }, chord: harmonics(31) });
  await page.goto('./');
  await press(button(page, 'Ratio menu'));
  await press(button(page, 'Send to Chord'));

  await expect(heading(page, 'Chord')).toBeFocused();
  await expect(rows(page)).toHaveCount(32);
  await expect(opener(page, 31)).toHaveAccessibleName('7/4');
  await expect(button(page, '32 ratios is the most')).toHaveAttribute('aria-disabled', 'true');

  await page.goBack();
  await expect(heading(page, 'From Ratio')).toBeFocused();
  await press(button(page, 'Ratio menu'));
  await expect(page.getByText('The chord has 32 ratios, which is the most it can have.')).toBeVisible();
  await expect(button(page, 'Send to Chord')).toBeDisabled();
  await expect(button(page, 'Send to To Ratio')).toBeEnabled();
});

for (const [count, width, height] of [
  [2, 390, 844],
  [20, 390, 844],
  [31, 390, 844], // the last one that there is room for
  [20, 844, 390],
  [31, 1280, 800],
] as const) {
  test(`${width}×${height}: Send to Chord shows the new ratio at the end of ${count} (CHD-1, RAT-7)`, async ({
    page,
    press,
  }) => {
    await page.setViewportSize({ width, height });
    await storeState(page, { from: { ratio: { numerator: '7', denominator: '5' } }, chord: harmonics(count) });
    await page.goto('./');
    await press(button(page, 'Ratio menu'));
    await press(button(page, 'Send to Chord'));

    await expect(rows(page)).toHaveCount(count + 1);
    await expect(opener(page, count)).toHaveAccessibleName('7/5');
    await expect.poll(() => isVisibleAbove(rows(page).last(), height)).toBe(true);
    await expect(opener(page, count)).toHaveAttribute('aria-expanded', 'false');
    await expect(heading(page, 'Chord')).toBeFocused();
    await expect(add(page).or(button(page, '32 ratios is the most'))).toBeInViewport({ ratio: 1 });
  });
}

test('the list stays at its start when the user only switches to the tab (CHD-1)', async ({ page, press }) => {
  await storeState(page, { chord: harmonics(20) });
  await page.goto('./');
  await press(page.getByRole('link', { name: 'Chord' }));

  await expect(rows(page)).toHaveCount(20);
  await page.waitForTimeout(300); // it would have scrolled by then
  expect(await page.locator('xc-chord-tab .scroller').evaluate((element) => element.scrollTop)).toBe(0);
});

test('a chord is built and changed with the keyboard (CHD-1, GEN-1)', async ({ page, browserName }) => {
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'; // by default, Tab skips buttons in Safari
  await storeState(page, { chord: chordOf('5/4') });
  await page.goto('./#/chord');
  await add(page).focus();
  await page.keyboard.press('Enter');
  await expect(box(page, 'Numerator')).toBeFocused();
  await page.keyboard.type('3');
  await expectRatios(page, '5/4', '3/1');

  for (const next of [
    button(page, 'Increase numerator'),
    button(page, 'Decrease denominator'),
    box(page, 'Denominator'),
    button(page, 'Increase denominator'),
    remove(page),
  ]) {
    await page.keyboard.press(tab);
    await expect(next).toBeFocused();
  }
  await page.keyboard.press('Enter');
  await expect(undo(page)).toBeFocused();
  await expect(undo(page)).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Enter');
  await expect(opener(page, 1)).toBeFocused();
  await expect(opener(page, 1)).toHaveCSS('outline-style', 'solid');

  await page.keyboard.press('Space');
  await expect(opener(page, 1)).toHaveAttribute('aria-expanded', 'true');
  await expect(opener(page, 1)).toBeFocused();
});

test.describe('with a finger', () => {
  test.skip(({ hasTouch, browserName }) => !hasTouch || browserName !== 'chromium', 'only Chromium can move a finger');

  /** Moves by so many px in small steps, from the middle of something, and lifts the finger unless told otherwise. */
  async function drag(page: Page, from: Locator, x: number, y: number, { lift = true } = {}): Promise<void> {
    const box = (await from.boundingBox())!;
    const [left, top] = [box.x + box.width / 2, box.y + box.height / 2];
    const session = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', part = 0) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x: left + x * part, y: top + y * part }],
      });
    await touch('touchStart');
    for (let step = 1; step <= 20; step++) {
      await touch('touchMove', step / 20);
    }
    if (lift) {
      await touch('touchEnd');
    }
  }

  test('a swipe to the left removes a ratio, also from its size, and neither opens nor plays it (CHD-1)', async ({
    page,
  }) => {
    await storeState(page, { chord: chordOf('5/4', '3/2', '7/4') });
    await page.goto('./#/chord');
    const size = button(page, 'Play 3/2, 702.0 cents');

    await drag(page, size, -100, 0);
    await expect(page.locator('xc-ratio-row .area')).toHaveCount(0);
    await expectRatios(page, '5/4', '3/2', '7/4');
    await expect(size).toHaveAttribute('aria-pressed', 'false');

    await drag(page, size, -150, 30);
    await expect(page.getByText('Removed 3/2').first()).toBeVisible();
    await expect(undo(page)).toBeFocused();
    await expectRatios(page, '5/4', '7/4');
    await expect(page.locator('xc-ratio-row[open]')).toHaveCount(0);
  });

  test('a finger that moves more up or down than sideways scrolls the list (CHD-1)', async ({ page }) => {
    await storeState(page, { chord: harmonics(20) });
    await page.goto('./#/chord');

    await drag(page, opener(page, 5), -160, -200);

    const scroller = page.locator('xc-chord-tab .scroller');
    await expect.poll(() => scroller.evaluate((element) => element.scrollTop)).toBeGreaterThan(100);
    await expect(rows(page)).toHaveCount(20);
    await expect(page.locator('xc-ratio-row .area')).toHaveCount(0);
  });

  test('the list does not get wider while a ratio is swiped (CHD-1)', async ({ page }) => {
    await storeState(page, { chord: chordOf('5/4', '3/2') });
    await page.goto('./#/chord');

    await drag(page, opener(page, 0), -60, 0, { lift: false });

    await expect(page.locator('xc-ratio-row .area')).toHaveCount(1);
    const scroller = page.locator('xc-chord-tab .scroller');
    expect(await scroller.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
  });

  test('a swipe leaves the focus in the box of another ratio, and the keyboard open (CHD-1, PLT-5)', async ({
    page,
  }) => {
    await storeState(page, { chord: chordOf('5/4', '3/2', '7/4') });
    await page.goto('./#/chord');
    await opener(page, 1).tap();
    await afterDoubleClick(page);
    await box(page, 'Numerator').tap();
    await openKeyboard(page, 474);

    await drag(page, opener(page, 0), -150, 0);

    await expectRatios(page, '3/2', '7/4');
    await expect(page.getByRole('status').filter({ hasText: 'Removed 5/4' })).toHaveCount(1);
    await expect(box(page, 'Numerator')).toBeFocused();
    await expect(box(page, 'Numerator')).toHaveValue('3');
    await expect(opener(page, 0)).toHaveAttribute('aria-expanded', 'true');
  });
});

test('a double click on Add ratio adds one, on the bin removes one (CHD-1)', async ({ page, press, hasTouch }) => {
  await storeState(page, { chord: chordOf('5/4', '3/2', '7/4', '9/8', '11/8', '13/8') });
  await page.goto('./#/chord');
  const doubleClick = async (name: string) => {
    const { x, y, width, height } = (await button(page, name).boundingBox())!;
    const [left, top] = [x + width / 2, y + height / 2];
    if (hasTouch) {
      await page.touchscreen.tap(left, top);
      await page.touchscreen.tap(left, top);
    } else {
      await page.mouse.dblclick(left, top);
    }
  };

  await doubleClick('Add ratio');
  await expect(opener(page, 6)).toHaveAttribute('aria-expanded', 'true');
  await expect(rows(page)).toHaveCount(7);
  await afterDoubleClick(page);

  await press(opener(page, 1));
  await expect(opener(page, 1)).toHaveAttribute('aria-expanded', 'true');
  await afterDoubleClick(page);
  await doubleClick('Remove from chord');
  await expect(undo(page)).toBeVisible();
  await expect(rows(page)).toHaveCount(6);
  await expect(page.locator('xc-ratio-row[open]')).toHaveCount(0);
});

test('a chord gives its chord ratio, which is copied and played (CHD-3 to CHD-6)', async ({
  page,
  press,
  context,
  browserName,
}) => {
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  }
  await page.goto('./#/chord');
  await expect(pane(page).getByText('Only 1/1 so far.')).toBeVisible();
  for (const ratio of ['5/4', '3/2']) {
    await press(add(page));
    await expect(box(page, 'Numerator')).toBeFocused();
    await page.keyboard.type(ratio); // the `/` moves on to the denominator
    await afterDoubleClick(page);
  }
  await expect(chordRatio(page, '4 to 5 to 6, 1/1 is 4')).toBeVisible();

  await press(button(page, 'Copy chord ratio'));
  await expect(pane(page).getByRole('status')).toHaveText('Copied');
  if (browserName !== 'webkit') {
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('4:5:6');
  }

  const harmonic = pane(page).getByRole('button', { name: 'Harmonic' });
  const melodic = pane(page).getByRole('button', { name: 'Melodic' });
  await press(harmonic);
  await expect(harmonic).toHaveAttribute('aria-pressed', 'true');
  await press(melodic);
  await expect(melodic).toHaveAttribute('aria-pressed', 'true');
  await expect(harmonic).toHaveAttribute('aria-pressed', 'false');
  await press(button(page, 'Play 3/2, 702.0 cents').first()); // only one thing sounds
  await expect(melodic).toHaveAttribute('aria-pressed', 'false');

  await press(add(page));
  await page.keyboard.type('5/6');
  await expect(chordRatio(page, '10 to 12 to 15 to 18, 1/1 is 12')).toBeVisible();
  await page.keyboard.press('Backspace');
  await expect(pane(page).getByText('Complete the ratio 5/? first.').first()).toBeVisible();
  await expect(melodic).toHaveAttribute('aria-disabled', 'true');
});

for (const [where, width, height, visible, line] of [
  ['app', 390, 844, 474, 52],
  ['Safari', 390, 699, 395, 52],
  ['app, on its side', 844, 390, 151, 44],
  ['small phone', 320, 568, 300, 52],
] as const) {
  test(`${where}: 4:5:6:7 is built and played without closing the keyboard (CHD-3, CHD-6, PLT-5)`, async ({
    page,
    press,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('./#/chord');
    await press(add(page));
    await expect(box(page, 'Numerator')).toBeFocused();
    await openKeyboard(page, visible);
    // Whenever the focus leaves the boxes, the keyboard of a phone closes
    await page.evaluate(() => {
      const watch = (root: ShadowRoot): void => {
        root.addEventListener('focusin', (event) => {
          const target = event.composedPath()[0] as Element;
          if (!target.matches('input')) {
            document.title = `focus on ${target.tagName}`;
          }
        });
      };
      watch(document.querySelector('xc-app')!.shadowRoot!);
    });

    for (const [index, ratio] of ['5/4', '3/2', '7/4'].entries()) {
      if (index > 0) {
        await press(add(page));
        await expect(rows(page)).toHaveCount(index + 1);
      }
      await expect(box(page, 'Numerator')).toBeFocused();
      await expect(box(page, 'Numerator')).toHaveValue('1');
      await expect.poll(() => isVisibleAbove(box(page, 'Numerator'), visible)).toBe(true);
      await page.keyboard.type(ratio);
      await expect(box(page, 'Denominator')).toBeFocused();
      await expect.poll(() => isVisibleAbove(box(page, 'Denominator'), visible)).toBe(true);
      await afterDoubleClick(page);
    }
    await expect(chordRatio(page, '4 to 5 to 6 to 7, 1/1 is 4')).toBeVisible();
    const { y, height: own } = (await pane(page).boundingBox())!;
    expect(own).toBeCloseTo(line, 0);
    expect(y + own).toBeCloseTo(visible, 0);

    await press(button(page, 'Play chord'));
    await expect(button(page, 'Play chord')).toHaveAttribute('aria-pressed', 'true');
    await expect(box(page, 'Denominator')).toBeFocused();
    await press(chordRatio(page, '4 to 5 to 6 to 7, 1/1 is 4'));
    await expect(box(page, 'Denominator')).toBeFocused();
    await expect(page).not.toHaveTitle(/^focus on/);
  });
}

test('568×320: a small phone on its side shows ratios and the chord ratio, also without the keyboard (CHD-3, PLT-5)', async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await storeState(page, { chord: harmonics(8) });
  await page.goto('./#/chord');
  expect(await isVisibleAbove(pane(page), 320)).toBe(true);
  expect(await isVisibleAbove(rows(page).first(), 320)).toBe(true);
  await page.locator('xc-chord-tab .scroller').evaluate((area) => (area.scrollTop = area.scrollHeight));
  expect(await isVisibleAbove(rows(page).nth(6), 320)).toBe(true);
  expect(await isVisibleAbove(rows(page).last(), 320)).toBe(true);

  await press(add(page));
  await expect(rows(page)).toHaveCount(9);
  await expect(box(page, 'Numerator')).toBeFocused();
});

test('the keyboard scrolls a long chord ratio, whose focus ring is whole (GEN-1)', async ({ page, browserName }) => {
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
  await page.setViewportSize({ width: 390, height: 844 });
  await storeState(page, { chord: harmonics(32) });
  await page.goto('./#/chord');
  const numbers = page.locator('xc-chord-ratio .chord');
  await button(page, 'Copy chord ratio').focus();
  await page.keyboard.press(tab);
  await expect(numbers).toBeFocused();
  await expect(page.locator('xc-chord-ratio .fade')).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('PageDown'); // on the emulated iPhone, the arrow keys scroll nothing
  await expect.poll(() => numbers.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
});

for (const [width, height] of [
  [320, 640],
  [390, 844],
  [844, 390],
  [1280, 800],
] as const) {
  test(`${width}×${height}: the list scrolls, and Add ratio stays in reach (CHD-1)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await storeState(page, { chord: harmonics(31) });
    await page.goto('./#/chord');
    await expect(rows(page)).toHaveCount(31);
    const place = await add(page).boundingBox();
    expect(await isVisibleAbove(add(page), height)).toBe(true);
    expect(await isVisibleAbove(rows(page).last(), height)).toBe(false);

    await page.locator('xc-chord-tab .scroller').evaluate((area) => (area.scrollTop = area.scrollHeight));

    expect(await isVisibleAbove(rows(page).last(), height)).toBe(true);
    expect(await add(page).boundingBox()).toEqual(place);
  });
}

// The heights that were measured on an iPhone: docs/architecture/ui.md
for (const [where, width, height, reported] of [
  ['app', 390, 844, 474],
  ['Safari', 390, 699, 395],
  ['app, on its side', 844, 390, 151],
  ['Safari, on its side', 844, 326, 88],
  ['Safari, on its side, with several tabs', 844, 280, 9],
  ['small phone on its side', 568, 320, 120],
] as const) {
  test(`${where}, keyboard open: the box in use stays visible, and ratios are added (CHD-1, PLT-5)`, async ({
    page,
    press,
  }) => {
    const visible = Math.max(reported, 50);
    await page.setViewportSize({ width, height });
    await storeState(page, { chord: harmonics(8) });
    await page.goto('./#/chord');
    await press(opener(page, 3));
    await afterDoubleClick(page);
    await box(page, 'Numerator').focus();
    await openKeyboard(page, reported);
    for (const name of ['Numerator', 'Denominator']) {
      await box(page, name).focus();
      await expect.poll(() => isVisibleAbove(box(page, name), visible), name).toBe(true);
    }

    if (visible < 88) {
      await expect(add(page)).toBeHidden(); // there is only room for the box
      return;
    }
    for (const count of [9, 10]) {
      expect(await isVisibleAbove(add(page), visible)).toBe(true);
      await press(add(page));
      await expect(rows(page)).toHaveCount(count);
      await expect(box(page, 'Numerator')).toBeFocused();
      await expect(box(page, 'Numerator')).toHaveValue('1');
      await expect.poll(() => isVisibleAbove(box(page, 'Numerator'), visible)).toBe(true);
      await afterDoubleClick(page);
    }
  });
}

for (const [where, height, reported, count] of [
  ['app', 844, 474, 12],
  ['Safari', 699, 395, 12],
  ['app', 844, 474, 4],
  ['Safari', 699, 395, 4],
] as const) {
  test(`${where}, ${count} ratios: the whole new row stays visible when the keyboard opens, turns and closes (CHD-1, PLT-5)`, async ({
    page,
    press,
  }) => {
    const row = page.locator('xc-ratio-row[open]');
    const expectWholeRow = async (visible: number, when: string) => {
      await expect.poll(() => isVisibleAbove(row, visible), when).toBe(true);
      await expect.poll(() => isVisibleAbove(remove(page), visible), when).toBe(true); // the end of the row
    };
    await page.setViewportSize({ width: 390, height });
    await storeState(page, { chord: harmonics(count) });
    await page.goto('./#/chord');

    await press(add(page));
    await expect(box(page, 'Numerator')).toBeFocused();
    await openKeyboard(page, reported);
    await expectWholeRow(reported, 'the tap opens the keyboard');

    await afterDoubleClick(page);
    await press(add(page));
    await expect(rows(page)).toHaveCount(count + 2);
    await expectWholeRow(reported, 'the keyboard is open already');

    await box(page, 'Denominator').focus();
    await page.setViewportSize({ width: 844, height: 390 });
    await openKeyboard(page, 151);
    await expect.poll(() => isVisibleAbove(box(page, 'Denominator'), 151), 'on its side').toBe(true);
    await page.setViewportSize({ width: 390, height });
    await openKeyboard(page, reported);
    await expectWholeRow(reported, 'upright again');

    await box(page, 'Denominator').blur(); // as Done does
    await closeKeyboard(page);
    await expectWholeRow(height, 'after Done');
  });
}

for (const [where, height, reported] of [
  ['app', 844, 474],
  ['Safari', 699, 395],
] as const) {
  test(`${where}: a box in a row that was opened before shows the whole row (CHD-1, PLT-5)`, async ({
    page,
    press,
  }) => {
    await page.setViewportSize({ width: 390, height });
    await storeState(page, { chord: harmonics(12) });
    await page.goto('./#/chord');
    await press(opener(page, 6));
    await afterDoubleClick(page);

    await box(page, 'Numerator').focus();
    await openKeyboard(page, reported);

    await expect.poll(() => isVisibleAbove(page.locator('xc-ratio-row[open]'), reported)).toBe(true);
    await box(page, 'Numerator').blur();
    await closeKeyboard(page);
    await expect.poll(() => isVisibleAbove(page.locator('xc-ratio-row[open]'), height)).toBe(true);
  });
}

for (const [width, height] of [
  [320, 640],
  [360, 740],
  [390, 844],
  [568, 320],
  [640, 360],
  [844, 390],
  [1280, 800],
] as const) {
  test(`${width}×${height}, larger text: nothing is wider than its column (CHD-1, PLT-5)`, async ({ page, press }) => {
    const [long, longer] = ['9'.repeat(60), '8'.repeat(60)];
    await page.setViewportSize({ width, height });
    for (const [unit, ratios, index] of [
      [{ kind: 'edo', edo: 9999 }, harmonics(32), 9],
      [{ kind: 'edo', edo: 9999 }, chordOf('5/4', `${long}/${longer}`, `${long}/1`, `1/${long}`, `${long}/`), 1],
      [{ kind: 'cents' }, chordOf('5/4', `${long}/${longer}`, `${long}/1`, `1/${long}`, `/${long}`), 4],
    ] as const) {
      await page.goto('about:blank');
      await storeState(page, { settings: { unit, recentEdos: [9999] }, chord: ratios });
      await page.goto('./#/chord');
      await page.addStyleTag({ content: 'html { font-size: 135% }' });
      const expectFit = async () => {
        await fontsLoaded(page);
        const wider = await page.evaluate(() => {
          const tab = document.querySelector('xc-app')!.shadowRoot!.querySelector('xc-chord-tab')!.shadowRoot!;
          const inRows = [...tab.querySelectorAll('xc-ratio-row')].map((row) =>
            row.shadowRoot!.querySelector('.line')!,
          );
          const inPane = tab.querySelector('xc-chord-ratio')!.shadowRoot!.querySelectorAll('section, section *');
          return [...tab.querySelectorAll('.tab, .scroller, .add, .add *, li, li *'), ...inRows, ...inPane]
            .filter((element) => !element.matches('.spoken, .reason, small')) // hidden, or without a width
            .filter((element) => !(element.matches('.chord') && getComputedStyle(element).flexWrap === 'nowrap'))
            .filter((element) => element.scrollWidth > element.clientWidth)
            .filter((element) => element.clientWidth > 0) // `inline` elements have none
            .map((element) => `${element.className || element.tagName}: ${element.scrollWidth - element.clientWidth}`);
        });
        expect(wider).toEqual([]);
      };
      await expect(rows(page)).toHaveCount(ratios.ratios.length);
      await expectFit();
      await press(opener(page, index));
      await expect(remove(page)).toBeVisible();
      await expectFit();
      await afterDoubleClick(page);
      await press(remove(page));
      await expect(undo(page)).toBeVisible();
      await expectFit();
      await afterDoubleClick(page);
      await press(undo(page));
      await afterDoubleClick(page);
    }
  });
}
