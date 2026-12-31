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

import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, openFromMenu, openKeyboard, storeState, test } from './fixtures.ts';

/** What `GEN-1` asks for. Without the last one, axe skips the size of touch targets. */
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/**
 * A rule that a button with a fraction can't pass: axe reads it as two numbers, "28 27", and doesn't find them in the name
 * of the button, which has "28/27".
 */
const NAME_RULE = 'label-content-name-mismatch';

type Path = [string, string, ...string[]];

/** Where the buttons with a fraction are, from the page inwards through the shadow roots. */
const CANDIDATES: Path = ['xc-app', 'xc-to-tab', 'xc-ratio-row', '.main'];
const IN_CHORD: Path = ['xc-app', 'xc-chord-tab', 'xc-ratio-row', '.main'];
/** With their sizes. In the name of one that isn't audible, "cents," stands for "¢", and axe doesn't find the text. */
const ROWS_IN_CHORD: Path = ['xc-app', 'xc-chord-tab', 'xc-ratio-row'];
const FOUND_NAMES: Path = ['xc-app', 'xc-from-tab', 'xc-name-search-sheet', 'li button'];

const CHORD = {
  ratios: [
    { numerator: '5', denominator: '4' },
    { numerator: '3', denominator: '' },
  ],
};

const chordOf = (...ratios: readonly string[]) => ({
  ratios: ratios.map((ratio) => {
    const [numerator, denominator] = ratio.split('/');
    return { numerator, denominator };
  }),
});

type View = readonly [name: string, hash: string, state: object, text: string, withFraction?: Path];

/**
 * The states of the tabs to scan: what is scanned, the hash, the part of the stored state that brings it about, and a
 * text that only this state has. Without the text, a mistake in the others would scan another state unnoticed. The last
 * one is for its buttons with a fraction.
 */
const VIEWS: readonly View[] = [
  ['From Ratio', '#/from', { from: { ratio: { numerator: '45', denominator: '32' } } }, '45 = 3 to the power of 2 · 5'],
  ['From Ratio, invalid', '#/from', { from: { ratio: { numerator: '45', denominator: '' } } }, 'Enter a number.'],
  ['To Ratio', '#/to', {}, '10 ratios near 400 cents', CANDIDATES],
  ['To Ratio, from a ratio', '#/to', { to: { kind: 'ratio' } }, '9 simpler ratios near 729/512', CANDIDATES],
  ['To Ratio, invalid', '#/to', { to: { kind: 'edo', steps: '311' } }, 'Enter 0 to 310 steps.'],
  [
    'To Ratio, none',
    '#/to',
    { to: { kind: 'ratio', ratio: { numerator: '1', denominator: '1' } } },
    '1/1 is the simplest ratio.',
  ],
  ['Operations', '#/operations', {}, '15/8'],
  [
    'Operations, normalized',
    '#/operations',
    { operations: { second: { numerator: '3', denominator: '2' }, normalize: true } },
    '9/4 moved down 1 octave.',
  ],
  ['Operations, power', '#/operations', { operations: { operation: 'power', exponent: '6' } }, '729/64'],
  [
    'Operations, invalid',
    '#/operations',
    { operations: { operation: 'power', exponent: '1000' } },
    'Complete the exponent.',
  ],
  ['Chord, empty', '#/chord', {}, 'Add ratios to build a chord. For a major triad, add 5/4 and 3/2.'],
  ['Chord', '#/chord', { chord: CHORD }, '?', IN_CHORD],
  [
    'Chord, with its chord ratio',
    '#/chord',
    { chord: chordOf('5/6', '5/4', '3/2') },
    '10 to 12 to 15 to 18, 1/1 is 12',
    IN_CHORD,
  ],
  ['Chord, too high', '#/chord', { chord: chordOf('999/1') }, 'Some notes are too high to play.', ROWS_IN_CHORD],
  ['Chord, full', '#/chord', { chord: { ratios: Array(32).fill(CHORD.ratios[0]) } }, '32 ratios is the most', IN_CHORD],
];

/** What to scan: the name of a sheet and of its button in From Ratio, a text to search, its buttons with a fraction. */
const SHEETS: readonly (readonly [name: string, opener: string, search?: string, withFraction?: Path])[] = [
  ['Find an interval', 'Find by name, ratio, number or prime factor', '', FOUND_NAMES],
  ['Find an interval', 'Find by name, ratio, number or prime factor', '7', FOUND_NAMES],
  ['Find an interval', 'Find by name, ratio, number or prime factor', '6/4', FOUND_NAMES],
];

