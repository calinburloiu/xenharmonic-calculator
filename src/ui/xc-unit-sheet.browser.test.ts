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

import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { INITIAL_STATE, type Settings } from '../core/state/app-state.ts';
import type { XcUnitSheetChange } from './xc-unit-sheet.ts';
import './xc-unit-sheet.ts';

afterEach(() => document.body.replaceChildren());

const ERROR = 'Enter a whole number from 1 to 9999.';

async function open(settings: Partial<Settings> = {}) {
  const sheet = document.createElement('xc-unit-sheet');
  sheet.settings = { ...INITIAL_STATE.settings, ...settings };
  document.body.append(sheet);
  await sheet.updateComplete;
  const onChange = vi.fn((event: Event) => (event as XcUnitSheetChange).detail.value);
  document.body.addEventListener('xc-change', onChange);
  onTestFinished(() => document.body.removeEventListener('xc-change', onChange));
  sheet.show(document.body);
  await expect.element(dialog()).toBeVisible();
  return { sheet, onChange };
}

const dialog = () => page.getByRole('dialog', { name: 'Show interval sizes in' });
const field = () => page.getByRole('textbox', { name: 'Another EDO' });
const button = (name: string) => page.getByRole('button', { name, exact: true });
const press = (name: string) => (button(name).element() as HTMLElement).click();
const units = () =>
  page
    .getByRole('list', { name: 'Unit' })
    .getByRole('button')
    .elements()
    .map((unit) => unit.getAttribute('aria-label'));

describe('xc-unit-sheet (UNIT-1)', () => {
  it('offers cents and the recent EDOs in ascending order, each with an example', async () => {
    await open({ recentEdos: [72, 12, 31] });

    expect(units()).toEqual([
      'Cents, 3/2 is 702.0 cents',
      '12-EDO, 3/2 is 7 steps of 12-EDO, +2.0 cents',
      '31-EDO, 3/2 is 18 steps of 31-EDO, +5.2 cents',
      '72-EDO, 3/2 is 42 steps of 72-EDO, +2.0 cents',
    ]);
    await expect.element(page.getByText('3/2 is 18\\31 +5.2¢')).toBeVisible();
  });

  it.each([
    [{ kind: 'cents' }, 'Cents, 3/2 is 702.0 cents'],
    [{ kind: 'edo', edo: 31 }, '31-EDO, 3/2 is 18 steps of 31-EDO, +5.2 cents'],
  ] as const)('marks the chosen unit: %o', async (unit, name) => {
    await open({ unit });

    await expect.element(button(name)).toHaveAttribute('aria-pressed', 'true');
    expect(page.getByRole('button', { pressed: true }).elements()).toHaveLength(1);
  });

  it('changes to cents and closes', async () => {
    const { sheet, onChange } = await open({ unit: { kind: 'edo', edo: 31 }, recentEdos: [31, 12] });

    press('Cents, 3/2 is 702.0 cents');

    expect(onChange).toHaveReturnedWith({ ...sheet.settings, unit: { kind: 'cents' } });
    await expect.element(dialog()).not.toBeInTheDocument();
  });

  it('changes to a recent EDO, which becomes the most recent one, and closes (UNIT-3)', async () => {
    const { sheet, onChange } = await open({ recentEdos: [12, 31, 72] });

    press('31-EDO, 3/2 is 18 steps of 31-EDO, +5.2 cents');

    expect(onChange).toHaveReturnedWith({
      ...sheet.settings,
      unit: { kind: 'edo', edo: 31 },
      recentEdos: [31, 12, 72],
    });
    await expect.element(dialog()).not.toBeInTheDocument();
  });
});

describe('another EDO (UNIT-3)', () => {
  it('comes before the list, for the eye and in the document', async () => {
    await open();

    const use = button('Use EDO').element();
    const list = page.getByRole('list', { name: 'Unit' }).element();
    expect(use.getBoundingClientRect().bottom).toBeLessThanOrEqual(list.getBoundingClientRect().top);
    expect(use.compareDocumentPosition(list)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it.each([
    ['', 'Use EDO'],
    ['53', 'Use 53-EDO'],
    ['053', 'Use 53-EDO'],
    ['9999', 'Use 9999-EDO'],
    ['10000', 'Use EDO'],
    ['5.5', 'Use EDO'],
  ])('is named on the button, if it is an EDO: "%s"', async (text, name) => {
    const { onChange } = await open();

    await field().fill(text);

    await expect.element(button(name)).toBeVisible();
    await expect.element(field()).toHaveValue(text);
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each<[string, () => void | Promise<void>]>([
    ['the button', () => press('Use 53-EDO')],
    ['Enter', () => userEvent.keyboard('{Enter}')],
  ])('is used with %s, replaces the least recently used one, and closes the sheet', async (_, use) => {
    const { sheet, onChange } = await open({ recentEdos: [31, 19, 72, 12, 22, 5, 7, 41, 9999, 1] });
    await field().fill('53');
    await expect.element(button('Use 53-EDO')).toBeVisible();

    await use();

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveReturnedWith({
      ...sheet.settings,
      unit: { kind: 'edo', edo: 53 },
      recentEdos: [53, 31, 19, 72, 12, 22, 5, 7, 41, 9999],
    });
    await expect.element(dialog()).not.toBeInTheDocument();
  });

  it.each(['', '0', '10000', '-5', '5.5', 'x'])('is refused on use: "%s"', async (text) => {
    const { onChange } = await open();
    await field().fill(text);
    await expect.element(page.getByRole('alert')).not.toBeInTheDocument();

    press('Use EDO');

    await expect.element(page.getByRole('alert')).toHaveTextContent(ERROR);
    await expect.element(dialog()).toBeVisible();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('has no error any more after typing', async () => {
    await open();
    press('Use EDO');
    await expect.element(page.getByRole('alert')).toBeInTheDocument();

    await field().fill('5');

    await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
  });

  it('is empty and without an error when the sheet is shown again', async () => {
    const { sheet } = await open();
    await field().fill('x');
    press('Use EDO');
    await expect.element(page.getByRole('alert')).toBeInTheDocument();
    sheet.close();
    await expect.element(dialog()).not.toBeInTheDocument();

    sheet.show(document.body);

    await expect.element(field()).toHaveValue('');
    await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
  });
});
