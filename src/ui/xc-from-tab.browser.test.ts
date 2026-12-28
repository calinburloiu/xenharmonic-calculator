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

describe('xc-from-tab', () => {
  it('edits the ratio and keeps the rest of its state (FROM-1)', async () => {
    const parent = document.createElement('div');
    provideContexts(parent);
    const value = { ratio: { numerator: '3', denominator: '2' }, nameSearch: 'third' };
    const tab = Object.assign(document.createElement('xc-from-tab'), { value });
    const values: unknown[] = [];
    parent.addEventListener('xc-change', (event) => values.push((event as XcFromTabChange).detail.value));
    parent.append(tab);
    document.body.append(parent);

    await expect.element(page.getByRole('button', { name: 'Play 3/2, 702.0 cents' })).toBeInTheDocument();
    await page.getByRole('textbox', { name: 'Numerator' }).fill('5');

    expect(values).toEqual([{ ratio: { numerator: '5', denominator: '2' }, nameSearch: 'third' }]);
  });
});
