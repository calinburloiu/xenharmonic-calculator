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
import { NameIndex } from '../core/interval-names.ts';
import { ratio } from '../core/ratio.ts';
import type { Services } from './contexts.ts';
import type { XcNameSearchSheetChange, XcNameSearchSheetSelect } from './xc-name-search-sheet.ts';
import './xc-name-search-sheet.ts';

// The names in these tests are invented: the real ones have another license than the code

afterEach(() => document.body.replaceChildren());

async function create(query: string, services: Partial<Services> = {}) {
  const parent = document.createElement('div');
  const contexts = provideContexts(parent, services);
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

async function open(query: string, services?: Partial<Services>) {
  const created = await create(query, services);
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

const dialog = () => page.getByRole('dialog', { name: 'Find an interval' });
const field = () => page.getByRole('textbox', { name: 'Name, ratio, number or prime factor' });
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
    await expect.element(field()).toHaveAttribute('placeholder', 'For example: third, 3/2, 7');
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
    const list = sheet.shadowRoot!.querySelector<HTMLElement>('.list')!;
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

/** With digits in their names, and factors. */
const NUMBERS = NameIndex.parse({
  intervals: [
    ['15/14', true, ['long step', 'step 7']],
    ['7/6', true, ['green', 'the 7 cats']],
    ['5/4', true, ['odd', '17 cats']],
    ['49/32', true, ['wide']],
    ['7/4', true, ['blue']],
    ['262144/177147', true, ['crooked']],
  ],
});

describe('xc-name-search-sheet, for an integer (FROM-4)', () => {
  const open7 = () => open('7', { names: NUMBERS });
  /** Each heading with the names of the buttons in its list. */
  const groups = () =>
    page
      .getByRole('heading', { level: 3 })
      .elements()
      .map((heading) => {
        const list = heading.parentElement!.querySelector(`[aria-labelledby="${heading.id}"]`)!;
        return [heading.textContent, ...[...list.querySelectorAll('button')].map((row) => row.ariaLabel)];
      });

  it('groups the intervals by why they were found', async () => {
    await open7();

    await expect.element(status()).toHaveTextContent('5 intervals');
    expect(groups()).toEqual([
      ['2 with 7 as numerator or denominator', '7/6, green, the 7 cats, 266.9 cents', '7/4, blue, 968.8 cents'],
      [
        '2 more with 7 as a prime factor',
        '15/14, long step, step 7, 14 = 2 · 7, 119.4 cents',
        '49/32, wide, 49 = 7 to the power of 2, 737.7 cents',
      ],
      ['1 more with “7” in a name', '5/4, 17 cats, odd, 386.3 cents'],
    ]);
  });

  it('has no "more" in its first heading', async () => {
    await open('17', { names: NUMBERS });

    expect(groups().map(([heading]) => heading)).toEqual(['1 with “17” in a name']);
  });

  it('marks what was found, also in the names of the other groups, which keep their order there', async () => {
    const { sheet, names } = await open7();

    expect(names()).toEqual(['green, the [7] cats', 'blue', 'long step, step [7]', 'wide', '1[7] cats, odd']);
    const factors = [...sheet.shadowRoot!.querySelectorAll('.factors')];
    expect(factors.map((line) => line.textContent.trim())).toEqual(['14 = 2 · 7', '49 = 72']);
    expect(factors.map((line) => line.querySelector('mark')!.textContent)).toEqual(['7', '7']);
    const fractions = [...sheet.shadowRoot!.querySelectorAll('xc-fraction')];
    expect(fractions.map(({ stressed }) => stressed)).toEqual([7n, 7n, undefined, undefined, undefined]);
  });

  it('says that there is none, without a list', async () => {
    await open('1001', { names: NUMBERS });

    await expect
      .element(status())
      .toHaveTextContent('No named interval has 1001 as a number, as a prime factor or in a name.');
    expect(page.getByRole('list').elements()).toEqual([]);
  });
});

describe('xc-name-search-sheet, for a ratio (FROM-4)', () => {
  const useButtons = () =>
    page
      .getByRole('button', { name: /^Use/ })
      .elements()
      .map((button) => button.ariaLabel);

  it.each(['3/2', '3:2', ' 03 / 2 '])('finds the interval of "%s", with nothing marked', async (query) => {
    const { rows, names } = await open(query);

    expect(rows()).toEqual(['3/2, wide green step, blue leap, 702.0 cents']);
    expect(names()).toEqual(['wide green step, blue leap']);
    await expect.poll(() => status().element().textContent.trim()).toBe('1 interval');
    expect(useButtons()).toEqual([]);
  });

  it.each([
    ['6/4', 1, '6/4 is the same as 3/2.', 'Use 6/4'],
    ['27/8', 1, '27/8 is an octave above 27/16.', 'Use 27/8'],
    ['41/35', 0, '41/35 has no name in the Xenharmonic Wiki’s gallery.', 'Use 41/35'],
    ['51/41', 0, '51/41 has no name in the Xenharmonic Wiki’s gallery.', 'Use 51/41'],
  ])('offers to use %s as it is', async (query, count, text, name) => {
    const { rows } = await open(query);

    expect(rows()).toHaveLength(count);
    await expect.element(status()).toHaveTextContent(text);
    expect(useButtons()).toEqual([name]);
  });

  it('gives the ratio as it was typed, closes, and returns the focus', async () => {
    const { opener } = await open('6/4');
    const onSelect = listen<XcNameSearchSheetSelect>('xc-select');

    (page.getByRole('button', { name: 'Use 6/4' }).element() as HTMLElement).click();

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveReturnedWith({ ratio: ratio(6, 4) });
    await expect.element(dialog()).not.toBeInTheDocument();
    expect(focusedElement()).toBe(opener);
  });

  it('shortens long numbers, and screen readers get their length', async () => {
    const { sheet } = await open(`${'9'.repeat(60)}/7`);

    const [shown, spoken] = [...sheet.shadowRoot!.querySelectorAll('[role="status"] span')];
    expect(shown!.textContent).toBe('999\u2009999…999/7 has no name in the Xenharmonic Wiki’s gallery.');
    expect(shown!.ariaHidden).toBe('true');
    expect(spoken!.textContent).toBe('60-digit number/7 has no name in the Xenharmonic Wiki’s gallery.');
    expect(useButtons()).toEqual(['Use 60-digit number/7']);
    expect(sheet.shadowRoot!.querySelector('.use')!.textContent.trim()).toBe('Use 999\u2009999…999/7');
  });
});

describe('Enter in the field of xc-name-search-sheet (FROM-4)', () => {
  const press = (init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', {
      key: 'Enter',
      bubbles: true,
      composed: true,
      cancelable: true,
      ...init,
    });
    field().element().dispatchEvent(event);
    return event;
  };

  it.each([
    ['6/4', ratio(6, 4)],
    ['3/2', ratio(3, 2)],
    ['41:35', ratio(41, 35)],
  ])('uses %s', async (query, expected) => {
    await open(query);
    const onSelect = listen<XcNameSearchSheetSelect>('xc-select');

    const event = press();

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveReturnedWith({ ratio: expected });
    expect(event.defaultPrevented).toBe(true); // or it presses the button that has the focus again
    await expect.element(dialog()).not.toBeInTheDocument();
  });

  it.each(['', '3', 'step', '3/0', `${'9'.repeat(61)}/2`])('does nothing for "%s"', async (query) => {
    await open(query);
    const onSelect = listen<XcNameSearchSheetSelect>('xc-select');

    press();

    expect(onSelect).not.toHaveBeenCalled();
    await expect.element(dialog()).toBeVisible();
  });

  it('does nothing while it is still held from opening the sheet', async () => {
    await open('6/4');
    const onSelect = listen<XcNameSearchSheetSelect>('xc-select');

    press({ repeat: true });

    expect(onSelect).not.toHaveBeenCalled();
    await expect.element(dialog()).toBeVisible();
  });
});
