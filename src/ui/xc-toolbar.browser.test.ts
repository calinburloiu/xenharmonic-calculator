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
import { focusedElement } from '../../tests/support/focus.ts';
import './xc-toolbar.ts';

afterEach(() => document.body.replaceChildren());

function show(heading: string) {
  const toolbar = document.createElement('xc-toolbar');
  toolbar.heading = heading;
  document.body.append(toolbar);
  return toolbar;
}

describe('xc-toolbar', () => {
  it('shows the heading', async () => {
    show('From Ratio');

    await expect.element(page.getByRole('heading', { name: 'From Ratio', level: 1 })).toBeVisible();
  });

  it('focuses the heading only when it has its new text, which a screen reader then reads', async () => {
    const toolbar = show('From Ratio');
    await toolbar.updateComplete;
    let read: string | null | undefined;
    toolbar.addEventListener('focusin', (event) => (read = (event.composedPath()[0] as HTMLElement).textContent));

    toolbar.heading = 'Chord';
    await toolbar.focusHeading();

    expect(read).toBe('Chord');
    expect(focusedElement()).toBe(page.getByRole('heading', { name: 'Chord' }).element());
  });
});
