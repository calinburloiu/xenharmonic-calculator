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

import { ContextProvider } from '@lit/context';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { focusedElement } from '../../tests/support/focus.ts';
import { INITIAL_STATE, type SizeUnit } from '../core/state/app-state.ts';
import { settingsContext } from './contexts.ts';
import './xc-toolbar.ts';

afterEach(() => document.body.replaceChildren());

function show(heading: string) {
  const parent = document.createElement('div');
  const settings = new ContextProvider(parent, { context: settingsContext, initialValue: INITIAL_STATE.settings });
  const toolbar = document.createElement('xc-toolbar');
  toolbar.heading = heading;
  document.body.append(parent);
  parent.append(toolbar);
  return Object.assign(toolbar, {
    choose: (unit: SizeUnit) => settings.setValue({ ...INITIAL_STATE.settings, unit }),
  });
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

  it('shows the unit on a button, also after a change (UNIT-1)', async () => {
    const toolbar = show('From Ratio');
    const cents = page.getByRole('button', { name: 'Interval size unit: Cents' });
    await expect.element(cents).toHaveTextContent('Cents');
    await expect.element(cents).toHaveAttribute('aria-haspopup', 'dialog');

    toolbar.choose({ kind: 'edo', edo: 31 });

    const edo = page.getByRole('button', { name: 'Interval size unit: 31-EDO' });
    await expect.element(edo).toHaveTextContent('31-EDO');
  });

  describe.each([
    ['Interval size unit: Cents', 'xc-open-unit'],
    ['Settings', 'xc-open-settings'],
  ])('the button "%s"', (name, type) => {
    const button = page.getByRole('button', { name, exact: true });

    it('asks to open its sheet, and is itself what asks', async () => {
      show('From Ratio');
      await expect.element(button).toBeVisible();
      await expect.element(button).toHaveAttribute('aria-haspopup', 'dialog');
      const onOpen = vi.fn((event: Event) => event.composedPath()[0]);
      document.body.addEventListener(type, onOpen, { once: true });

      (button.element() as HTMLElement).click();

      expect(onOpen).toHaveReturnedWith(button.element());
    });

    it.each([
      ['Enter', true, false],
      ['Enter', false, true],
      ['Tab', true, true],
    ])('handles %s, with repeat %s: %s', async (key, repeat, isHandled) => {
      show('From Ratio');
      await expect.element(button).toBeVisible();

      const event = new KeyboardEvent('keydown', { key, repeat, bubbles: true, composed: true, cancelable: true });

      expect(button.element().dispatchEvent(event)).toBe(isHandled);
    });
  });
});
