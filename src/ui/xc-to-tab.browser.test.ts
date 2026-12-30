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
/** What opens each candidate. */
const openers = () =>
  page
    .getByRole('list')
    .getByRole('button', { name: /, error / })
    .elements() as HTMLElement[];
const opened = () => openers().flatMap((opener, i) => (opener.ariaExpanded === 'true' ? [i] : []));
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
    expect(items.map((item) => item.ariaLabel)).toEqual(['Send to From Ratio', 'Send to Operations', 'Send to Chord']);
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
    await expect.element(button('5/4, error −13.7 cents')).toBeVisible();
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
    await expect.poll(focusedElement).toBe(openers()[50]);
  });

  it.each([
    ['ignores the second click of a double click on the button', 300, 1, 0],
    ['plays a new one with a later tap', 600, 1, 1],
    ['plays a new one with the keyboard at once', 300, 0, 1],
  ])('%s', async (_, delay, detail, count) => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
    const { player } = await show(MANY);
    await expect.element(more()).toBeVisible();
    const { x, y } = more().element().getBoundingClientRect();
    press(more());
    await expect.poll(() => plays().length).toBe(100);

    now.mockReturnValue(1000 + delay);
    const place = { clientX: x + 5, clientY: y + 5 };
    plays()[50]!.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, detail, ...place }));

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

