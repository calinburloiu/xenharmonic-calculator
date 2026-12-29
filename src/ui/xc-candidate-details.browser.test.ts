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
import { provideContexts } from '../../tests/support/contexts.ts';
import { focusedElement } from '../../tests/support/focus.ts';
import './xc-candidate-details.ts';

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

async function show(numerator = 5n, denominator = 4n) {
  const parent = document.createElement('div');
  const contexts = provideContexts(parent);
  const details = Object.assign(document.createElement('xc-candidate-details'), {
    ratio: { numerator, denominator },
    targets: ['from', 'operations'] as const,
  });
  document.body.append(parent);
  parent.append(details);
  await details.updateComplete;
  return { ...contexts, details };
}

/** In WebKit, a locator also finds what is in the closed menu, after the rest. */
const button = (name: string) => page.getByRole('button', { name, exact: true }).first();
const press = (name: string) => (button(name).element() as HTMLElement).click();
const status = () => page.getByRole('status').first();
const alert = () => page.getByRole('alert');

describe('xc-candidate-details (TO-3)', () => {
  it('shows the prime factors and the names, below the heading of the results', async () => {
    await show();

    for (const name of ['Prime factors', 'Names']) {
      await expect.element(page.getByRole('heading', { name, level: 3 })).toBeVisible();
    }
    await expect.element(page.getByText('4 = 2 to the power of 2')).toBeInTheDocument();
    await expect.element(page.getByText('narrow green step')).toBeVisible();
  });

  it('copies the ratio, and says so for 1.5 s without moving what is beside it', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { clipboard, details } = await show();
    const placeOfNext = () => button('Send to…, 5/4').element().getBoundingClientRect().left;
    const place = placeOfNext();
    await expect.element(status()).toHaveTextContent('');

    press('Copy 5/4');

    await expect.element(status()).toHaveTextContent('Copied');
    expect(clipboard.text).toBe('5/4');
    expect(placeOfNext()).toBe(place);
    vi.advanceTimersByTime(1499);
    await details.updateComplete;
    await expect.element(status()).toHaveTextContent('Copied');
    vi.advanceTimersByTime(1);
    await details.updateComplete;
    await expect.element(status()).toHaveTextContent('');
  });

  it('says it for 1.5 s after the last of several taps', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { details } = await show();
    press('Copy 5/4');
    await expect.element(status()).toHaveTextContent('Copied');
    vi.advanceTimersByTime(1000);

    press('Copy 5/4');
    await Promise.resolve();
    await details.updateComplete;
    vi.advanceTimersByTime(1000);
    await details.updateComplete;

    await expect.element(status()).toHaveTextContent('Copied');
  });

  it('says that the system has refused, until the next try has an answer', async () => {
    const { clipboard } = await show();
    clipboard.isRefused = true;
    press('Copy 5/4');
    await expect.element(alert()).toHaveTextContent('The ratio could not be copied.');
    const first = alert().element();

    press('Copy 5/4');
    await expect.poll(() => alert().query()).not.toBe(first); // a new element, so that it is announced again
    await expect.element(alert()).toHaveTextContent('The ratio could not be copied.');

    clipboard.isRefused = false;
    press('Copy 5/4');
    await expect.element(status()).toHaveTextContent('Copied');
    expect(alert().elements()).toEqual([]);
  });

  describe('while a finger may be tapping', () => {
    // `expect.element` would wait for the fake timers
    const tap = () => {
      const element = button('Copy 5/4').element();
      for (const type of ['pointerdown', 'pointerup']) {
        element.dispatchEvent(new PointerEvent(type, { bubbles: true, composed: true }));
      }
      press('Copy 5/4');
    };

    it('explains a refusal only when a second tap can no longer follow, because the error moves the rows', async () => {
      vi.useFakeTimers();
      const { clipboard, details } = await show();
      clipboard.isRefused = true;

      tap();
      await vi.advanceTimersByTimeAsync(499);
      await details.updateComplete;
      expect(alert().elements()).toEqual([]);

      await vi.advanceTimersByTimeAsync(1);
      await details.updateComplete;
      expect(alert().element().textContent).toContain('The ratio could not be copied.');
    });

    it('drops a refusal if the next try has worked meanwhile', async () => {
      vi.useFakeTimers();
      const { clipboard, details } = await show();
      clipboard.isRefused = true;
      tap();
      await vi.advanceTimersByTimeAsync(300);

      clipboard.isRefused = false;
      tap();
      await vi.advanceTimersByTimeAsync(900);
      await details.updateComplete;

      expect(alert().elements()).toEqual([]);
      expect(status().element().textContent).toBe('Copied');
    });
  });

  it('scrolls to the error', async () => {
    const { clipboard, details } = await show();
    const scroller = details.parentElement!;
    clipboard.isRefused = true;
    scroller.style.cssText = `height: ${details.offsetHeight}px; overflow: auto`;

    press('Copy 5/4');

    await expect.element(alert()).toBeInTheDocument();
    await expect
      .poll(() => alert().element().getBoundingClientRect().bottom)
      .toBeLessThanOrEqual(scroller.getBoundingClientRect().bottom + 1);
  });

  it('leaves the focus in the box when Copy is tapped, so that the on-screen keyboard stays open', async () => {
    await show();
    const mousedown = new MouseEvent('mousedown', { bubbles: true, composed: true, cancelable: true });

    expect(button('Copy 5/4').element().dispatchEvent(mousedown)).toBe(false);
  });

  it('does not open the menu again and again while Enter is held on Send to…', async () => {
    await show();
    const enter = { key: 'Enter', bubbles: true, composed: true, cancelable: true };
    const opener = button('Send to…, 5/4').element();

    expect(opener.dispatchEvent(new KeyboardEvent('keydown', { ...enter, repeat: true }))).toBe(false);
    expect(opener.dispatchEvent(new KeyboardEvent('keydown', enter))).toBe(true);
  });

  it('opens the read-only menu of the ratio, and gets the focus back', async () => {
    await show();
    const opener = button('Send to…, 5/4');
    await expect.element(opener).toHaveAttribute('aria-haspopup', 'dialog');

    press('Send to…, 5/4');

    await expect.element(page.getByRole('dialog', { name: 'Ratio 5/4' })).toBeVisible();
    await expect.element(button('Send to From Ratio')).toBeVisible();
    await expect.element(button('Send to Operations')).toBeVisible();
    expect(button('Paste').elements()).toEqual([]);

    press('Close');
    expect(focusedElement()).toBe(opener.element());
  });
});
