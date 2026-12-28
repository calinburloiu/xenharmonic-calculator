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
import './xc-tab-bar.ts';

afterEach(() => document.body.replaceChildren());

describe('xc-tab-bar', () => {
  it('has links to the tabs and marks the current one', async () => {
    const tabBar = document.createElement('xc-tab-bar');
    tabBar.current = 'operations';
    document.body.append(tabBar);
    await tabBar.updateComplete;

    const links = page.getByRole('navigation', { name: 'Tabs' }).getByRole('link').elements();

    expect(links.map((link) => [link.textContent?.trim(), link.getAttribute('href'), link.ariaCurrent])).toEqual([
      ['From Ratio', '#/from', null],
      ['To Ratio', '#/to', null],
      ['Operations', '#/operations', 'page'],
      ['Chord', '#/chord', null],
    ]);
  });
});
