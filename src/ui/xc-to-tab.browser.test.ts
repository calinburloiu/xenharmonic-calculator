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
import { DEFAULT_SEARCH } from '../core/approximation.ts';
import { INITIAL_STATE, type AppState } from '../core/state/app-state.ts';
import './xc-to-tab.ts';
import type { XcToTabChange } from './xc-to-tab.ts';

type To = AppState['to'];

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

/** Shows a tab that gets the values it asks for, as in the app. */
async function show(changed: Partial<To> = {}) {
  const parent = document.createElement('div');
  const contexts = provideContexts(parent);
  const tab = Object.assign(document.createElement('xc-to-tab'), { value: { ...INITIAL_STATE.to, ...changed } });
  parent.addEventListener('xc-change', (event) => {
    tab.value = (event as XcToTabChange).detail.value;
  });
  document.body.append(parent);
  parent.append(tab);
  await tab.updateComplete;
  return { ...contexts, tab };
}

const box = (name: string) => page.getByRole('textbox', { name, exact: true });
const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
const press = (locator: ReturnType<typeof button>) => (locator.element() as HTMLElement).click();
const choose = (name: string) => press(page.getByRole('radio', { name, exact: true }));
const heading = () => page.getByRole('heading', { level: 2 });
/** What the eye gets of it. */
const shownHeading = () => heading().query()?.querySelector('[aria-hidden]')?.textContent;
/** The size buttons of the candidates. */
const plays = () => page.getByRole('list').getByRole('button', { name: /^Play/ }).elements();
const candidates = () => plays().map((play) => /\d+\/\d+/.exec(play.ariaLabel ?? '')?.[0]);
const ratioText = (text: string) => {
  const [numerator = '', denominator = ''] = text.split('/');
  return { numerator, denominator };
};

describe('the input of xc-to-tab (TO-1, TO-5)', () => {
  it('offers cents, steps of an EDO and a ratio, and each keeps its own content', async () => {
    const { tab } = await show();
    const group = page.getByRole('radiogroup', { name: 'Input' });
    await expect.element(group.getByRole('radio', { name: 'Cents' })).toBeChecked();
    await box('Cents').fill('702');

    choose('EDO steps');
    await expect.element(box('Steps')).toHaveValue('10');
    await expect.element(box('EDO')).toHaveValue('31');
    await box('Steps').fill('7');
    await box('EDO').fill('12');
    await expect.element(button('Play 700.0 cents')).toBeVisible();

    choose('Ratio');
    await expect.element(box('Numerator')).toHaveValue('729');
    await expect.element(box('Denominator')).toHaveValue('512');
    await box('Numerator').fill('45');

    choose('Cents');
    await expect.element(box('Cents')).toHaveValue('702');
    expect(tab.value).toEqual({
      ...INITIAL_STATE.to,
      cents: '702',
      steps: '7',
      edo: '12',
      ratio: { numerator: '45', denominator: '512' },
    });
  });

  it('asks for a keyboard with a decimal separator only for cents', async () => {
    await show();
    await expect.element(box('Cents')).toHaveAttribute('inputmode', 'decimal');

    choose('EDO steps');

    await expect.element(box('Steps')).toHaveAttribute('inputmode', 'numeric');
    await expect.element(box('EDO')).toHaveAttribute('inputmode', 'numeric');
  });

  it('plays the size, which is in the unit chosen', async () => {
    const { player, chooseUnit } = await show();
    await expect.element(button('Play 400.0 cents')).toHaveTextContent('400.0¢');

    chooseUnit({ kind: 'edo', edo: 31 });
    await expect.element(button('Play 10 steps of 31-EDO, +12.9 cents')).toBeVisible();
    press(button('Play 10 steps of 31-EDO, +12.9 cents'));

    expect(player.requests).toHaveLength(1);
    const [low, high] = player.requests[0]!.frequencies;
    expect(1200 * Math.log2(high! / low!)).toBeCloseTo(400, 6);
  });

  it.each([
    [{ kind: 'cents', cents: '12000.1' }, 'Cents', 'Enter 0 to 12000 cents.'],
    [{ kind: 'edo', steps: '311' }, 'Steps', 'Enter 0 to 310 steps.'],
    [{ kind: 'edo', steps: '', edo: '12' }, 'Steps', 'Enter 0 to 120 steps.'],
    [{ kind: 'edo', edo: '0' }, 'EDO', 'Enter an EDO from 1 to 9999.'],
  ] as const)('says what is wrong in place of the size: %o', async (changed, name, error) => {
    await show(changed);

    await expect.element(page.getByRole('alert')).toHaveTextContent(error);
    await expect.element(box(name)).toHaveAccessibleDescription(error);
    const boxes = page.getByRole('textbox').elements();
    expect(boxes.filter((textbox) => textbox.ariaInvalid === 'true')).toHaveLength(1);
    expect(button(/^Play/).elements()).toEqual([]);
  });

  it.each([
    { kind: 'cents', cents: '' },
    { kind: 'edo', edo: '' },
    { kind: 'ratio', ratio: ratioText('5/') },
  ] as const)('has no results while it is not valid: %o', async (changed) => {
    const { tab } = await show(changed);

    await expect.element(page.getByText('Enter a size to see the ratios near it.')).toBeVisible();
    expect(heading().elements()).toEqual([]);
    expect(tab.shadowRoot!.querySelector('ul')).toBeNull(); // in WebKit, a locator also finds that of the closed menu
  });

  it('offers to send its ratio to the other tabs that take one (RAT-7)', async () => {
    await show({ kind: 'ratio' });
    await expect.element(button('Ratio menu')).toBeVisible();

    press(button('Ratio menu'));

    await expect.element(button('Send to Operations')).toBeVisible();
    const items = button(/^Send to/).elements();
    expect(items.map((item) => item.ariaLabel)).toEqual(['Send to From Ratio', 'Send to Operations']);
  });
});

