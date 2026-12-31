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

import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { DEFAULT_SEARCH, SEARCH_PRIMES, type SearchSettings } from '../core/approximation.ts';
import './xc-search-settings.ts';
import type { XcSearchSettingsChange } from './xc-search-settings.ts';

afterEach(() => document.body.replaceChildren());

/** Shows a panel that gets the values it asks for, as in the app. */
async function show(changed: Partial<SearchSettings> = {}) {
  const panel = Object.assign(document.createElement('xc-search-settings'), {
    value: { ...DEFAULT_SEARCH, ...changed },
  });
  const onChange = vi.fn((event: Event) => {
    panel.value = (event as XcSearchSettingsChange).detail.value;
  });
  panel.addEventListener('xc-change', onChange);
  document.body.append(panel);
  await panel.updateComplete;
  return { panel, onChange };
}

const tolerance = () => page.getByRole('textbox', { name: 'Tolerance ±¢', exact: true });
const maximum = () => page.getByRole('textbox', { name: 'Maximum number', exact: true });
const button = (name: string) => page.getByRole('button', { name, exact: true });
const radio = (name: string) => page.getByRole('radio', { name, exact: true });
const press = (locator: ReturnType<typeof button>) => (locator.element() as HTMLElement).click();
const primes = () => page.getByRole('group', { name: 'Primes allowed as factors' }).getByRole('button').elements();
const allowed = () => primes().flatMap((prime) => (prime.ariaPressed === 'true' ? [Number(prime.textContent)] : []));
const errors = () =>
  page
    .getByRole('alert')
    .elements()
    .map((alert) => alert.textContent);

