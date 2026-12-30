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
import { focusedElement } from '../../tests/support/focus.ts';
import './xc-sheet.ts';

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
  document.body.removeAttribute('style');
});

async function openSheet() {
  const opener = document.createElement('button');
  const sheet = document.createElement('xc-sheet');
  sheet.heading = 'Settings';
  sheet.innerHTML = '<input aria-label="Name" />';
  document.body.append(opener, sheet);
  await sheet.updateComplete;
  const onOpen = vi.fn((event: Event) => event.composedPath()[0]);
  const onClose = vi.fn();
  document.body.addEventListener('xc-sheet-open', onOpen, { once: true });
  document.body.addEventListener('xc-sheet-close', onClose, { once: true });

  sheet.show(opener); // without a focus on the opener, as after a tap in WebKit

  return { sheet, opener, onOpen, onClose, dialog: sheet.shadowRoot!.querySelector('dialog')! };
}

type Opened = Awaited<ReturnType<typeof openSheet>>;
type Close = (opened: Opened) => void | Promise<void>;

const dialog = () => page.getByRole('dialog', { name: 'Settings' });
const press = (target: Element, type: string) => target.dispatchEvent(new MouseEvent(type, { bubbles: true }));

describe('xc-sheet (GEN-1)', () => {
  it('opens as a dialog with its heading as the name, and takes the focus', async () => {
    const { sheet, onOpen } = await openSheet();

    await expect.element(dialog()).toBeVisible();
    await expect.element(page.getByRole('heading', { name: 'Settings', level: 2 })).toBeVisible();
    expect(focusedElement()).toBe(page.getByRole('button', { name: 'Close' }).element());
    expect(onOpen).toHaveReturnedWith(sheet);
  });

  it.each<[string, Close]>([
    ['Close', () => (page.getByRole('button', { name: 'Close' }).element() as HTMLElement).click()],
    ['Escape', () => userEvent.keyboard('{Escape}')],
    ['its method', ({ sheet }: Opened) => sheet.close()],
    [
      'a tap outside',
      ({ dialog }: Opened) => {
        press(dialog, 'pointerdown');
        press(dialog, 'click');
      },
    ],
  ])('is closed by %s, reports it once and gives the focus back', async (_, close) => {
    const opened = await openSheet();

    await close(opened);

    await expect.poll(() => opened.onClose).toHaveBeenCalledTimes(1);
    await expect.element(dialog()).not.toBeInTheDocument();
    expect(focusedElement()).toBe(opened.opener);
  });

  it('stays open after a tap inside', async () => {
    const { dialog } = await openSheet();
    const input = page.getByRole('textbox').element();

    press(input, 'pointerdown');
    press(input, 'click');

    expect(dialog.open).toBe(true);
  });

  it('stays open when text is selected with the mouse, and the button released outside', async () => {
    const { dialog } = await openSheet();

    press(page.getByRole('textbox').element(), 'pointerdown');
    press(dialog, 'click'); // the browser fires it on what the two places have in common

    expect(dialog.open).toBe(true);
  });

  it('gives the focus back at once on close(), so that the caller can then move it', async () => {
    const { sheet, opener, onClose } = await openSheet();

    sheet.close();

    expect(focusedElement()).toBe(opener);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('can be shown again right after close()', async () => {
    const { sheet, opener, dialog } = await openSheet();
    sheet.close();
    const onSecondClose = vi.fn();
    sheet.addEventListener('xc-sheet-close', onSecondClose);

    sheet.show(opener);
    await new Promise((resolve) => setTimeout(resolve, 50)); // the browser reports the first closing late

    expect(dialog.open).toBe(true);
    expect(onSecondClose).not.toHaveBeenCalled();
    expect(focusedElement()).toBe(page.getByRole('button', { name: 'Close' }).element());
  });

  it('opens at the top again after it was scrolled, from the first frame on', async () => {
    document.body.style.setProperty('--xc-safe-top', '0px'); // the height of the sheet depends on it
    const { sheet, opener } = await openSheet();
    const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    const content = document.createElement('div');
    content.style.height = '5000px';
    sheet.append(content);
    const scroller = sheet.shadowRoot!.querySelector('.content')!;
    scroller.scrollTop = 1000;
    expect(scroller.scrollTop).toBe(1000);
    await nextFrame();
    await userEvent.keyboard('{Escape}');
    await expect.element(dialog()).not.toBeInTheDocument();
    await nextFrame();

    sheet.show(opener);

    const positions = [scroller.scrollTop];
    for (let frame = 0; frame < 5; frame++) {
      await nextFrame();
      positions.push(scroller.scrollTop);
    }
    expect(positions).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it.each([
    ['ignores the second click of a double click on the opener', 300, 0, 1, true],
    ['is closed by a tap elsewhere right after opening', 300, 200, 1, false],
    ['is closed by a later tap over the opener', 600, 0, 1, false],
    ['does not ignore a click by the keyboard, wherever that is', 300, 0, 0, false],
  ])('%s', async (_, delay, distance, detail, isOpen) => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
    const { dialog, opener } = await openSheet();
    const { left, top } = opener.getBoundingClientRect();
    const place = { bubbles: true, composed: true, detail, clientX: left + 2 + distance, clientY: top + 2 + distance };

    now.mockReturnValue(1000 + delay);
    dialog.dispatchEvent(new MouseEvent('pointerdown', place));
    dialog.dispatchEvent(new MouseEvent('click', place));

    expect(dialog.open).toBe(isOpen);
  });

  it('ignores the second click where it was opened from, if that is not the opener', async () => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
    const { sheet, opener, dialog } = await openSheet();
    sheet.close();
    const click = (x: number, y: number) => {
      const place = { bubbles: true, composed: true, detail: 1, clientX: x, clientY: y };
      dialog.dispatchEvent(new MouseEvent('pointerdown', place));
      dialog.dispatchEvent(new MouseEvent('click', place));
    };
    const { left, top } = opener.getBoundingClientRect();

    sheet.show(opener, new DOMRect(200, 300, 100, 48));
    now.mockReturnValue(1300);
    click(210, 310);
    expect(dialog.open).toBe(true);

    click(left + 2, top + 2);
    expect(dialog.open).toBe(false);
    expect(focusedElement()).toBe(opener);
  });

  it('is not closed by the Enter that opened it, while that is held', async () => {
    await openSheet();
    const enter = { key: 'Enter', bubbles: true, composed: true, cancelable: true };
    const close = page.getByRole('button', { name: 'Close' }).element();

    expect(close.dispatchEvent(new KeyboardEvent('keydown', { ...enter, repeat: true }))).toBe(false);
    expect(close.dispatchEvent(new KeyboardEvent('keydown', enter))).toBe(true);
  });

  it('ignores close() while it is closed', async () => {
    const { sheet, onClose } = await openSheet();
    sheet.close();
    await expect.poll(() => onClose).toHaveBeenCalledTimes(1);
    const onSecondClose = vi.fn();
    sheet.addEventListener('xc-sheet-close', onSecondClose);

    sheet.close();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(onSecondClose).not.toHaveBeenCalled();
  });
});
