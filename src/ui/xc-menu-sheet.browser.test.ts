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

import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import './xc-menu-sheet.ts';
import type { XcMenuSheetChoose } from './xc-menu-sheet.ts';

afterEach(() => document.body.replaceChildren());

async function open() {
  const sheet = document.createElement('xc-menu-sheet');
  document.body.append(sheet);
  await sheet.updateComplete;
  sheet.show(document.body);
  await expect.element(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
}

describe('xc-menu-sheet', () => {
  it('is a list of buttons, and each says that it opens a dialog (GEN-1)', async () => {
    await open();

    const rows = page.getByRole('list').getByRole('button').elements();

    expect(rows.map((row) => row.textContent.trim())).toEqual(['Settings', 'Help', 'About', 'Credits and licenses']);
    expect(rows.map((row) => row.getAttribute('aria-haspopup'))).toEqual(Array(4).fill('dialog'));
  });

  it.each([
    ['Settings', 'settings'],
    ['Help', 'help'],
    ['About', 'about'],
    ['Credits and licenses', 'licenses'],
  ])('asks for what is chosen, and the row itself is what asks: %s', async (name, value) => {
    await open();
    const row = page.getByRole('button', { name }).element() as HTMLElement;
    const onChoose = vi.fn((event: Event) => [event.composedPath()[0], (event as XcMenuSheetChoose).detail]);
    document.body.addEventListener('xc-choose', onChoose, { once: true });

    row.click();

    expect(onChoose).toHaveReturnedWith([row, { value }]);
  });
});