describe('an open candidate in xc-to-tab (TO-3)', () => {
  const top = (element: Element) => element.getBoundingClientRect().top;
  /** Until the tab has scrolled. */
  const nextFrames = async () => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  };
  /** In WebKit, a locator also finds the button in the closed menu. */
  const copy = (ratio: string) => button(`Copy ${ratio}`);

  /** With 320 px for the tab, which then scrolls. */
  async function showLow(changed: Partial<To> = {}) {
    const shown = await show(changed);
    shown.tab.style.height = '320px';
    await expect.poll(() => openers().length).toBeGreaterThan(5);
    return { ...shown, scroller: shown.tab.shadowRoot!.querySelector<HTMLElement>('.scroller')! };
  }

  it('shows its details, and only one is open at a time', async () => {
    await show();
    await expect.poll(() => openers().length).toBe(10);
    expect(opened()).toEqual([]);

    openers()[0]!.click();
    await expect.poll(opened).toEqual([0]);
    await expect.element(copy('5/4').first()).toBeVisible();
    await expect.element(page.getByText('narrow green step')).toBeVisible();

    openers()[2]!.click();
    await expect.poll(opened).toEqual([2]);
    await expect.element(copy('44/35').first()).toBeVisible();
    expect(copy('5/4').elements()).toEqual([]);

    openers()[2]!.click();
    await expect.poll(opened).toEqual([]);
  });

  it('is closed by a new search, and by nothing else', async () => {
    const { chooseUnit } = await show({ search: { ...DEFAULT_SEARCH, tolerance: 100, maximum: 300 } });
    await expect.poll(() => openers().length).toBe(50);
    openers()[0]!.click();
    await expect.poll(opened).toEqual([0]);

    chooseUnit({ kind: 'edo', edo: 31 });
    press(button('Show 50 more'));
    await expect.poll(() => openers().length).toBe(100);
    expect(opened()).toEqual([0]);

    await box('Cents').fill('401');
    await expect.poll(() => openers().length).toBe(50);
    expect(opened()).toEqual([]);
  });

  it('is what its menu plays, and not the input (SND-1)', async () => {
    const { player } = await show({ kind: 'ratio' });
    await expect.poll(() => openers().length).toBe(9);
    openers()[1]!.click();
    await expect.element(button('More…, 56/39')).toBeVisible();
    press(button('More…, 56/39'));
    await expect.element(page.getByRole('dialog', { name: 'Ratio 56/39' })).toBeVisible();

    press(button('Harmonic').last()); // the first one is in the closed menu of the input

    expect(player.requests.map(({ mode }) => mode)).toEqual(['together']);
    const [low, high] = player.requests[0]!.frequencies;
    expect(high! / low!).toBeCloseTo(56 / 39, 9);
    await expect.poll(() => plays().findIndex(({ ariaPressed }) => ariaPressed === 'true')).toBe(1);
    expect(page.getByRole('dialog').elements()).toEqual([]);
  });

  it('can be sent to the other tabs that take a ratio (RAT-7)', async () => {
    const { tab } = await show();
    const sent = vi.fn((event: Event) => (event as CustomEvent<unknown>).detail);
    tab.addEventListener('xc-send', sent);
    await expect.poll(() => openers().length).toBe(10);
    openers()[0]!.click();
    await expect.element(button('More…, 5/4')).toBeVisible();
    press(button('More…, 5/4'));
    await expect.element(button('Send to Operations')).toBeVisible();
    const items = button(/^Send to/).elements();
    expect(items.map((item) => item.ariaLabel)).toEqual(['Send to From Ratio', 'Send to Operations', 'Send to Chord']);

    press(button('Send to Operations'));

    expect(sent).toHaveReturnedWith({ ratio: { numerator: 5n, denominator: 4n }, target: 'operations' });
  });

  it('stays under the finger when one above it closes', async () => {
    const { scroller } = await showLow();
    openers()[0]!.click();
    await expect.poll(opened).toEqual([0]);
    scroller.scrollTop = top(openers()[1]!) - top(scroller) - 10;
    const place = top(openers()[1]!);
    expect(place - top(scroller)).toBeLessThan(12);

    openers()[1]!.click();

    await expect.poll(opened).toEqual([1]);
    await nextFrames();
    expect(Math.abs(top(openers()[1]!) - place)).toBeLessThanOrEqual(1);
  });

  it('is scrolled to as far as there is room, its line first', async () => {
    const { tab, scroller } = await showLow();
    const row = () => tab.shadowRoot!.querySelectorAll('xc-ratio-row')[1]!;
    const isVisible = () => {
      const { top, bottom } = row().getBoundingClientRect();
      const outer = scroller.getBoundingClientRect();
      return top >= outer.top - 1 && bottom <= outer.bottom + 1;
    };
    for (const [height, isWhole] of [
      [320, true],
      [150, false],
    ] as const) {
      tab.style.height = `${height}px`;
      scroller.scrollTop = 0;
      row().scrollIntoView({ block: 'end' });
      openers()[1]!.click();

      await expect.poll(opened).toEqual([1]);
      await nextFrames();
      expect(isVisible()).toBe(isWhole);
      const line = top(openers()[1]!) - top(scroller);
      expect(line).toBeGreaterThanOrEqual(5); // room for the focus ring
      expect(line).toBeLessThanOrEqual(isWhole ? height - 60 : 7);

      openers()[1]!.click();
      await expect.poll(opened).toEqual([]);
    }
  });

  it('is scrolled to its line if that was cut off and the row is higher than the visible part', async () => {
    const { tab, scroller } = await showLow();
    tab.style.height = '150px';
    scroller.scrollTop += top(openers()[3]!) - top(scroller) + 30;
    expect(top(openers()[3]!) - top(scroller)).toBeLessThan(-25);

    openers()[3]!.click();

    await expect.poll(opened).toEqual([3]);
    await nextFrames();
    const line = top(openers()[3]!) - top(scroller);
    expect(line).toBeGreaterThanOrEqual(5); // room for the focus ring
    expect(line).toBeLessThanOrEqual(7);
  });

  it('does not drift where the size is higher than the button', async () => {
    const { tab, scroller, chooseUnit } = await showLow({
      cents: '11000',
      search: { ...DEFAULT_SEARCH, tolerance: 100, maximum: 10000 },
    });
    tab.style.setProperty('--xc-text-s', '60px'); // for "Too high to play"
    chooseUnit({ kind: 'edo', edo: 9999 });
    const row = () => tab.shadowRoot!.querySelectorAll('xc-ratio-row')[2]!;
    await expect.poll(() => top(openers()[2]!) - top(row())).toBeGreaterThan(2);
    scroller.scrollTop += top(row()) - top(scroller) - 6; // where opening it doesn't scroll
    const place = top(row());

    openers()[2]!.click();
    await expect.poll(opened).toEqual([2]);
    await nextFrames();
    openers()[2]!.click();
    await expect.poll(opened).toEqual([]);
    await nextFrames();

    expect(Math.abs(top(row()) - place)).toBeLessThanOrEqual(1);
  });

  it('protects what is above the list, too, which moves down when the last candidate closes', async () => {
    const { tab } = await show();
    await expect.poll(() => openers().length).toBe(10);
    const { x, y } = openers()[1]!.getBoundingClientRect();
    openers()[1]!.click();
    await expect.poll(opened).toEqual([1]);

    const at = { clientX: x + 5, clientY: y + 5 };
    const place = { bubbles: true, composed: true, cancelable: true, detail: 1, ...at };
    page.getByRole('radio', { name: 'Ratio', exact: true }).element().dispatchEvent(new MouseEvent('click', place));

    expect(tab.value.kind).toBe('cents');
  });

  it.each([
    ['ignores the second click of a double click, whatever is there by then', 300, 0, [1]],
    ['opens another one at once', 300, 60, [2]],
    ['is closed by a later tap', 600, 0, []],
  ] as const)('%s', async (_, delay, distance, expected) => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
    await show();
    await expect.poll(() => openers().length).toBe(10);
    const { x, y } = openers()[1]!.getBoundingClientRect();
    const click = (element: Element, clientY: number) =>
      element.dispatchEvent(
        new MouseEvent('click', { bubbles: true, composed: true, detail: 1, clientX: x + 5, clientY }),
      );
    click(openers()[1]!, y + 5);
    await expect.poll(opened).toEqual([1]);

    now.mockReturnValue(1000 + delay);
    click(openers()[distance === 0 ? 1 : 2]!, y + 5 + distance);

    await new Promise(requestAnimationFrame);
    expect(opened()).toEqual(expected);
  });
});

