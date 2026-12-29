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
import { expect, test } from './fixtures.ts';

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
  await expect(page.getByRole('button', { name: 'Find an interval by name' })).toBeDisabled();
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
    await expect(link).toBeInViewport({ ratio: 1 });
    await expect(link).toHaveAttribute('href', href);
    await expect(link).toHaveAttribute('target', '_blank'); // or the app is gone when the user comes back
  }
});

test('an interval is found by its name, and the text is there the next time (FROM-3, FROM-4, SET-1)', async ({
  page,
  press,
}) => {
  const dialog = page.getByRole('dialog', { name: 'Find an interval by name' });
  const button = page.getByRole('button', { name: 'Find an interval by name' });
  const field = page.getByRole('textbox', { name: 'Interval name' });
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
