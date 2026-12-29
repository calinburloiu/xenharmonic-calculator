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

import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { provideContexts } from '../../tests/support/contexts.ts';
import { INITIAL_STATE, type AppState } from '../core/state/app-state.ts';
import './xc-operations-tab.ts';
import type { XcOperationsTabChange } from './xc-operations-tab.ts';

type Operations = AppState['operations'];

afterEach(() => document.body.replaceChildren());

/** Shows a tab that gets the values it asks for, as in the app. */
async function show(changed: Partial<Operations> = {}) {
  const parent = document.createElement('div');
  const contexts = provideContexts(parent);
  const value: Operations = { ...INITIAL_STATE.operations, ...changed };
  const tab = Object.assign(document.createElement('xc-operations-tab'), { value });
  parent.addEventListener('xc-change', (event) => {
    tab.value = (event as XcOperationsTabChange).detail.value;
  });
  document.body.append(parent);
  parent.append(tab);
  await tab.updateComplete;
  return { ...contexts, tab };
}

const group = (name: string) => page.getByRole('group', { name, exact: true });
const button = (name: string) => page.getByRole('button', { name, exact: true });
const press = (locator: ReturnType<typeof group>) => (locator.element() as HTMLElement).click();
const choose = (name: RegExp) => press(page.getByRole('radio', { name }));
const result = () => group('Result').getByRole('button', { name: /^Play/ });
const exponent = () => page.getByRole('textbox', { name: 'Exponent' });

describe('xc-operations-tab', () => {
  it('has two ratios with the operation between them, and the result (OPS-1, OPS-3)', async () => {
    await show();

    await expect.element(group('First ratio').getByRole('button', { name: 'Play 3/2, 702.0 cents' })).toBeVisible();
    await expect.element(group('Second ratio').getByRole('button', { name: 'Play 5/4, 386.3 cents' })).toBeVisible();
    await expect.element(result()).toHaveAccessibleName('Play 15/8, 1088.3 cents');
    const radios = page.getByRole('radiogroup', { name: 'Operation' }).getByRole('radio').elements();
    expect(radios.map((radio) => radio.getAttribute('aria-label'))).toEqual([
      'Multiply: add the intervals',
      'Divide: subtract the intervals',
      'Power: repeat the interval',
    ]);
  });

  it('calculates with each operation, says what it does, and keeps the operands (OPS-2)', async () => {
    const { tab } = await show({ exponent: '3' });
    await expect.element(page.getByText('Multiplying adds the intervals.')).toBeVisible();

    choose(/^Divide/);
    await expect.element(result()).toHaveAccessibleName('Play 6/5, 315.6 cents');
    await expect.element(page.getByText('Dividing subtracts the second interval from the first.')).toBeVisible();

    choose(/^Power/);
    await expect.element(result()).toHaveAccessibleName('Play 27/8, 2105.9 cents');
    await expect.element(page.getByText('A power repeats the interval, downward if negative.')).toBeVisible();
    await expect.element(exponent()).toHaveValue('3');
    expect(group('Second ratio').elements()).toEqual([]);

    choose(/^Multiply/);
    await expect.element(result()).toHaveAccessibleName('Play 15/8, 1088.3 cents');
    expect(tab.value).toEqual({ ...INITIAL_STATE.operations, exponent: '3' });
  });

  it('changes each operand', async () => {
    const { tab } = await show();

    await group('First ratio').getByRole('textbox', { name: 'Numerator' }).fill('7');
    await group('Second ratio').getByRole('textbox', { name: 'Denominator' }).fill('3');

    expect(tab.value).toEqual({
      ...INITIAL_STATE.operations,
      first: { numerator: '7', denominator: '2' },
      second: { numerator: '5', denominator: '3' },
    });
    await expect.element(result()).toHaveAccessibleName(/^Play 35\/6,/);
  });

  it('changes the exponent, also its sign, up to its limits (OPS-2)', async () => {
    const { tab } = await show({ operation: 'power', exponent: '998' });

    press(button('Increase exponent'));
    await expect.element(exponent()).toHaveValue('999');
    await expect.element(button('Increase exponent')).toHaveAttribute('aria-disabled', 'true');
    press(button('Change sign'));

    await expect.element(exponent()).toHaveValue('\u2212999');
    await expect.element(button('Decrease exponent')).toHaveAttribute('aria-disabled', 'true');
    expect(tab.value.exponent).toBe('\u2212999');
  });

  it.each([
    ['', 'Enter a number.'],
    ['\u2212', 'Enter a number.'],
    ['2a', 'Use digits only.'],
    ['1000', 'Use \u2212999 to 999.'],
  ])('says what is wrong with the exponent "%s"', async (text, error) => {
    await show({ operation: 'power', exponent: text });

    await expect.element(group('Exponent').getByRole('alert')).toHaveTextContent(error);
    await expect.element(exponent()).toHaveAccessibleDescription(error);
    await expect.element(page.getByText('Complete the exponent.')).toBeVisible();
  });

  it.each([
    [{ first: { numerator: '', denominator: '2' } }, 'Complete the first ratio.'],
    [{ second: { numerator: '5', denominator: '0' } }, 'Complete the second ratio.'],
  ])('has no result for an operand that is not valid (RAT-4)', async (changed, text) => {
    await show(changed);

    await expect.element(group('Result').getByText(text)).toBeVisible();
    expect(result().elements()).toEqual([]);
  });

  it.each([
    ['First ratio', ['Send to From Ratio', 'Send to To Ratio', 'Send to Chord']],
    ['Second ratio', ['Send to From Ratio', 'Send to To Ratio', 'Send to Chord']],
    ['Result', ['Send to From Ratio', 'Send to To Ratio', 'Send to Operations', 'Send to Chord']],
  ])('offers where the %s can be sent to (RAT-7)', async (name, targets) => {
    await show();

    const menuButton = group(name).getByRole('button', { name: 'Ratio menu' });
    await expect.element(menuButton).toBeVisible();
    press(menuButton);

    await expect.element(page.getByRole('dialog')).toBeVisible();
    const items = page
      .getByRole('button', { name: /^Send to/ })
      .elements()
      .filter((item) => item.checkVisibility()); // in WebKit, the locator also finds those of the closed menus
    expect(items.map((item) => item.getAttribute('aria-label'))).toEqual(targets);
  });

  it('leaves out what the operation does while the keyboard is open', async () => {
    const { openKeyboard } = await show();
    const text = page.getByText('Multiplying adds the intervals.');
    await expect.element(text).toBeVisible();

    openKeyboard();

    await expect.element(text).not.toBeInTheDocument();
    await expect.element(result()).toBeVisible();
  });
});