describe('the search settings of xc-to-tab (TO-4)', () => {
  const settings = () => button('Search settings');
  const panel = () => page.getByRole('group', { name: 'Primes allowed as factors' });
  const top = (element: Element) => element.getBoundingClientRect().top;

  /** With the settings open, in a tab of this size. */
  async function showSettings(changed: Partial<To> = {}, width = 390, height = 700) {
    const shown = await show(changed);
    shown.tab.style.cssText = `width: ${width}px; height: ${height}px; font: 15px sans-serif; --xc-touch: 44px`;
    press(settings());
    await expect.element(panel()).toBeVisible();
    return { ...shown, scroller: shown.tab.shadowRoot!.querySelector<HTMLElement>('.scroller')! };
  }

  it('are closed until their button is pressed, which closes them again', async () => {
    await show();
    await expect.element(settings()).toHaveAttribute('aria-expanded', 'false');
    expect(panel().elements()).toEqual([]);

    press(settings());
    await expect.element(panel()).toBeVisible();
    await expect.element(settings()).toHaveAttribute('aria-expanded', 'true');

    press(settings());
    await expect.element(panel()).not.toBeInTheDocument();
    await expect.element(settings()).toHaveAttribute('aria-expanded', 'false');
  });

  it.each([
    ['ignore the second click of a double click on Restore defaults, whatever is there by then', 300, []],
    ['let a later tap through', 600, [0]],
  ])('%s', async (_, delay, expected) => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
    await showSettings();
    await box('Tolerance ±¢').fill('0'); // its error goes away, so the list moves up
    await expect.element(page.getByRole('alert')).toBeVisible();
    now.mockReturnValue(3000);
    const { x, y } = button('Restore defaults').element().getBoundingClientRect();
    const at = { bubbles: true, composed: true, detail: 1, clientX: x + 5, clientY: y + 5 };
    button('Restore defaults').element().dispatchEvent(new MouseEvent('click', at));
    await expect.poll(() => page.getByRole('alert').elements()).toEqual([]);

    now.mockReturnValue(3000 + delay);
    openers()[0]!.dispatchEvent(new MouseEvent('click', at));

    await new Promise(requestAnimationFrame);
    expect(opened()).toEqual(expected);
  });

  it('let a prime be tapped twice quickly', async () => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
    const { tab } = await showSettings();
    now.mockReturnValue(3000);
    const { x, y } = button('17').element().getBoundingClientRect();
    const at = { bubbles: true, composed: true, detail: 1, clientX: x + 5, clientY: y + 5 };

    for (const expected of ['true', 'false']) {
      button('17').element().dispatchEvent(new MouseEvent('click', at));
      await tab.updateComplete;
      await expect.element(button('17')).toHaveAttribute('aria-pressed', expected);
    }
  });

  it('are between the header and the list', async () => {
    await showSettings();

    expect(top(panel().element())).toBeGreaterThan(top(settings().element()));
    expect(top(panel().element())).toBeLessThan(top(openers()[0]!));
  });

  it('apply at once, and a wrong one leaves the last valid one in use', async () => {
    const { tab } = await showSettings();

    await box('Maximum number').fill('5');
    await expect.poll(shownHeading).toBe('1 ratio near 400¢');
    await box('Maximum number').fill('');
    await expect.element(page.getByText('Enter 2 to 10000.')).toBeVisible();

    expect(shownHeading()).toBe('1 ratio near 400¢');
    expect(tab.value).toEqual({ ...INITIAL_STATE.to, search: { ...DEFAULT_SEARCH, maximum: 5 } });
  });

  it('stay as they are while the input is not valid, but can not be seen', async () => {
    await showSettings();
    await box('Tolerance ±¢').fill('0');

    await box('Cents').fill('');
    await expect.element(page.getByText('Enter a size to see the ratios near it.')).toBeVisible();
    expect(settings().elements()).toEqual([]);
    expect(panel().elements()).toEqual([]);

    await box('Cents').fill('702');
    await expect.element(panel()).toBeVisible();
    await expect.element(box('Tolerance ±¢')).toHaveValue('0');
  });

  it('leave the open candidate alone when they open and close, and close it when they change', async () => {
    await show();
    await expect.poll(() => openers().length).toBe(10);
    openers()[1]!.click();
    await expect.poll(opened).toEqual([1]);

    press(settings());
    await expect.element(panel()).toBeVisible();
    press(settings());
    await expect.element(panel()).not.toBeInTheDocument();
    expect(opened()).toEqual([1]);

    press(settings());
    await expect.element(panel()).toBeVisible();
    press(button('17'));
    await expect.poll(opened).toEqual([]);
  });

  it('do not scroll the results to the top when they change, only the input does', async () => {
    const { tab } = await showSettings();
    const results = tab.shadowRoot!.querySelector<HTMLElement>('.results')!;
    results.style.cssText = 'height: 150px; overflow: auto'; // as on a phone on its side while the keyboard is open
    results.scrollTop = 120;

    press(button('17'));
    await expect.element(button('17')).toHaveAttribute('aria-pressed', 'true');
    expect(results.scrollTop).toBeGreaterThan(80);

    await box('Cents').fill('401');
    await expect.poll(shownHeading).toMatch(/401¢$/);
    expect(results.scrollTop).toBe(0);
  });

  /** Presses the primes, one after the other, and expects them not to move. */
  async function expectNoMove(tab: HTMLElementTagNameMap['xc-to-tab'], primes: readonly number[]) {
    const place = top(panel().element());
    for (const prime of primes) {
      press(button(`${prime}`));
      await tab.updateComplete;
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      expect(Math.abs(top(panel().element()) - place), `after ${prime}`).toBeLessThanOrEqual(1.5);
    }
  }

  it.each([
    [0, 700],
    [60, 700],
    [0, 2000], // where nothing scrolls
  ])('stay under the finger when the header changes its height: scrolled by %i of %i px', async (scrolled, height) => {
    const search = { ...DEFAULT_SEARCH, primes: [2, 3, 5, 7] };
    const { tab, scroller } = await showSettings({ search }, 264, height);
    const text = tab.shadowRoot!.querySelector<HTMLElement>('.header div')!;
    scroller.scrollTop = scrolled;
    const heights = new Set<number>();

    for (const primes of [[3], [17, 19], [23, 29, 31], [31, 29, 23], [19, 17], [3], [3, 5, 7]]) {
      heights.add(text.offsetHeight);
      await expectNoMove(tab, primes);
    }
    heights.add(text.offsetHeight);
    expect(heights.size).toBeGreaterThan(1); // or this shows nothing
  });

  it('stay under the finger when the header gets lower and nothing is scrolled', async () => {
    const search = { ...DEFAULT_SEARCH, primes: [2, 3, 5, 7, 17, 19, 23, 29, 31] };
    const { tab, scroller } = await showSettings({ search }, 390, 2000);
    const text = tab.shadowRoot!.querySelector<HTMLElement>('.header div')!;
    const { offsetHeight } = text;

    await expectNoMove(tab, [31, 29, 23, 19, 17, 7, 5, 3]);

    expect(text.offsetHeight).toBeLessThan(offsetHeight); // or this shows nothing
    expect(scroller.scrollTop).toBe(0);
  });

  it.each([
    ['.scroller', 'another input'],
    ['.results', 'another input'],
    ['.scroller', 'the settings close'],
  ])('stay under the finger when the list gets shorter: %s scrolls, until %s', async (area, goneWith) => {
    const { tab } = await showSettings({}, 390, area === '.results' ? 900 : 500); // only one of the two scrolls
    const scrolling = tab.shadowRoot!.querySelector<HTMLElement>(area)!;
    if (area === '.results') {
      scrolling.style.cssText = 'height: 300px; overflow: auto'; // as on a phone on its side while the keyboard is open
    }
    scrolling.scrollTop += top(panel().element()) - top(scrolling) + 60;
    const list = () => tab.shadowRoot!.querySelectorAll('li').length;
    expect(list()).toBe(10);

    await expectNoMove(tab, [2, 3, 5, 7, 11]);
    expect(list()).toBe(0);
    const spare = scrolling.scrollHeight - scrolling.clientHeight - scrolling.scrollTop;
    expect(Math.abs(spare)).toBeLessThanOrEqual(2); // no more room than needed
    const end = () => tab.shadowRoot!.querySelector<HTMLElement>('.results')!.style.getPropertyValue('--end');
    expect(end()).not.toBe('');

    if (goneWith === 'another input') {
      await box('Cents').fill('401');
      await expect.poll(shownHeading).toMatch(/401¢$/);
    } else {
      press(settings());
      await expect.element(panel()).not.toBeInTheDocument();
    }
    expect(end()).toBe('');
  });

  it.each([
    [540, true],
    [250, false],
  ])('are scrolled to as far as there is room, their button first: %i px', async (height, isWhole) => {
    const { tab, scroller } = await showSettings({}, 390, height);
    const isVisible = (element: Element) => {
      const outer = scroller.getBoundingClientRect();
      const { top, bottom } = element.getBoundingClientRect();
      return top >= outer.top - 1 && bottom <= outer.bottom + 1;
    };

    await expect.poll(() => scroller.scrollTop).toBeGreaterThan(0);
    await new Promise(requestAnimationFrame);
    expect(isVisible(tab.shadowRoot!.querySelector('xc-search-settings')!)).toBe(isWhole);
    expect(top(settings().element()) - top(scroller)).toBeGreaterThanOrEqual(5); // room for the focus ring
    expect(isVisible(settings().element())).toBe(true);
  });

  it.each([
    ['their own box', 'Tolerance ±¢', () => settings().element()],
    ['another box', 'Cents', () => box('Cents').element()],
  ])('leave the focus somewhere useful when they close: it was in %s (GEN-1)', async (_, name, expected) => {
    await showSettings();
    (box(name).element() as HTMLElement).focus();

    press(settings());

    await expect.element(panel()).not.toBeInTheDocument();
    expect(focusedElement()).toBe(expected());
  });

  it('keep the focus in the box when their button is tapped (PLT-5)', async () => {
    await show();

    const event = new MouseEvent('mousedown', { bubbles: true, composed: true, cancelable: true });
    settings().element().dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
  });

  it.each([
    ['ignore the second click of a double click', 300, 'true'],
    ['are closed by a later tap', 600, 'false'],
  ])('%s', async (_, delay, expanded) => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
    await show();
    const { x, y } = settings().element().getBoundingClientRect();
    const click = () =>
      settings()
        .element()
        .dispatchEvent(
          new MouseEvent('click', { bubbles: true, composed: true, detail: 1, clientX: x + 5, clientY: y + 5 }),
        );
    click();
    await expect.element(panel()).toBeVisible();

    now.mockReturnValue(1000 + delay);
    click();

    await expect.element(settings()).toHaveAttribute('aria-expanded', expanded);
  });

  it('do not open and close again and again while Enter is held', async () => {
    await show();

    const held = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true });
    settings().element().dispatchEvent(held);

    expect(held.defaultPrevented).toBe(true);
  });
});
