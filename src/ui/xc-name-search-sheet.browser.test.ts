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

import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { provideContexts } from '../../tests/support/contexts.ts';
import { focusedElement } from '../../tests/support/focus.ts';
import { ratio } from '../core/ratio.ts';
import type { XcNameSearchSheetChange, XcNameSearchSheetSelect } from './xc-name-search-sheet.ts';
import './xc-name-search-sheet.ts';

// The names in these tests are invented: the real ones have another license than the code

afterEach(() => document.body.replaceChildren());

async function create(query: string) {
  const parent = document.createElement('div');
  const contexts = provideContexts(parent);
  const opener = document.createElement('button');
  const sheet = Object.assign(document.createElement('xc-name-search-sheet'), { query });
  parent.append(opener, sheet);
  document.body.append(parent);
  await sheet.updateComplete;
  return {
    ...contexts,
    sheet,
    opener,
    /** The accessible names of the rows. */
    rows: () => [...sheet.shadowRoot!.querySelectorAll('li button')].map((row) => row.getAttribute('aria-label')),
    /** The names in each row as they are shown, with brackets around what is highlighted. */
    names: () =>
      [...sheet.shadowRoot!.querySelectorAll('.names')].map((names) => {
        const copy = names.cloneNode(true) as Element;
        copy.querySelectorAll('mark').forEach((mark) => (mark.textContent = `[${mark.textContent}]`));
        return copy.textContent;
      }),
  };
}

async function open(query: string) {
  const created = await create(query);
  created.sheet.show(created.opener);
  await expect.element(dialog()).toBeVisible();
  return created;
}

/** What the sheet, and nothing inside it, asks for. */
function listen<T extends CustomEvent<unknown>>(type: string) {
  const listener = vi.fn((event: Event) => (event as T).detail as T['detail']);
  document.body.addEventListener(type, listener);
  onTestFinished(() => document.body.removeEventListener(type, listener));
  return listener;
}

const dialog = () => page.getByRole('dialog', { name: 'Find an interval by name' });
const field = () => page.getByRole('textbox', { name: 'Interval name' });
const status = () => page.getByRole('status');

describe('xc-name-search-sheet (FROM-4)', () => {
  it('lists the intervals with a name that contains the text, by ascending size', async () => {
    const { rows } = await open('green');

    expect(rows()).toEqual([
      '5/4, narrow green step, red step, first leap of the cat, 386.3 cents',
      '3/2, wide green step, blue leap, 702.0 cents',
      '27/16, long green step that needs more than one line, because it has so many words, Zoë’s leap, 905.9 cents',
    ]);
    await expect.element(status()).toHaveTextContent('3 intervals');
  });

  it('highlights what matches, in the names that match, which come first', async () => {
    const { names } = await open('LEAP');

    expect(names()).toEqual([
      'first [leap] of the cat, red step, narrow green step',
      'crooked [leap]',
      'blue [leap], wide green step',
      'Zoë’s [leap], long green step that needs more than one line, because it has so many words',
    ]);
  });

  it.each(['', '  '])('lists all intervals that have a name while the field is empty: "%s"', async (query) => {
    const { rows, names } = await open(query);

    expect(rows()).toHaveLength(7);
    expect(names()[1]).toBe('red step, narrow green step, first leap of the cat');
    await expect.element(status()).toHaveTextContent('7 intervals');
    await expect.element(field()).toHaveAttribute('placeholder', 'For example: third');
  });

  it('says that there is only one', async () => {
    await open('circle');

    await expect.poll(() => status().element().textContent.trim()).toBe('1 interval');
  });

  it('says that there is none', async () => {
    const { rows } = await open(' square ');

    await expect.element(status()).toHaveTextContent('No interval is named “square”. Try a shorter word.');
    expect(rows()).toEqual([]);
    expect(page.getByRole('list').elements()).toEqual([]);
  });

  it('shows the sizes in the chosen unit, also after a change (UNIT-1)', async () => {
    const { sheet, rows, chooseUnit } = await open('circle');
    await expect.element(page.getByText('1200.0¢')).toBeVisible();

    chooseUnit({ kind: 'edo', edo: 31 });
    await sheet.updateComplete;

    expect(rows()).toEqual(['2/1, circle, 31 steps of 31-EDO, 0.0 cents']);
    expect(sheet.shadowRoot!.querySelector('.size')!.textContent.trim()).toBe('31\\31 0.0¢');
  });

  it('takes the focus with its text selected, so that typing replaces it', async () => {
    const onChange = listen<XcNameSearchSheetChange>('xc-change');
    await open('step');
    expect(focusedElement()).toBe(field().element());

    await userEvent.keyboard('c');

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveReturnedWith({ value: 'c' });
  });

  it('follows the text, and starts at the top again', async () => {
    const { sheet, rows } = await open('');
    const list = sheet.shadowRoot!.querySelector('ul')!;
    list.style.height = '80px';
    list.scrollTop = 100;
    expect(list.scrollTop).toBe(100);

    sheet.query = 'step';
    await sheet.updateComplete;

    expect(rows()).toHaveLength(4);
    expect(list.scrollTop).toBe(0);
  });

  it('gives the interval that is tapped, closes, and returns the focus', async () => {
    const { opener } = await open('leap');
    const onSelect = listen<XcNameSearchSheetSelect>('xc-select');

    (page.getByRole('button', { name: /^27\/16/ }).element() as HTMLElement).click();

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveReturnedWith({ ratio: ratio(27, 16) });
    await expect.element(dialog()).not.toBeInTheDocument();
    expect(focusedElement()).toBe(opener);
  });

  it('has rows only while it is open: there are hundreds', async () => {
    const { sheet, opener, rows } = await create('');
    expect(rows()).toEqual([]);

    sheet.show(opener);
    await expect.poll(rows).toHaveLength(7);

    sheet.close();
    await expect.poll(rows).toEqual([]);
  });
});
