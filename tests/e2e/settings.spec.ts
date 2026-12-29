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
import { expect, isVisibleAbove, openKeyboard, storeState, test } from './fixtures.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const radio = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });
const field = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
const FIFTH = 'Play 3/2, 702.0 cents';

/** Returns a function that waits for two notes: the frequency of each, and when it starts, in s after the first one. */
async function recordNotes(page: Page): Promise<() => Promise<(readonly [frequency: number, start: number])[]>> {
  await page.addInitScript(() => {
    const notes: [number, number][] = [];
    // eslint-disable-next-line @typescript-eslint/unbound-method -- it is called with the node
    const { start } = OscillatorNode.prototype;
    OscillatorNode.prototype.start = function (when = 0) {
      notes.push([this.frequency.value, when]);
      start.call(this, when);
    };
    Object.assign(window, { notes });
  });
  return async () => {
    await page.waitForFunction(() => (window as unknown as { notes: unknown[] }).notes.length === 2);
    return page.evaluate(() => {
      const notes = (window as unknown as { notes: [number, number][] }).notes.splice(0);
      return notes.map(([frequency, when]) => [
        Math.round(frequency * 100) / 100,
        Math.round((when - notes[0]![1]) * 100) / 100,
      ]);
    });
  };
}

test('the base note and the play mode are heard at once, and kept (SND-2, SND-3, SET-1)', async ({ page, press }) => {
  const heard = await recordNotes(page);
  const play = async () => {
    await press(button(page, FIFTH));
    await expect(button(page, FIFTH)).toHaveAttribute('aria-pressed', 'true');
    const notes = await heard();
    await press(button(page, FIFTH));
    return notes;
  };
  const close = async () => {
    await page.waitForTimeout(500); // on a short phone, Close is where Settings was: see DoubleClickGuard
    await press(button(page, 'Close'));
    await expect(page.getByRole('dialog')).toBeHidden();
  };
  await page.goto('./');
  expect(await play()).toEqual([
    [261.63, 0],
    [392.44, 0.6],
  ]);

  await press(button(page, 'Settings'));
  await page.getByRole('combobox', { name: 'Note' }).selectOption('A');
  await page.getByRole('combobox', { name: 'Octave' }).selectOption('3');
  await field(page, 'A4 in Hz').fill('432');
  await expect(page.getByText('A3 is 216.00 Hz.')).toBeVisible();
  await press(radio(page, 'Harmonic'));
  await close();
  const chosen = [
    [216, 0],
    [324, 0],
  ];
  expect(await play()).toEqual(chosen);

  await page.reload();
  expect(await play()).toEqual(chosen);

  await press(button(page, 'Settings'));
  await expect(radio(page, 'Harmonic')).toBeChecked();
  await press(radio(page, 'Frequency'));
  await field(page, 'Frequency in Hz').fill('100');
  await field(page, 'Frequency in Hz').fill('10000');
  await expect(page.getByRole('alert')).toHaveText('Enter 20 to 5000 Hz.');
  await close();
  expect(await play()).toEqual([
    [100, 0],
    [150, 0],
  ]);
});

test('whoever used the app before the play mode could be chosen gets Melodic, and loses nothing (SND-2, SET-1)', async ({
  page,
  press,
}) => {
  await storeState(page, {
    version: 1,
    settings: { unit: { kind: 'edo', edo: 53 }, recentEdos: [53, 5], playMode: 'together' },
    chord: { ratios: [{ numerator: '7', denominator: '4' }] },
  });
  await page.goto('./#/chord');

  await expect(button(page, 'Interval size unit: 53-EDO')).toBeVisible();
  await expect(button(page, '7/4')).toBeVisible();
  await press(button(page, 'Settings'));
  await expect(radio(page, 'Melodic')).toBeChecked();
});

for (const [where, width, height, reported, hasRoomForLabel] of [
  // The heights that were measured on an iPhone: docs/architecture/ui.md
  ['app', 390, 844, 474, true],
  ['Safari', 390, 699, 395, true],
  ['app, on its side', 844, 390, 151, true],
  ['Safari, on its side', 844, 326, 87, false],
  ['small phone on its side', 568, 320, 120, true],
] as const) {
  for (const [kind, name, error] of [
    ['Note', 'A4 in Hz', 'Enter 200 to 1000 Hz.'],
    ['Frequency', 'Frequency in Hz', 'Enter 20 to 5000 Hz.'],
  ] as const) {
    test(`${where}: ${name} stays visible above the keyboard, with its label and its error (PLT-5)`, async ({
      page,
      press,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto('./');
      await press(button(page, 'Settings'));
      await press(radio(page, kind));
      const label = page.getByText(name, { exact: true });
      await field(page, name).focus();
      await openKeyboard(page, reported);

      await expect.poll(() => isVisibleAbove(field(page, name), reported)).toBe(true);
      await expect.poll(() => isVisibleAbove(label, reported)).toBe(true);

      await field(page, name).fill('9');
      await expect(page.getByRole('alert')).toHaveText(error);
      await expect.poll(() => isVisibleAbove(field(page, name), reported)).toBe(true);
      await expect.poll(() => isVisibleAbove(page.getByRole('alert'), reported)).toBe(true);
      if (hasRoomForLabel) {
        await expect.poll(() => isVisibleAbove(label, reported)).toBe(true);
      }
    });
  }
}
