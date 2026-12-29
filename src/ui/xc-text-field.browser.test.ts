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
import { page, userEvent } from 'vitest/browser';
import { showLastBox } from './show-box.ts';
import type { XcTextField, XcTextFieldChange } from './xc-text-field.ts';
import './xc-text-field.ts';

afterEach(() => document.body.replaceChildren());

async function show(properties: Partial<XcTextField>) {
  const field = Object.assign(document.createElement('xc-text-field'), { label: 'A4 in Hz', ...properties });
  document.body.append(field);
  await field.updateComplete;
  return field;
}

const box = () => page.getByRole('textbox', { name: 'A4 in Hz' });

describe('xc-text-field', () => {
  it('shows its value, label and placeholder, and asks for the right keyboard', async () => {
    await show({ value: '440', placeholder: '200 to 1000', mode: 'decimal' });

    await expect.element(box()).toHaveValue('440');
    await expect.element(box()).toHaveAttribute('placeholder', '200 to 1000');
    await expect.element(box()).toHaveAttribute('inputmode', 'decimal');
    await expect.element(page.getByText('A4 in Hz')).toBeVisible();
  });

  it('can keep its label for screen readers only', async () => {
    const field = await show({ isLabelHidden: true });

    await expect.element(box()).toBeVisible();
    expect(field.shadowRoot!.querySelector('label')!.getBoundingClientRect().height).toBeLessThanOrEqual(1);
    expect(field.offsetHeight).toBe((box().element() as HTMLElement).offsetHeight);
  });

  it('takes the focus with its text selected, so that typing replaces it', async () => {
    const field = await show({ value: '440' });

    field.select();
    await userEvent.keyboard('5');

    await expect.element(box()).toHaveValue('5');
  });

  it('asks for a change with what is typed, valid or not', async () => {
    const field = await show({ value: '44' });
    const onChange = vi.fn((event: Event) => (event as XcTextFieldChange).detail);
    document.body.addEventListener('xc-change', onChange, { once: true });

    await box().fill('44x');

    expect(onChange).toHaveReturnedWith({ value: '44x' });
    expect(field.value).toBe('44');
  });

  it('shows the value that it is given, also when that is the one before the typing', async () => {
    const field = await show({ value: '44' });
    await box().fill('44x');

    field.requestUpdate();

    await expect.element(box()).toHaveValue('44');
  });

  it('is wrong only while it has an error, which describes the box', async () => {
    const field = await show({});
    await expect.element(box()).not.toHaveAttribute('aria-invalid', 'true');
    await expect.element(page.getByRole('alert')).not.toBeInTheDocument();

    field.error = 'Enter 200 to 1000 Hz.';

    await expect.element(page.getByRole('alert')).toHaveTextContent('Enter 200 to 1000 Hz.');
    await expect.element(box()).toHaveAttribute('aria-invalid', 'true');
    await expect.element(box()).toHaveAccessibleDescription('Enter 200 to 1000 Hz.');
  });

  /** Puts the field at the end of a scroller. */
  function scrollerWith(field: XcTextField, height: number): HTMLElement {
    const scroller = document.createElement('div');
    scroller.style.cssText = `height: ${height}px; overflow: auto`;
    const space = document.createElement('div');
    space.style.height = '500px';
    document.body.append(scroller);
    scroller.append(space, field);
    return scroller;
  }

  const isVisibleIn = (scroller: HTMLElement, element: Element): boolean => {
    const [outer, inner] = [scroller, element].map((it) => it.getBoundingClientRect());
    return inner!.top >= outer!.top - 1 && inner!.bottom <= outer!.bottom + 1;
  };

  it('scrolls to its error when it gets one', async () => {
    const field = await show({});
    const scroller = scrollerWith(field, 100);
    scroller.scrollTop = 1000; // to the end

    field.error = 'Enter 200 to 1000 Hz.';

    await expect.element(page.getByRole('alert')).toBeInTheDocument();
    expect(isVisibleIn(scroller, page.getByRole('alert').element())).toBe(true);
  });

  it.each([
    [90, true],
    [40, false],
  ])('scrolls into view when it gets the focus, with its error if there is room: %i px', async (height, hasRoom) => {
    const field = await show({ error: 'Enter 200 to 1000 Hz.' });
    const scroller = scrollerWith(field, height);

    (box().element() as HTMLElement).focus({ preventScroll: true });

    expect(isVisibleIn(scroller, box().element())).toBe(true);
    expect(isVisibleIn(scroller, page.getByRole('alert').element())).toBe(hasRoom);
  });

  it('shows its error rather than its label when there is room for only one of them', async () => {
    const field = await show({ error: 'Enter 200 to 1000 Hz.' });
    const scroller = scrollerWith(field, field.offsetHeight - 10);

    (box().element() as HTMLElement).focus({ preventScroll: true });

    expect(isVisibleIn(scroller, box().element())).toBe(true);
    expect(isVisibleIn(scroller, page.getByRole('alert').element())).toBe(true);
    expect(isVisibleIn(scroller, page.getByText('A4 in Hz').element())).toBe(false);
  });

  it('shows its label again when there is room for it, as after the keyboard closes', async () => {
    const field = await show({});
    const scroller = scrollerWith(field, 40);
    const space = document.createElement('div');
    space.style.height = '500px';
    scroller.append(space);
    scroller.scrollTop = 1000; // so that the box is scrolled to from below
    (box().element() as HTMLElement).focus({ preventScroll: true });
    expect(isVisibleIn(scroller, box().element())).toBe(true);
    expect(isVisibleIn(scroller, page.getByText('A4 in Hz').element())).toBe(false);

    scroller.style.height = '100px';
    showLastBox();

    expect(isVisibleIn(scroller, page.getByText('A4 in Hz').element())).toBe(true);
    expect(isVisibleIn(scroller, box().element())).toBe(true);
  });

  it('keeps the box visible when an error comes for which there is no room', async () => {
    const field = await show({});
    const scroller = scrollerWith(field, 40);

    field.error = 'Enter 200 to 1000 Hz.';

    await expect.element(page.getByRole('alert')).toBeInTheDocument();
    expect(isVisibleIn(scroller, box().element())).toBe(true);
  });

  it.each([
    [100, true, false],
    [99, true, true],
    [99, false, false],
  ])(
    'in an app %i px high, the error takes the place of a label that is optional (%s): %s',
    async (height, isLabelOptional, isInPlace) => {
      const field = await show({ error: 'Enter 200 to 1000 Hz.', isLabelOptional });
      const app = document.createElement('div');
      app.style.cssText = `container: app / size; height: ${height}px`;
      document.body.append(app);
      app.append(field);

      await expect.element(box()).toBeInTheDocument(); // the label still names it
      const topOf = (element: Element) => element.getBoundingClientRect().top;
      const error = page.getByRole('alert').element();
      expect(topOf(error) < topOf(box().element())).toBe(isInPlace);
      expect(topOf(isInPlace ? error : page.getByText('A4 in Hz').element())).toBe(topOf(field));
      expect(page.getByText('A4 in Hz').element().getBoundingClientRect().height > 1).toBe(!isInPlace);
    },
  );

  describe('with another field', () => {
    async function showTwo() {
      const field = await show({});
      const other = await show({ label: 'EDO' });
      const scroller = scrollerWith(field, 120);
      scroller.append(other);
      const otherBox = page.getByRole('textbox', { name: 'EDO' }).element() as HTMLElement;
      otherBox.focus();
      return { field, scroller, otherBox };
    }

    it('keeps the other one visible when it gets an error while that one has the focus', async () => {
      const { field, scroller, otherBox } = await showTwo();

      field.error = 'Enter 200 to 1000 Hz.';

      await expect.element(page.getByRole('alert')).toBeInTheDocument();
      expect(isVisibleIn(scroller, otherBox)).toBe(true);
    });

    it('scrolls to its error when no box has the focus, but the last box is still the other one', async () => {
      const { field, scroller, otherBox } = await showTwo();
      otherBox.blur();

      field.error = 'Enter 200 to 1000 Hz.';

      await expect.element(page.getByRole('alert')).toBeInTheDocument();
      expect(isVisibleIn(scroller, page.getByRole('alert').element())).toBe(true);
      expect(isVisibleIn(scroller, otherBox)).toBe(false);

      showLastBox();
      expect(isVisibleIn(scroller, otherBox)).toBe(true);
    });
  });
});