/** `withFraction` are the buttons that `NAME_RULE` leaves out. It needs a scan of its own: `exclude` is for all rules. */
async function expectNoViolations(page: Page, withFraction?: Path): Promise<void> {
  const all = new AxeBuilder({ page }).withTags(TAGS);
  const { violations, passes } = await (withFraction ? all.disableRules(NAME_RULE) : all).analyze();
  expect(violations).toEqual([]);
  expect(passes.map(({ id }) => id)).toEqual(expect.arrayContaining(['color-contrast', 'target-size']));
  if (withFraction) {
    await expect(page.locator(withFraction.join(' ')).first()).toBeAttached(); // or it would exclude nothing
    const names = new AxeBuilder({ page }).withRules(NAME_RULE).exclude({ fromShadowDom: withFraction });
    const scan = await names.analyze();
    expect(scan.violations).toEqual([]);
    expect(scan.passes.map(({ id }) => id)).toEqual([NAME_RULE]);
  }
}

for (const [name, opener, search = '', withFraction] of SHEETS) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`the sheet "${name}"${search && `, ${search}`}, ${colorScheme}: axe finds nothing (GEN-1, GEN-2)`, async ({
      page,
      press,
    }) => {
      await page.emulateMedia({ colorScheme });
      await storeState(page, { from: { nameSearch: search } });
      await page.goto('./');
      await press(page.getByRole('button', { name: opener }));
      await expect(page.getByRole('dialog', { name })).toBeVisible();

      await expectNoViolations(page, withFraction);
    });
  }
}

for (const name of ['Settings', 'Help', 'About', 'Credits and licenses'] as const) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`the menu and its sheet "${name}", ${colorScheme}: axe finds nothing (GEN-1, GEN-2)`, async ({
      page,
      press,
    }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto('./');
      await press(page.getByRole('button', { name: 'Menu', exact: true }));
      await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
      await expectNoViolations(page);

      await press(page.getByRole('button', { name, exact: true }));
      await expect(page.getByRole('dialog', { name })).toBeVisible();
      await expectNoViolations(page);
    });
  }
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the settings with wrong values, ${colorScheme}: axe finds nothing (GEN-1, GEN-2)`, async ({ page, press }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('./');
    await openFromMenu(page, press, 'Settings');
    await page.getByRole('textbox', { name: 'A4 in Hz' }).fill('9');
    await expect(page.getByRole('alert')).toHaveText('Enter 200 to 1000 Hz.');
    await expectNoViolations(page);

    await press(page.getByRole('radio', { name: 'Frequency' }));
    await page.getByRole('textbox', { name: 'Frequency in Hz' }).fill('9');
    await expect(page.getByRole('alert')).toHaveText('Enter 20 to 5000 Hz.');
    await expectNoViolations(page);
  });
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`an open candidate, ${colorScheme}: axe finds nothing (GEN-1, GEN-2)`, async ({ page, press }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('./#/to');
    await press(page.getByRole('button', { name: '5/4, error −13.7 cents' }));
    await expect(page.getByRole('button', { name: 'Copy 5/4' })).toBeVisible();

    await expectNoViolations(page, CANDIDATES);
  });
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the search settings, ${colorScheme}: axe finds nothing (GEN-1, GEN-2)`, async ({ page, press }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('./#/to');
    await press(page.getByRole('button', { name: 'Search settings' }));
    await expect(page.getByRole('button', { name: 'Restore defaults' })).toBeVisible();
    await expectNoViolations(page, CANDIDATES);

    await page.getByRole('textbox', { name: 'Tolerance ±¢' }).fill('0');
    await expect(page.getByRole('alert')).toHaveText('Enter 0.1 to 100 cents.');
    await expectNoViolations(page, CANDIDATES);
  });
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`an open and a removed ratio of a chord, ${colorScheme}: axe finds nothing (GEN-1, GEN-2)`, async ({
    page,
    press,
  }) => {
    await storeState(page, { chord: CHORD });
    await page.emulateMedia({ colorScheme });
    await page.goto('./#/chord');
    await press(page.getByRole('button', { name: '3/?, unfinished' }));
    await expect(page.getByRole('alert')).toHaveText('Enter a number.');
    await expectNoViolations(page, IN_CHORD);

    await press(page.getByRole('button', { name: 'Remove from chord' }));
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
    await expectNoViolations(page, IN_CHORD);
  });
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`a chord that plays, and its line while typing, ${colorScheme}: axe finds nothing (GEN-1, GEN-2)`, async ({
    page,
    press,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await storeState(page, { chord: chordOf(...Array.from({ length: 32 }, (_, i) => `${i + 33}/32`)) });
    await page.emulateMedia({ colorScheme });
    await page.goto('./#/chord');
    await press(page.getByRole('button', { name: 'Melodic', exact: true }).last());
    await expectNoViolations(page, IN_CHORD);

    await openKeyboard(page, 474);
    await expect(page.getByRole('button', { name: 'Play chord' })).toHaveAttribute('aria-pressed', 'true');
    await expectNoViolations(page, IN_CHORD);
  });
}

for (const [name, hash, state, text, withFraction] of VIEWS) {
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

      await expectNoViolations(page, withFraction);
    });
  }
}
