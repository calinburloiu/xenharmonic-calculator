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
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';

const DATA = join(import.meta.dirname, '../../data/xen-wiki/interval-names.json');
const BUILD = join(import.meta.dirname, '../../dist/web');
const NAMES_FILE = /\/xenharmonic-calculator\/assets\/interval-names-[^/]+\.json$/;

/** How many intervals the app can find by name. No tab shows names yet. */
function countNamedIntervals(page: Page): Promise<number | undefined> {
  return page.evaluate(() => document.querySelector('xc-app')?.services.names?.search('').length);
}

test('the app loads the names from a file of their own (NAME-1, NAME-5)', async ({ page }) => {
  const response = page.waitForResponse(NAMES_FILE);
  await page.goto('./');

  expect(await (await response).text()).toBe(readFileSync(DATA, 'utf8')); // with the credits
  await expect(page.getByRole('heading', { name: 'From Ratio' })).toBeVisible();
  expect(await countNamedIntervals(page)).toBe(426);
});

test('no name is in a JavaScript bundle (NAME-5)', () => {
  const { intervals } = JSON.parse(readFileSync(DATA, 'utf8')) as { intervals: [string, boolean, string[]][] };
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
  expect(await countNamedIntervals(page)).toBeUndefined();
});
