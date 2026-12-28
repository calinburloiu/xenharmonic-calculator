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

afterEach(() => document.body.replaceChildren());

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
