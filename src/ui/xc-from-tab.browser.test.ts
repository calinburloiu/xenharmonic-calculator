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
import './xc-from-tab.ts';
import type { XcFromTabChange } from './xc-from-tab.ts';

afterEach(() => document.body.replaceChildren());

function show(numerator: string, denominator: string) {
  const parent = document.createElement('div');
  provideContexts(parent);
  const value = { ratio: { numerator, denominator }, nameSearch: 'third' };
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

    expect(values).toEqual([{ ratio: { numerator: '5', denominator: '2' }, nameSearch: 'third' }]);
  });

  it('shows the prime factors of the ratio as typed (FROM-2)', async () => {
    show('6', '4');

    await expect.element(page.getByText('6 = 2 · 3').first()).toBeInTheDocument();
    await expect.element(page.getByText('4 = 2 to the power of 2')).toBeInTheDocument();
  });

  it.each([
    ['', '4'],
    ['6', '0'],
  ])('says when the prime factors appear while the ratio is invalid: "%s"/"%s" (RAT-4)', async (n, d) => {
    show(n, d);

    await expect.element(page.getByText('Prime factors appear when the ratio is valid.')).toBeInTheDocument();
    expect(page.getByRole('heading').elements()).toEqual([]);
  });
});
