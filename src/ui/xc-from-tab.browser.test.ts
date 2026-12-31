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
import { provideContexts } from '../../tests/support/contexts.ts';
import type { Services } from './contexts.ts';
import './xc-from-tab.ts';
import type { XcFromTabChange } from './xc-from-tab.ts';

afterEach(() => document.body.replaceChildren());

function show(numerator: string, denominator: string, services: Partial<Services> = {}) {
  const parent = document.createElement('div');
  provideContexts(parent, services);
  const value = { ratio: { numerator, denominator }, nameSearch: 'step' };
  parent.append(Object.assign(document.createElement('xc-from-tab'), { value }));
  document.body.append(parent);
  return parent;
}

describe('xc-from-tab', () => {
  it('edits the ratio and keeps the rest of its state (FROM-1)', async () => {
    const parent = show('3', '2');
    const values: unknown[] = [];
    parent.addEventListener('xc-change', (event) => values.push((event as XcFromTabChange).detail.value));

    await expect.element(page.getByRole('button', { name: 'Play 3/2, 702.0 cents' })).toBeInTheDocument();
    await page.getByRole('textbox', { name: 'Numerator' }).fill('5');

    expect(values).toEqual([{ ratio: { numerator: '5', denominator: '2' }, nameSearch: 'step' }]);
  });

  it('shows the prime factors of the ratio as typed (FROM-2)', async () => {
    show('6', '4');

    await expect.element(page.getByText('6 = 2 · 3').first()).toBeInTheDocument();
    await expect.element(page.getByText('4 = 2 to the power of 2')).toBeInTheDocument();
  });

  it('shows the names of the interval (FROM-3)', async () => {
    show('10', '4');

    await expect.element(page.getByText('An octave above 5/4:')).toBeInTheDocument();
    await expect.element(page.getByText('red step')).toBeInTheDocument();
  });

  it('offers to send the ratio to the other tabs that take one (RAT-7)', async () => {
    show('6', '4');
    await expect.element(page.getByRole('button', { name: 'Ratio menu' })).toBeInTheDocument();

    (page.getByRole('button', { name: 'Ratio menu' }).element() as HTMLElement).click();

    await expect.element(page.getByRole('button', { name: 'Send to Operations' })).toBeVisible();
    const items = page.getByRole('button', { name: /^Send to/ }).elements();
    expect(items.map((item) => item.ariaLabel)).toEqual(['Send to To Ratio', 'Send to Operations', 'Send to Chord']);
  });

  it.each([
    ['', '4'],
    ['6', '0'],
  ])('says when the results appear while the ratio is invalid: "%s"/"%s" (RAT-4)', async (n, d) => {
    show(n, d);

    const text = 'Prime factors and names appear when the ratio is valid.';
    await expect.element(page.getByText(text)).toBeInTheDocument();
    expect(page.getByRole('heading', { name: /^(Prime factors|Names)$/ }).elements()).toEqual([]);
  });

  describe('the search (FROM-4)', () => {
    const button = page.getByRole('button', { name: 'Find by name, ratio, number or prime factor' });

    async function openSearch() {
      const parent = show('6', '4');
      const onChange = vi.fn((event: Event) => (event as XcFromTabChange).detail.value);
      parent.addEventListener('xc-change', onChange);
      await expect.element(button).toHaveAttribute('aria-haspopup', 'dialog');
      (button.element() as HTMLElement).click();
      await expect.element(page.getByRole('dialog', { name: 'Find an interval' })).toBeVisible();
      return onChange;
    }

    it('starts with the last text, and keeps a new one', async () => {
      const onChange = await openSearch();
      const field = page.getByRole('textbox', { name: 'Name, ratio, number or prime factor' });
      await expect.element(field).toHaveValue('step');

      await field.fill('leap');

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveReturnedWith({ ratio: { numerator: '6', denominator: '4' }, nameSearch: 'leap' });
    });

    it('puts the interval that was found into the tab', async () => {
      const onChange = await openSearch();

      (page.getByRole('button', { name: /^5\/4, red step/ }).element() as HTMLElement).click();

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveReturnedWith({ ratio: { numerator: '5', denominator: '4' }, nameSearch: 'step' });
      await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    });

    it('puts a ratio that was typed into the tab as it is, also without a name (RAT-6)', async () => {
      const parent = show('3', '2');
      const onChange = vi.fn((event: Event) => (event as XcFromTabChange).detail.value);
      parent.addEventListener('xc-change', onChange);
      const tab = parent.querySelector('xc-from-tab')!;
      tab.value = { ...tab.value, nameSearch: '82/70' };
      await expect.element(button).toBeInTheDocument();
      (button.element() as HTMLElement).click();
      await expect.element(page.getByRole('dialog', { name: 'Find an interval' })).toBeVisible();

      (page.getByRole('button', { name: 'Use 82/70' }).element() as HTMLElement).click();

      expect(onChange).toHaveReturnedWith({ ratio: { numerator: '82', denominator: '70' }, nameSearch: '82/70' });
    });

    it('comes before the ratio for the keyboard and screen readers', async () => {
      const parent = show('6', '4');
      await expect.element(button).toBeInTheDocument();

      const ratio = parent.querySelector('xc-from-tab')!.shadowRoot!.querySelector('xc-ratio')!;
      expect(button.element().compareDocumentPosition(ratio)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    it('opens once while Enter is held', async () => {
      show('6', '4');
      await expect.element(button).toBeInTheDocument();
      const isRepeatIgnored = !button
        .element()
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true }));

      expect(isRepeatIgnored).toBe(true);
    });

    it("isn't available without the names", async () => {
      show('6', '4', { names: undefined });

      await expect.element(button).toBeDisabled();
    });
  });
});
