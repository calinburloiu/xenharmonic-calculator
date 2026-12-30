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

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, fontsLoaded, test } from './fixtures.ts';

const DATA = join(import.meta.dirname, '../../data/xen-wiki/interval-names.json');
const BUILD = join(import.meta.dirname, '../../dist/web');
const NAMES_FILE = /\/xenharmonic-calculator\/assets\/interval-names-[^/]+\.json$/;

// From the file, because no name may be in the code (NAME-5)
const { intervals } = JSON.parse(readFileSync(DATA, 'utf8')) as { intervals: [string, boolean, string[]][] };
const namesOf = (ratio: string) => intervals.find(([listed]) => listed === ratio)![2];

test('the app loads the names from a file of their own (NAME-1, NAME-5)', async ({ page }) => {
  const response = page.waitForResponse(NAMES_FILE);
  await page.goto('./');

  expect(await (await response).text()).toBe(readFileSync(DATA, 'utf8')); // with the credits
  await expect(page.locator('xc-interval-names').getByRole('listitem')).toHaveText(namesOf('3/2'));
});

test('no name is in a JavaScript bundle (NAME-5)', () => {
  // Single words, such as "octave", are also in the texts of the app
  const names = intervals.flatMap(([, , names]) => names).filter((name) => name.includes(' '));
  const scripts = readdirSync(BUILD, { recursive: true, encoding: 'utf8' }).filter((file) => /\.m?js$/.test(file));

  expect(names.length).toBeGreaterThan(500);
  expect(scripts).not.toEqual([]);
  for (const script of scripts) {
    const code = readFileSync(join(BUILD, script), 'utf8');
    expect(names.filter((name) => code.includes(name)).length, script).toBe(0);
  }
});

test('the app works without the names', async ({ page }) => {
  await page.route(NAMES_FILE, (route) => route.abort());
  await page.goto('./');

  await page.getByRole('textbox', { name: 'Numerator' }).fill('5');

  await expect(page.getByRole('button', { name: 'Play 5/2, 1586.3 cents' })).toBeVisible();
  await expect(page.getByText('The interval names could not be loaded. Open the app again to retry.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Find by name, ratio, number or prime factor' })).toBeDisabled();
});

test('the app credits the wiki, links to the license, and says that the data was changed (NAME-5)', async ({
  page,
  press,
}) => {
  await page.goto('./');
  await press(page.getByRole('button', { name: 'Settings' }));

  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  await expect(page.getByText(/^\s*Interval names come from/)).toHaveText(
    'Interval names come from the Gallery of just intervals by the contributors of the Xenharmonic Wiki, under ' +
      'CC BY-NC-SA 4.0. Changed: only ratios and names were kept.',
  );
  for (const [name, href] of [
    ['Gallery of just intervals', 'https://en.xen.wiki/w/Gallery_of_just_intervals'],
    ['CC BY-NC-SA 4.0', 'https://creativecommons.org/licenses/by-nc-sa/4.0/'],
    ['Source code', 'https://github.com/calinburloiu/xenharmonic-calculator'],
  ] as const) {
    const link = page.getByRole('link', { name, exact: true });
    await link.scrollIntoViewIfNeeded();
    await expect(link).toBeInViewport({ ratio: 1 });
    await expect(link).toHaveAttribute('href', href);
    await expect(link).toHaveAttribute('target', '_blank'); // or the app is gone when the user comes back
  }
});

test('an interval is found by its name, and the text is there the next time (FROM-3, FROM-4, SET-1)', async ({
  page,
  press,
}) => {
  const dialog = page.getByRole('dialog', { name: 'Find an interval' });
  const button = page.getByRole('button', { name: 'Find by name, ratio, number or prime factor' });
  const field = page.getByRole('textbox', { name: 'Name, ratio, number or prime factor' });
  const names = namesOf('45/32');
  await page.goto('./');

  await press(button);
  await expect(field).toBeFocused();
  await expect(page.getByRole('status')).toHaveText('426 intervals');
  await page.keyboard.type(names[0]!.toUpperCase());
  await press(page.getByRole('button', { name: /^45\/32, .*, 590\.2 cents$/ }));

  await expect(dialog).toBeHidden();
  await expect(button).toBeFocused();
  await expect(page.getByRole('button', { name: 'Play 45/32, 590.2 cents' })).toBeVisible();
  await expect(page.locator('xc-interval-names').getByRole('listitem')).toHaveText(names);
  await expect(page.getByRole('link', { name: '45/32 on the Xenharmonic Wiki' })).toBeVisible();

  await page.reload();
  await press(button);
  await expect(field).toHaveValue(names[0]!.toUpperCase());
  await page.keyboard.type('zzz'); // replaces it
  await expect(page.getByRole('status')).toHaveText('No interval is named “zzz”. Try a shorter word.');

  await page.goBack();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('heading', { name: 'From Ratio' })).toBeAttached();
});