describe('xc-search-settings (TO-4)', () => {
  it('shows the settings', async () => {
    await show({ tolerance: 12.5, primes: [3, 5, 37], maximum: 1000, sort: 'closest' });

    await expect.element(tolerance()).toHaveValue('12.5');
    await expect.element(tolerance()).toHaveAttribute('inputmode', 'decimal');
    await expect.element(maximum()).toHaveValue('1000');
    await expect.element(maximum()).toHaveAttribute('inputmode', 'numeric');
    expect(primes().map((prime) => Number(prime.textContent))).toEqual(SEARCH_PRIMES);
    expect(allowed()).toEqual([3, 5, 37]);
    await expect.element(page.getByRole('radiogroup', { name: 'Sort' })).toBeVisible();
    await expect.element(radio('Closest first')).toBeChecked();
    expect(errors()).toEqual([]);
  });

  it('changes the tolerance and the maximum with every character, and keeps the text as it is typed', async () => {
    const { panel } = await show();

    for (const [text, value] of [
      ['16.', 16],
      ['16.0', 16],
      ['16.05', 16.05],
      ['7,5', 7.5],
    ] as const) {
      await tolerance().fill(text);
      expect(panel.value.tolerance).toBe(value);
      await panel.updateComplete;
      await expect.element(tolerance()).toHaveValue(text);
    }
    await maximum().fill('0200');

    await expect.element(maximum()).toHaveValue('0200');
    expect(panel.value).toEqual({ ...DEFAULT_SEARCH, tolerance: 7.5, maximum: 200 });
  });

  it('asks for no change if the number is the same, because that would be a new search', async () => {
    const { onChange } = await show();

    await tolerance().fill('16.0');
    await maximum().fill('0128');

    expect(onChange).not.toHaveBeenCalled();
  });

  it.each([
    [tolerance, ['', '0', '0.09', '100.1', '1x'], 'Enter 0.1 to 100 cents.'],
    [maximum, ['', '1', '10001', '12.5', '1x'], 'Enter 2 to 10000.'],
  ])('says what is wrong, and keeps the last valid number', async (field, texts, error) => {
    const { panel, onChange } = await show();

    for (const text of texts) {
      await field().fill(text);
      await expect.element(field()).toHaveAccessibleDescription(error);
      await expect.element(field()).toHaveValue(text);
      expect(errors()).toEqual([error]);
    }
    expect(onChange).not.toHaveBeenCalled();
    expect(panel.value).toEqual(DEFAULT_SEARCH);

    await field().fill('50');
    await expect.poll(errors).toEqual([]);
    expect(onChange).toHaveBeenCalledOnce();
  });

  it('tells while a wrong number is only here, so that no update reloads the page', async () => {
    const { panel } = await show();
    const unsaved = () => panel.shadowRoot!.querySelectorAll('[data-unsaved]').length;
    expect(unsaved()).toBe(0);

    await maximum().fill('1');
    await expect.poll(unsaved).toBe(1);

    await maximum().fill('12');
    await expect.poll(unsaved).toBe(0);
  });

  it.each([
    ['0.1', '2'],
    ['100', '10000'],
  ])('accepts the limits: %s and %s', async (smallest, largest) => {
    const { panel } = await show();

    await tolerance().fill(smallest);
    await maximum().fill(largest);

    expect(panel.value).toMatchObject({ tolerance: Number(smallest), maximum: Number(largest) });
    expect(errors()).toEqual([]);
  });

  it('keeps a wrong text while another setting changes', async () => {
    const { panel } = await show();
    await tolerance().fill('500');

    press(button('17'));
    await panel.updateComplete;

    await expect.element(tolerance()).toHaveValue('500');
    expect(errors()).toEqual(['Enter 0.1 to 100 cents.']);
    expect(panel.value.tolerance).toBe(16);
  });

  it('replaces a text only if its number changes from outside to another one', async () => {
    const { panel } = await show();
    await tolerance().fill('20.0');
    await maximum().fill('1');

    panel.value = { ...DEFAULT_SEARCH, tolerance: 20 };
    await panel.updateComplete;
    await expect.element(tolerance()).toHaveValue('20.0');
    await expect.element(maximum()).toHaveValue('1');

    panel.value = { ...DEFAULT_SEARCH, tolerance: 30, maximum: 300 };
    await panel.updateComplete;
    await expect.element(tolerance()).toHaveValue('30');
    await expect.element(maximum()).toHaveValue('300');
    expect(errors()).toEqual([]);
  });

  it('turns primes on and off, and keeps them ascending', async () => {
    const { panel } = await show({ primes: [2, 5] });

    press(button('37'));
    press(button('3'));
    expect(panel.value.primes).toEqual([2, 3, 5, 37]);
    press(button('2'));
    expect(panel.value.primes).toEqual([3, 5, 37]);

    await expect.poll(allowed).toEqual([3, 5, 37]);
  });

  it('does not turn off the last prime, which stays available to the focus (GEN-1)', async () => {
    const { panel, onChange } = await show({ primes: [3, 5] });
    expect(page.getByRole('button', { disabled: true }).elements()).toEqual([]);
    press(button('5'));
    await expect.element(button('3')).toHaveAttribute('aria-disabled', 'true');
    onChange.mockClear();

    press(button('3'));

    expect(onChange).not.toHaveBeenCalled();
    expect(panel.value.primes).toEqual([3]);
    await expect.element(button('3')).not.toHaveAttribute('disabled');
    press(button('7'));
    await expect.element(button('3')).not.toHaveAttribute('aria-disabled');
  });

  it('changes the order', async () => {
    const { panel } = await show();

    press(radio('Closest first'));

    expect(panel.value).toEqual({ ...DEFAULT_SEARCH, sort: 'closest' });
  });

  it('restores all four defaults, also those of the texts', async () => {
    const { panel } = await show({ tolerance: 20, primes: [3], maximum: 1000, sort: 'closest' });
    await tolerance().fill('20.0');
    await maximum().fill('x');

    press(button('Restore defaults'));

    expect(panel.value).toEqual(DEFAULT_SEARCH);
    await expect.element(tolerance()).toHaveValue('16');
    await expect.element(maximum()).toHaveValue('128');
    await expect.poll(errors).toEqual([]);
    expect(allowed()).toEqual(DEFAULT_SEARCH.primes);
    await expect.element(radio('Simplest first')).toBeChecked();
  });

  it('restores wrong texts even if the settings in use are the defaults, without asking for a new search', async () => {
    const { onChange } = await show();
    await tolerance().fill('0');
    await maximum().fill('');

    press(button('Restore defaults'));

    await expect.element(tolerance()).toHaveValue('16');
    await expect.element(maximum()).toHaveValue('128');
    await expect.poll(errors).toEqual([]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each([{ tolerance: 20 }, { primes: [2, 3, 5, 7, 11, 17] }, { maximum: 1000 }, { sort: 'closest' }] as const)(
    'restores the defaults if only this differs: %o',
    async (changed) => {
      const { panel, onChange } = await show(changed);

      press(button('Restore defaults'));

      expect(onChange).toHaveBeenCalledOnce();
      expect(panel.value).toEqual(DEFAULT_SEARCH);
    },
  );

  it.each([{}, { tolerance: 20 }])('says which button restores, also if nothing else changes: %o', async (changed) => {
    const { panel } = await show(changed);
    const sources: unknown[] = [];
    panel.addEventListener('xc-restore', (event) => sources.push(event.composedPath()[0]));

    press(button('17'));
    expect(sources).toEqual([]);
    press(button('Restore defaults'));

    expect(sources).toEqual([button('Restore defaults').element()]);
  });

  const mouseDown = (locator: ReturnType<typeof button>) => {
    const event = new MouseEvent('mousedown', { bubbles: true, composed: true, cancelable: true });
    locator.element().dispatchEvent(event);
    return event;
  };

  it.each([
    ['5', button],
    ['Closest first', radio],
    ['Restore defaults', button],
  ])('keeps the focus in the box when %s is tapped (PLT-5)', async (name, find) => {
    await show();
    (tolerance().element() as HTMLElement).focus();

    expect(mouseDown(find(name)).defaultPrevented).toBe(true);
  });

  it('lets the focus go from one order to the other, or its ring would stay at the wrong one (GEN-1)', async () => {
    await show();
    (radio('Simplest first').element() as HTMLElement).focus();

    expect(mouseDown(radio('Closest first')).defaultPrevented).toBe(false);
  });

  it.each([
    [264, ''],
    [264, 'x'],
    [548, 'x'],
  ])('has both boxes at the same height, also %i px wide with a longer label and the error %j', async (width, text) => {
    const { panel } = await show();
    panel.style.cssText = `width: ${width}px; font: 20px sans-serif`; // "Maximum number" breaks where it is narrow
    await maximum().fill(`128${text}`);
    await expect.poll(() => errors().length).toBe(text.length);

    const [first, second] = [tolerance(), maximum()].map((box) => box.element().getBoundingClientRect());

    expect(Math.abs(first!.top - second!.top)).toBeLessThanOrEqual(1);
    expect(first!.right).toBeLessThan(second!.left);
  });

  it.each([
    [900, 6],
    [548, 6],
    [318, 6],
    [317, 4],
    [264, 4],
    [218, 4],
    [217, 3],
    [168, 3],
    [167, 2],
  ])('has the primes in even rows: %i px wide, %i in each', async (width, count) => {
    const { panel } = await show();
    panel.style.cssText = `box-sizing: border-box; width: ${width}px; --xc-touch: 44px`;

    const boxes = primes().map((prime) => prime.getBoundingClientRect());
    const rows = [...Map.groupBy(boxes, ({ top }) => top).values()];

    expect(rows.map((row) => row.length)).toEqual(Array(12 / count).fill(count));
    const left = panel.getBoundingClientRect().left + 12;
    for (const row of rows) {
      expect(row.map((box) => box.left - left)).toEqual(row.map((_, index) => index * 50));
      expect(row.map((box) => [box.width, box.height])).toEqual(row.map(() => [44, 44]));
    }
    expect(rows[1]!.at(0)!.top - rows[0]!.at(0)!.top).toBe(50);
  });

  it('can be hidden', async () => {
    const { panel } = await show();

    panel.hidden = true;

    expect(panel.getBoundingClientRect().height).toBe(0);
  });
});
