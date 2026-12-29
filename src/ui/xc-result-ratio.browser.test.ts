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

import '@fontsource-variable/archivo/standard.css';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { provideContexts } from '../../tests/support/contexts.ts';
import { power, ratio, type Ratio } from '../core/ratio.ts';
import './xc-result-ratio.ts';

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

const TOKENS =
  "font: 15px 'Archivo Variable'; --xc-u: 1px; --xc-touch: 44px; --xc-text-l: 17px; --xc-text-m: 15px; --xc-text-s: 13px";

async function show(of: Ratio | undefined, { width = 358, height = 600 } = {}) {
  const parent = document.createElement('div');
  parent.style.cssText = `${TOKENS}; width: ${width}px; height: ${height}px; container: app / size`;
  const contexts = provideContexts(parent);
  const result = Object.assign(document.createElement('xc-result-ratio'), {
    ratio: of,
    missing: 'Complete the first ratio.',
    targets: ['from', 'operations'],
  });
  document.body.append(parent);
  parent.append(result);
  await result.updateComplete;
  await document.fonts.ready;
  return { ...contexts, parent, result };
}

const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
/** Not `locator.click()`, which can miss in WebKit: see docs/architecture/tooling.md. */
const press = (name: string | RegExp) => (button(name).element() as HTMLElement).click();
/** What is shown, with plain spaces. */
const numbers = (result: Element) =>
  [...result.shadowRoot!.querySelectorAll('.number')].map((n) => n.textContent.trim().replaceAll('\u2009', ' '));
const LONG = power(ratio(531441, 524288), -7);

describe('xc-result-ratio (RAT-8)', () => {
  it('shows a ratio that can only be read, and played', async () => {
    const { result, player } = await show(ratio(531441, 262144));

    await expect.element(page.getByRole('group', { name: 'Result' })).toBeVisible();
    expect(numbers(result)).toEqual(['531 441', '262 144']);
    await expect.element(page.getByText('531441/262144', { exact: true }).first()).toBeInTheDocument();
    expect(page.getByRole('textbox').elements()).toEqual([]);
    expect(result.shadowRoot!.querySelector('xc-ruler')!.cents).toBeCloseTo(1223.5, 1);

    press('Play 531441/262144, 1223.5 cents');

    expect(player.requests).toHaveLength(1);
  });

  it('shortens numbers over 60 digits, and tells screen readers their length', async () => {
    const { result } = await show(power(ratio(3, 2), 200));

    expect(numbers(result)).toEqual([
      '265 613 988 875 874 … 699 044 001 (96 digits)',
      '1 606 938 044 258 … 835 301 376 (61 digits)',
    ]);
    await expect.element(page.getByText('96-digit number/61-digit number', { exact: true })).toBeInTheDocument();
  });

  it('has a menu with what does not change it, and plays from there (SND-2)', async () => {
    await show(ratio(15, 8));

    press('Ratio menu');
    await expect.element(page.getByRole('dialog', { name: 'Ratio 15/8' })).toBeVisible();
    for (const name of ['Copy 15/8', 'Send to From Ratio', 'Send to Operations']) {
      await expect.element(button(name)).toBeVisible();
    }
    expect(button('Paste').elements()).toEqual([]);
    press('One at a time');

    await expect.element(button('Play 15/8, 1088.3 cents')).toHaveAttribute('aria-pressed', 'true');
  });

  it('says what is missing while there is no ratio, and shows no old value (RAT-4)', async () => {
    const { result } = await show(ratio(15, 8));

    result.ratio = undefined;

    await expect.element(page.getByText('Complete the first ratio.')).toBeVisible();
    expect(page.getByRole('button').elements()).toEqual([]);
    expect(numbers(result)).toEqual([]);
  });
});

describe('the result for screen readers (GEN-1)', () => {
  it('is said 500 ms after the last change, also after there was none, and not at the start', async () => {
    vi.useFakeTimers();
    const { result } = await show(undefined);
    const spoken = () => result.shadowRoot!.querySelector('[aria-live="polite"]')!.textContent.trim();
    expect(spoken()).toBe('');

    result.ratio = ratio(9, 8);
    await result.updateComplete;
    vi.advanceTimersByTime(400);
    result.ratio = ratio(15, 8);
    await result.updateComplete;
    vi.advanceTimersByTime(499);
    await result.updateComplete;
    expect(spoken()).toBe('');

    vi.advanceTimersByTime(1);
    await result.updateComplete;
    expect(spoken()).toBe('Result 15/8, 1088.3 cents');
  });
});

describe('the layout of xc-result-ratio', () => {
  const rows = (result: Element) =>
    [...result.shadowRoot!.querySelectorAll('.number')].map((n) => n.getBoundingClientRect());

  it.each([288, 358, 760])('wraps long numbers between their groups at %d px', async (width) => {
    const { result } = await show(LONG, { width });

    for (const number of result.shadowRoot!.querySelectorAll<HTMLElement>('.number')) {
      expect(number.scrollWidth).toBeLessThanOrEqual(number.clientWidth);
      expect(parseFloat(getComputedStyle(number.firstElementChild!).fontSize)).toBeGreaterThanOrEqual(18);
    }
    expect(result.scrollWidth).toBeLessThanOrEqual(width);
  });

  it('has the equals sign level with the ruler, also where the numbers have different heights', async () => {
    const { result } = await show(power(ratio(3, 1), 100), { width: 288 });

    const middle = (selector: string) => {
      const { top, bottom } = result.shadowRoot!.querySelector(selector)!.getBoundingClientRect();
      return (top + bottom) / 2;
    };
    expect(rows(result)[0]!.height).toBeGreaterThan(rows(result)[1]!.height);
    // The box is up to 3 px higher: the sign isn't in its middle
    expect(Math.abs(middle('.equals') - middle('xc-ruler'))).toBeLessThan(3);
  });

  it.each([
    [320, 474, 56],
    [390, 474, 56],
    [844, 155, 44],
    [568, 120, 44],
  ])('is one line while the keyboard is open: %d×%d', async (width, height, line) => {
    const { result, player, openKeyboard } = await show(LONG, { width, height });
    press(/^Play/);
    const size = button(/^Play/).element();

    openKeyboard();

    await expect.poll(() => result.offsetHeight).toBe(line);
    expect(result.shadowRoot!.querySelector('xc-fraction')).not.toBeNull();
    expect(numbers(result)).toEqual([]);
    expect(button(/^Play/).element()).toBe(size); // the same button, so the sound goes on
    expect(player.current).toBeDefined();
    const { right } = result.getBoundingClientRect();
    expect(button('Ratio menu').element().getBoundingClientRect().right).toBeLessThanOrEqual(right);
    const fraction = result.shadowRoot!.querySelector('xc-fraction')!.getBoundingClientRect();
    expect(fraction.right).toBeLessThanOrEqual(size.getBoundingClientRect().left);
  });

  it('gives way to the box in use under 88 px, only for the eye', async () => {
    const { result, openKeyboard } = await show(ratio(15, 8), { width: 844, height: 87 });

    openKeyboard();

    await expect.poll(() => result.offsetHeight).toBe(0);
    await expect.element(button('Play 15/8, 1088.3 cents')).toBeInTheDocument();
  });
});