test('an integer finds numbers, prime factors and names, and a ratio can be used as it was typed (FROM-4, RAT-6)', async ({
  page,
  press,
}) => {
  const button = page.getByRole('button', { name: 'Find by name, ratio, number or prime factor' });
  const status = page.getByRole('status');
  await page.goto('./');
  await press(button);

  await page.keyboard.type('7');
  await expect(status).toHaveText('144 intervals');
  await expect(page.locator('xc-name-search-sheet h3')).toHaveText([
    '23 with 7 as numerator or denominator',
    '113 more with 7 as a prime factor',
    '8 more with “7” in a name',
  ]);
  await expect(page.getByRole('list', { name: '8 more with “7” in a name' }).getByRole('listitem')).toHaveCount(8);

  await page.keyboard.press('Backspace');
  await page.keyboard.type('27/8');
  await expect(status).toHaveText('27/8 is an octave above 27/16.');
  await expect(page.getByRole('button', { name: /^27\/16, / })).toBeVisible();
  await press(page.getByRole('button', { name: 'Use 27/8' }));
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Play 27/8, 2105.9 cents' })).toBeVisible();

  await button.focus();
  await page.keyboard.press('Enter');
  await expect(status).toHaveText('27/8 is an octave above 27/16.');
  await page.keyboard.type('41/35'); // Enter has only opened the sheet, and the text is selected
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Play 41/35, 273.9 cents' })).toBeVisible();
  await expect(button).toBeFocused();
});

for (const [width, height] of [
  [390, 844],
  [844, 390],
  [1280, 800],
] as const) {
  test(`${width}×${height}: the search is as tall with no interval as with all of them (FROM-4)`, async ({
    page,
    press,
  }) => {
    const field = page.getByRole('textbox', { name: 'Name, ratio, number or prime factor' });
    const status = page.getByRole('status');
    const heightOfSheet = () =>
      page.locator('xc-name-search-sheet section').evaluate((element: HTMLElement) => element.offsetHeight);
    await page.setViewportSize({ width, height });
    await page.goto('./');
    await press(page.getByRole('button', { name: 'Find by name, ratio, number or prime factor' }));
    await expect(status).toHaveText('426 intervals');
    const full = await heightOfSheet();

    await field.fill(namesOf('45/32')[0]!);
    await expect(status).toHaveText(/^\d intervals?$/);
    expect(await heightOfSheet()).toBe(full);

    await field.fill('zzz');
    await expect(status).toHaveText(/^No interval/);
    expect(await heightOfSheet()).toBe(full);
  });
}

for (const [width, height] of [
  [320, 640],
  [844, 390],
  [1280, 800],
] as const) {
  test(`${width}×${height}, larger text: the focus ring is around a row of the search (FROM-4, GEN-1)`, async ({
    page,
    press,
    browserName,
  }) => {
    const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'; // by default, Tab skips buttons in Safari
    const rows = page.locator('xc-name-search-sheet li button');
    const list = page.locator('xc-name-search-sheet .list');
    const focused = page.locator('xc-name-search-sheet li button:focus-visible');
    /** How far the ring stays away from what is in the row, and from the edges of the list, which cut it off. */
    const roomOfRing = () =>
      focused.evaluate((row) => {
        const { outlineOffset, outlineWidth } = getComputedStyle(row);
        const [inner, outer] = [parseFloat(outlineOffset), parseFloat(outlineOffset) + parseFloat(outlineWidth)];
        const ring = row.getBoundingClientRect();
        const list = row.closest('.list')!;
        const { left, top } = list.getBoundingClientRect();
        const contents = [...row.children].map((child) => child.getBoundingClientRect());
        return {
          content: inner + Math.min(...contents.flatMap((c) => [c.left - ring.left, ring.right - c.right])),
          left: ring.left - outer - left,
          right: left + list.clientWidth - ring.right - outer,
          top: ring.top - outer - top,
          bottom: top + list.clientHeight - ring.bottom - outer,
        };
      });
    const expectWholeRing = async () => {
      const cutOff = async () => Object.entries(await roomOfRing()).filter(([, room]) => room < -0.5);
      await expect.poll(cutOff).toEqual([]);
    };
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => {
      const settings = { unit: { kind: 'edo', edo: 31 }, recentEdos: [31] }; // sizes on two lines
      localStorage.setItem('xenharmonic-calculator/state', JSON.stringify({ version: 1, settings }));
    });
    await page.goto('./');
    await page.addStyleTag({ content: 'html { font-size: 135% }' });
    await press(page.getByRole('button', { name: 'Find by name, ratio, number or prime factor' }));
    await expect(rows).toHaveCount(426);

    await page.keyboard.press(tab);
    if ((await focused.count()) === 0) {
      // Firefox stops at the list, too. The sheet would cut off a ring outside it
      const outerEdge = await list.evaluate((element) => {
        const { outlineOffset, outlineWidth } = getComputedStyle(element);
        return parseFloat(outlineOffset) + parseFloat(outlineWidth);
      });
      expect(outerEdge).toBeLessThanOrEqual(0);
      await page.keyboard.press(tab);
    }
    await expect(rows.first()).toBeFocused();
    await expectWholeRing();
    for (const [key, count] of [
      [tab, 12], // past the lower edge of the list, and back past the upper one
      [`Shift+${tab}`, 12],
    ] as const) {
      for (let i = 0; i < count; i++) {
        await page.keyboard.press(key);
        await expectWholeRing();
      }
    }
    await expect(rows.first()).toBeFocused();
    await rows.last().focus();
    await expectWholeRing();
    await fontsLoaded(page);
    expect(await list.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);
  });
}