describe('the results of xc-to-tab (TO-2)', () => {
  it('lists the candidates near 400¢, the simplest first, with their errors', async () => {
    await show();

    await expect.element(button('Play 5/4, 386.3 cents')).toBeVisible();
    expect(candidates()).toEqual([
      ...['5/4', '33/26', '44/35', '49/39', '63/50'],
      ...['80/63', '81/64', '91/72', '121/96', '125/99'],
    ]);
    await expect.element(page.getByText('error −13.7 cents')).toBeInTheDocument();
  });

  it('are a list for VoiceOver, too, which Safari drops without its style (GEN-1)', async () => {
    const { tab } = await show();

    expect(tab.shadowRoot!.querySelector('ul')!.getAttribute('role')).toBe('list');
  });

  it('start at the top again for a new search', async () => {
    const { tab } = await show();
    const results = tab.shadowRoot!.querySelector<HTMLElement>('.results')!;
    results.style.cssText = 'height: 80px; overflow: auto'; // as on a phone on its side while the keyboard is open
    results.scrollTop = 100;
    expect(results.scrollTop).toBe(100);

    await box('Cents').fill('702');

    await expect.element(button('Play 3/2, 702.0 cents')).toBeInTheDocument();
    expect(results.scrollTop).toBe(0);
  });

  it('lists only simpler ones near 729/512', async () => {
    await show({ kind: 'ratio' });

    await expect.element(button(/^Play 10\/7/)).toBeVisible();
    expect(candidates()).toEqual(['10/7', '56/39', '63/44', '64/45', '77/54', '78/55', '91/64', '99/70', '125/88']);
  });

  it.each([
    [{}, '10 ratios near 400¢', '10 ratios near 400 cents'],
    [{ cents: ' 400,0 ' }, '10 ratios near 400,0¢', '10 ratios near 400,0 cents'],
    [{ kind: 'edo' }, '8 ratios near 10\\31', '8 ratios near 10 steps of 31-EDO'],
    [{ kind: 'ratio' }, '9 simpler ratios near 729/512', '9 simpler ratios near 729/512'],
    [{ kind: 'ratio', ratio: ratioText('45/32') }, '1 simpler ratio near 45/32', '1 simpler ratio near 45/32'],
    [
      { kind: 'ratio', ratio: ratioText(`${'9'.repeat(13)}/${'9'.repeat(13)}`) },
      `No simpler ratio near ${'9'.repeat(13)}/${'9'.repeat(13)}`,
      'No simpler ratio near 13-digit number/13-digit number',
    ],
  ] as const)('counts them, and repeats the input as it was typed: %o', async (changed, text, spoken) => {
    await show(changed);

    await expect.element(heading()).toHaveAccessibleName(spoken);
    await expect.poll(shownHeading).toBe(text);
  });

  it('counts a single one, also in another unit', async () => {
    const { chooseUnit } = await show({ search: { ...DEFAULT_SEARCH, maximum: 5 } });
    chooseUnit({ kind: 'edo', edo: 31 });

    await expect.poll(shownHeading).toBe('1 ratio near 400¢');
  });

  it('says which settings are in use', async () => {
    await show({ search: { ...DEFAULT_SEARCH, tolerance: 20, primes: [3, 5, 7] } });

    await expect.element(page.getByText('±20¢, primes 3, 5, 7, up to 128')).toBeVisible();
    await expect.element(page.getByText('tolerance 20 cents, primes 3, 5, 7, up to 128')).toBeInTheDocument();
  });

  it.each([
    [
      { kind: 'edo', steps: '1', search: { ...DEFAULT_SEARCH, tolerance: 2, primes: [2, 3, 5] } },
      'No ratio near 1\\31',
      'Allow a larger tolerance, more primes or a higher maximum.',
    ],
    [
      { kind: 'ratio', ratio: ratioText('5/4') },
      'No simpler ratio near 5/4',
      'A larger tolerance, more primes or a higher maximum may find one.',
    ],
    [{ kind: 'ratio', ratio: ratioText('1/1') }, 'No simpler ratio near 1/1', '1/1 is the simplest ratio.'],
    [{ kind: 'ratio', ratio: ratioText('6/6') }, 'No simpler ratio near 6/6', '1/1 is the simplest ratio.'],
  ] as const)('says what to do when it finds none: %o', async (changed, header, text) => {
    const { tab } = await show(changed);

    await expect.poll(shownHeading).toBe(header);
    await expect.element(page.getByText(text)).toBeVisible();
    expect(tab.shadowRoot!.querySelector('ul')).toBeNull(); // in WebKit, a locator also finds that of the closed menu
  });

  it('tells screen readers once the input has not changed for a while', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { tab } = await show();
    const spoken = () => tab.shadowRoot!.querySelector('[aria-live="polite"]')!.textContent;
    expect(spoken()).toBe('');

    const type = async (cents: string) => {
      tab.value = { ...tab.value, cents };
      await tab.updateComplete;
    };
    await type('70');
    vi.advanceTimersByTime(400);
    await type('701');
    vi.advanceTimersByTime(499);
    await tab.updateComplete;
    expect(spoken()).toBe('');
    vi.advanceTimersByTime(1);
    await tab.updateComplete;

    expect(spoken()).toMatch(/^\d+ ratios near 701 cents$/);
  });
});

