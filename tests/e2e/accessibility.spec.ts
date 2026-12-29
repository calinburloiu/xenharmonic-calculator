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

import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';

/** What `GEN-1` asks for. Without the last one, axe skips the size of touch targets. */
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/**
 * The states of the tabs to scan: what is scanned, the hash, the part of the stored state that brings it about, and a
 * text that only this state has. Without the text, a mistake in the others would scan another state unnoticed.
 */
const VIEWS: readonly (readonly [name: string, hash: string, state: object, text: string])[] = [
  ['From Ratio', '#/from', { from: { ratio: { numerator: '45', denominator: '32' } } }, '45 = 3 to the power of 2 · 5'],
  ['From Ratio, invalid', '#/from', { from: { ratio: { numerator: '45', denominator: '' } } }, 'Enter a number.'],
  ['To Ratio', '#/to', {}, '10 ratios near 400 cents'],
  ['To Ratio, from a ratio', '#/to', { to: { kind: 'ratio' } }, '9 simpler ratios near 729/512'],
  ['To Ratio, invalid', '#/to', { to: { kind: 'edo', steps: '311' } }, 'Enter 0 to 310 steps.'],
  [
    'To Ratio, none',
    '#/to',
    { to: { kind: 'ratio', ratio: { numerator: '1', denominator: '1' } } },
    '1/1 is the simplest ratio.',
  ],
  ['Operations', '#/operations', {}, '15/8'],
  ['Operations, power', '#/operations', { operations: { operation: 'power', exponent: '6' } }, '729/64'],
  [
    'Operations, invalid',
    '#/operations',
    { operations: { operation: 'power', exponent: '1000' } },
    'Complete the exponent.',
  ],
];

/**
 * A rule that rows with a fraction can't pass: axe reads it as two numbers, "28 27", and doesn't find them in the name of
 * the row, which has "28/27".
 */
const WITH_FRACTIONS = ['label-content-name-mismatch'];

/** The sheets to scan: the name of each, which its button in From Ratio has, too, and the rules that it can't pass. */
const SHEETS: readonly (readonly [name: string, withoutRules: string[]])[] = [
  ['Settings', []],
  ['Find an interval by name', WITH_FRACTIONS],
];

async function expectNoViolations(page: Page, withoutRules: string[] = []): Promise<void> {
  const { violations, passes } = await new AxeBuilder({ page }).withTags(TAGS).disableRules(withoutRules).analyze();
  expect(violations).toEqual([]);
  expect(passes.map(({ id }) => id)).toEqual(expect.arrayContaining(['color-contrast', 'target-size']));
}

for (const [name, withoutRules] of SHEETS) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`the sheet "${name}", ${colorScheme}: axe finds nothing (GEN-1, GEN-2)`, async ({ page, press }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto('./');
      await press(page.getByRole('button', { name }));
      await expect(page.getByRole('dialog', { name })).toBeVisible();

      await expectNoViolations(page, withoutRules);
    });
  }
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`an open candidate, ${colorScheme}: axe finds nothing (GEN-1, GEN-2)`, async ({ page, press }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('./#/to');
    await press(page.getByRole('button', { name: '5/4, error −13.7 cents' }));
    await expect(page.getByRole('button', { name: 'Copy 5/4' })).toBeVisible();

    await expectNoViolations(page, WITH_FRACTIONS);
  });
}

for (const [name, hash, state, text] of VIEWS) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`${name}, ${colorScheme}: axe finds nothing (GEN-1, GEN-2)`, async ({ page }) => {
      await page.addInitScript(
        (json) => {
          localStorage.setItem('xenharmonic-calculator/state', json);
        },
        JSON.stringify({ version: 1, ...state }),
      );
      await page.emulateMedia({ colorScheme });
      await page.goto(`./${hash}`);
      await expect(page.getByText(text, { exact: true }).first()).toBeAttached(); // it may be there twice, or only spoken
      await expect(page).toHaveURL((url) => url.hash === hash); // the app replaces an unknown hash

      await expectNoViolations(page, hash === '#/to' ? WITH_FRACTIONS : []);
    });
  }
}
