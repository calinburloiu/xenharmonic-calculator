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
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { provideContexts } from '../../tests/support/contexts.ts';
import { alsoWithWiderText } from '../../tests/support/wider-text.ts';
import type { XcNumberField, XcNumberFieldChange } from './xc-number-field.ts';
import './xc-number-field.ts';

beforeAll(async () => {
  await document.fonts.load("550 16px 'Archivo Variable'");
});
afterEach(() => document.body.replaceChildren());

/** In an app of the height, which is that of a phone upright by default. */
async function show(properties: Partial<XcNumberField>, { width = 358, height = 844 } = {}) {
  const app = document.createElement('div');
  app.style.cssText = `
    width: ${width}px; height: ${height}px; container: app / size;
    font: 15px 'Archivo Variable'; font-variant-numeric: tabular-nums`;
  const contexts = provideContexts(app);
  const field = Object.assign(document.createElement('xc-number-field'), { label: 'Cents', ...properties });
  document.body.append(app);
  app.append(field);
  await field.updateComplete;
  return { ...contexts, field };
}

const box = () => page.getByRole('textbox', { name: 'Cents', exact: true });
const input = () => box().element() as HTMLInputElement;
const fontSize = () => parseFloat(getComputedStyle(input()).fontSize);

describe('xc-number-field', () => {
  it('shows its value and its unit, and asks for the right keyboard', async () => {
    await show({ value: '400', unit: '¢', mode: 'decimal' });

    await expect.element(box()).toHaveValue('400');
    await expect.element(box()).toHaveAttribute('inputmode', 'decimal');
    await expect.element(page.getByText('¢')).toBeVisible();
    expect(input().getBoundingClientRect().height).toBe(60);
  });

  it('selects its text when it gets the focus, so that typing replaces it', async () => {
    const { field } = await show({ value: '400' });
    const onChange = vi.fn((event: Event) => (event as XcNumberFieldChange).detail);
    field.addEventListener('xc-change', onChange);

    input().focus();
    await userEvent.keyboard('7');

    expect(onChange).toHaveReturnedWith({ value: '7' });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('shows the value that it is given, also when that is the one before the typing', async () => {
    const { field } = await show({ value: '400' });
    await box().fill('400x');

    field.requestUpdate();

    await expect.element(box()).toHaveValue('400');
  });

  it('is wrong only while it has an error, which screen readers get', async () => {
    const { field } = await show({ value: '' });
    await expect.element(box()).not.toHaveAttribute('aria-invalid', 'true');

    field.error = 'Enter 0 to 12000 cents.';

    await expect.element(box()).toHaveAttribute('aria-invalid', 'true');
    await expect.element(box()).toHaveAccessibleDescription('Enter 0 to 12000 cents.');
    await expect.element(page.getByText('Enter 0 to 12000 cents.')).not.toBeVisible();
  });

  it('scrolls into view when it gets the focus, and when it gets an error', async () => {
    const { field } = await show({ value: '400' });
    const scroller = document.createElement('div');
    scroller.style.cssText = 'height: 100px; overflow: auto';
    const space = document.createElement('div');
    space.style.height = '500px';
    field.parentElement!.append(scroller);
    scroller.append(space, field);

    input().focus({ preventScroll: true });
    expect(scroller.scrollTop).toBeGreaterThan(400);

    scroller.scrollTop = 0;
    field.error = 'Enter 0 to 12000 cents.';
    await expect.poll(() => scroller.scrollTop).toBeGreaterThan(400);
  });

  it.each([
    ['400', 32],
    ['1200.123456', 20],
  ])('has smaller digits for a long number: %s', async (value, size) => {
    await show({ value, unit: '¢' }, { width: 176 });

    expect(fontSize()).toBe(size);
  });

  it('fits a number of 10 characters beside its unit at 264 px', async () => {
    await show({ value: '1200.12345', unit: '¢' }, { width: 264 });

    expect(fontSize()).toBeGreaterThan(20);
    const problems = alsoWithWiderText(document.body, () =>
      input().scrollWidth > input().clientWidth ? ['the number is cut off'] : [],
    );
    expect(problems).toEqual([]);
  });

  it('is lower on a phone on its side while the keyboard is open', async () => {
    const { openKeyboard } = await show({ value: '400' }, { height: 155 });
    expect(input().getBoundingClientRect().height).toBe(60);

    openKeyboard();

    await expect.poll(() => input().getBoundingClientRect().height).toBe(44);
    expect(fontSize()).toBe(28);
  });
});