describe('a long list in xc-to-tab', () => {
  const MANY = { search: { ...DEFAULT_SEARCH, tolerance: 100, maximum: 300 } };
  const more = () => button('Show 50 more');

  it('has 50 candidates, and 50 more each time that the button is pressed', async () => {
    await show(MANY);
    await expect.element(more()).toBeVisible();
    await expect.poll(shownHeading).toBe('114 ratios near 400¢');
    expect(plays()).toHaveLength(50);

    press(more());
    await expect.poll(() => plays().length).toBe(100);
    press(more());
    await expect.poll(() => plays().length).toBe(114);

    await expect.element(more()).not.toBeInTheDocument();
  });

  it('moves the focus to the first new one, because the button may go away', async () => {
    await show(MANY);
    await expect.element(more()).toBeVisible();

    press(more());

    await expect.poll(() => plays().length).toBe(100);
    await expect.poll(focusedElement).toBe(plays()[50]);
  });

  it.each([
    ['ignores the second click of a double click on the button', 300, 1, 0],
    ['plays a new one with a later tap', 600, 1, 1],
    ['plays a new one with the keyboard at once', 300, 0, 1],
  ])('%s', async (_, delay, detail, count) => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
    const { player } = await show(MANY);
    await expect.element(more()).toBeVisible();
    press(more());
    await expect.poll(() => plays().length).toBe(100);

    now.mockReturnValue(1000 + delay);
    plays()[50]!.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, detail }));

    expect(player.requests).toHaveLength(count);
  });

  it('starts with 50 again for a new search', async () => {
    await show(MANY);
    await expect.element(more()).toBeVisible();
    press(more());
    await expect.poll(() => plays().length).toBe(100);

    await box('Cents').fill('401');

    await expect.poll(() => plays().length).toBe(50);
  });

  it('has no button for 50 or fewer', async () => {
    await show();

    await expect.element(button('Play 5/4, 386.3 cents')).toBeVisible();
    expect(more().elements()).toEqual([]);
  });
});
