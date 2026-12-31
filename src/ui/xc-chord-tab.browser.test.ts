/*
 * Copyright 2026 Călin-Andrei Burloiu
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
import { page } from 'vitest/browser';
import { provideContexts } from '../../tests/support/contexts.ts';
import { Finger } from '../../tests/support/finger.ts';
import { focusedElement } from '../../tests/support/focus.ts';
import type { RatioText } from '../core/input.ts';
import './tokens.css';
import './xc-chord-tab.ts';
import type { XcChordTab, XcChordTabChange } from './xc-chord-tab.ts';

beforeAll(async () => {
  await Promise.all([400, 550, 600].map((weight) => document.fonts.load(`${weight} 16px 'Archivo Variable'`)));
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

const FULL = Array.from({ length: 32 }, (_, i) => `${i + 33}/32`);

const ratioText = (text: string): RatioText => {
  const [numerator = '', denominator = ''] = text.split('/');
  return { numerator, denominator };
};
const textOf = ({ numerator, denominator }: RatioText) => `${numerator}/${denominator}`;

/** Shows a tab that gets the values it asks for. */
async function show(ratios: readonly string[], { height = 700, width = 390, textSize = 1 } = {}) {
  const parent = document.createElement('xc-app'); // only for the tokens: it isn't defined here
  parent.style.cssText = `
    display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); width: ${width}px; height: ${height}px;
    --xc-u: ${textSize}px;
    font: 400 var(--xc-text-m) / 1.35 'Archivo Variable'; container: app / size`;
  const contexts = provideContexts(parent);
  const tab = document.createElement('xc-chord-tab');
  let value = (tab.value = { ratios: ratios.map(ratioText) } as XcChordTab['value']);
  parent.addEventListener('xc-change', (event) => {
    ({ value } = (event as XcChordTabChange).detail);
    queueMicrotask(() => (tab.value = value)); // as in the app, which renders first
  });
  document.body.append(parent);
  parent.append(tab);
  await tab.updateComplete;
  await nextFrames();
  const root = tab.shadowRoot!;
  return {
    ...contexts,
    tab,
    chord: () => value.ratios.map(textOf),
    scroller: root.querySelector<HTMLElement>('.scroller')!,
    rows: () => [...root.querySelectorAll('xc-ratio-row')],
    opened: () => [...root.querySelectorAll('xc-ratio-row')].flatMap((row, index) => (row.open ? [index] : [])),
    /** What opens a row. */
    opener: (index: number) =>
      root.querySelectorAll('xc-ratio-row')[index]!.shadowRoot!.querySelector<HTMLElement>('.main')!,
  };
}

/** Until the tab has scrolled. */
async function nextFrames() {
  for (let i = 0; i < 3; i++) {
    await new Promise(requestAnimationFrame);
  }
}

const box = (name: string) => page.getByRole('textbox', { name, exact: true });
const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
const press = (locator: ReturnType<typeof button>) => (locator.element() as HTMLElement).click();
const add = () => button('Add ratio');
const remove = () => button('Remove from chord');
const undo = () => button('Undo');
const top = (element: Element) => element.getBoundingClientRect().top;
/** Of what can be seen, the text about the removed ratio. */
const removed = () => page.getByText(/^Removed/).elements()[0]?.textContent;

/** A click by the mouse at a place of the window, on whatever is there. */
function clickAt(x: number, y: number) {
  let element = document.elementFromPoint(x, y)!;
  for (let inner; (inner = element.shadowRoot?.elementFromPoint(x, y)) && inner !== element;) {
    element = inner;
  }
  const at = { bubbles: true, composed: true, cancelable: true, detail: 1, clientX: x, clientY: y };
  element.dispatchEvent(new MouseEvent('click', at));
}

function middleOf(element: Element) {
  const { x, y, width, height } = element.getBoundingClientRect();
  return [x + width / 2, y + height / 2] as const;
}

describe('the list of xc-chord-tab (CHD-1, CHD-2)', () => {
  it('has the ratios in the order of the user, and says what they are measured from', async () => {
    const { rows, tab } = await show(['3/2', '5/4', '3/']);

    await expect.element(page.getByText('Measured from 1/1, which is always in the chord.')).toBeVisible();
    expect(rows().map(({ value }) => textOf(value))).toEqual(['3/2', '5/4', '3/']);
    await expect.element(button('3/?, unfinished')).toBeVisible();
    expect(tab.shadowRoot!.querySelector('ul')!.getAttribute('role')).toBe('list'); // or Safari drops it (GEN-1)
  });

  it('says what to do while it is empty', async () => {
    const { tab } = await show([]);

    const advice = 'Add ratios to build a chord. For a major triad, add 5/4 and 3/2.';
    await expect.element(page.getByText(advice)).toBeVisible();
    expect(tab.shadowRoot!.querySelector('ul')).toBeNull();

    press(add());
    await expect.element(page.getByText(advice)).not.toBeInTheDocument();
  });

  it('gives Add ratio the colour of the accent only while it is empty', async () => {
    const { tab } = await show([]);
    const accent = getComputedStyle(add().element()).backgroundColor;

    tab.value = { ratios: [ratioText('5/4')] };
    await tab.updateComplete;

    expect(getComputedStyle(add().element()).backgroundColor).not.toBe(accent);
  });

  it('hides the text above it while the on-screen keyboard is open', async () => {
    const { openKeyboard } = await show(['5/4']);
    const text = page.getByText('Measured from 1/1, which is always in the chord.');
    await expect.element(text).toBeVisible();

    openKeyboard();

    await expect.element(text).not.toBeVisible();
  });

  it.each([
    [2, 700],
    [32, 700],
    [32, 460],
  ])('is all that scrolls, and Add ratio is right under it: %i ratios, %i px', async (count, height) => {
    const { tab, scroller } = await show(FULL.slice(0, count), { height });
    const button = tab.shadowRoot!.querySelector('.add button')!.getBoundingClientRect();

    expect(scroller.scrollHeight > scroller.clientHeight + 1).toBe(count === 32);
    expect(button.top - scroller.getBoundingClientRect().bottom).toBeLessThanOrEqual(8);
    expect(button.bottom).toBeLessThanOrEqual(tab.getBoundingClientRect().bottom - 5); // room for the focus ring
  });
});

describe('the chord ratio in xc-chord-tab (CHD-3)', () => {
  const chordRatio = () => page.getByRole('region', { name: 'Chord ratio' });
  const placeOf = (element: Element) => element.getBoundingClientRect();

  it('follows the list', async () => {
    const { opener, opened } = await show(['5/4', '3/2']);
    await expect.element(page.getByRole('group', { name: '4 to 5 to 6, 1/1 is 4' })).toBeVisible();

    opener(1).click();
    await expect.poll(opened).toEqual([1]);
    await box('Numerator').fill('7');
    await expect.element(page.getByRole('group', { name: '4 to 5 to 14, 1/1 is 4' })).toBeVisible();

    await box('Denominator').fill('');
    await expect.element(chordRatio().getByText('Complete the ratio 7/? first.').first()).toBeVisible();
  });

  it.each([
    [2, 390, 700],
    [32, 390, 700],
    [32, 320, 440],
  ])('is at the bottom, and always whole: %i ratios, %i×%i px', async (count, width, height) => {
    const { tab, scroller } = await show(FULL.slice(0, count), { width, height });
    const pane = placeOf(chordRatio().element());

    expect(pane.bottom).toBeCloseTo(placeOf(tab).bottom, 0);
    expect(pane.top).toBeGreaterThanOrEqual(placeOf(tab.shadowRoot!.querySelector('.add')!).bottom);
    expect(scroller.clientHeight).toBeGreaterThan(90); // one ratio, and the text above it
  });

  it.each([
    [1280, 700],
    [844, 342],
  ])('is beside the list where the app is wide: %i×%i px', async (width, height) => {
    const { scroller } = await show(FULL, { width, height });
    const pane = placeOf(chordRatio().element());

    expect(pane.left).toBeGreaterThan(placeOf(scroller).right);
    expect(pane.top - placeOf(page.getByText(/^Measured from/).element()).top).toBeLessThanOrEqual(0);
    expect(pane.bottom).toBeLessThanOrEqual(height);
  });

  it.each([1, 1.35])('fits beside the list in Safari on its side, with all its parts, text ×%f', async (textSize) => {
    const size = { width: 844, height: 278, textSize };
    const { clipboard, tab } = await show([...FULL.slice(0, 31), '999/1'], size); // one is too high to play
    clipboard.isRefused = true;
    press(button('Copy chord ratio'));
    await expect.element(page.getByText('The chord ratio could not be copied.')).toBeVisible();
    const pane = chordRatio().element();
    if (textSize === 1) {
      expect(pane.scrollHeight).toBeLessThanOrEqual(pane.clientHeight);
    }
    pane.scrollTop = pane.scrollHeight; // with larger text, there is no room for all of it at once

    expect(placeOf(pane).bottom).toBeLessThanOrEqual(placeOf(tab).bottom);
    expect(placeOf(page.getByText(/^Some notes/).element()).bottom).toBeLessThanOrEqual(placeOf(pane).bottom);
    expect(placeOf(page.getByRole('group', { name: /^32 to/ }).element()).height).toBeGreaterThan(40);
  });

  it('is one line under the list on a small phone on its side, where + adds a ratio', async () => {
    const { chord, scroller, opener } = await show(['3/2', '5/4', '7/4'], { width: 568, height: 211 });
    expect(add().elements()).toHaveLength(1);
    expect(placeOf(opener(1)).bottom).toBeLessThanOrEqual(placeOf(scroller).bottom + 6); // only its lower edge is cut off

    press(add());

    expect(chord()).toEqual(['3/2', '5/4', '7/4', '1/1']);
    await expect.element(box('Numerator')).toBeVisible();
    await expect.poll(focusedElement).toBe(box('Numerator').element());
  });

  it('is the only thing under the list while the on-screen keyboard is open, and + adds a ratio', async () => {
    vi.spyOn(performance, 'now').mockReturnValue(1000);
    const { chord, scroller, openKeyboard, player, rows } = await show(FULL.slice(0, 20), { height: 474 });
    openKeyboard();
    await expect.element(button('Play chord')).toBeVisible();
    expect(add().elements()).toHaveLength(1);
    expect(placeOf(chordRatio().element()).top - placeOf(scroller).bottom).toBeCloseTo(0, 0);

    clickAt(...middleOf(add().element()));

    expect(chord()).toHaveLength(21);
    await expect.element(box('Numerator')).toBeVisible();
    await expect.poll(focusedElement).toBe(box('Numerator').element());
    await nextFrames();
    expect(placeOf(rows()[20]!).bottom).toBeLessThanOrEqual(placeOf(scroller).bottom + 1);
    clickAt(...middleOf(add().element())); // the second click of a double click
    expect(chord()).toHaveLength(21);
    clickAt(...middleOf(button('Play chord').element())); // only the place of + is protected
    expect(player.requests).toHaveLength(1);
  });

  it('leaves its place to the box in use where there is no room for both', async () => {
    const { openKeyboard } = await show(['3/2'], { width: 844, height: 87 });
    openKeyboard();

    await expect.poll(() => chordRatio().elements()).toEqual([]);
    expect(add().elements()).toEqual([]);
  });
});

describe('an open ratio of xc-chord-tab (CHD-1)', () => {
  it('is edited under its line, and only one is open at a time', async () => {
    const { chord, opened, opener } = await show(['3/2', '5/4']);
    expect(opened()).toEqual([]);

    opener(0).click();
    await expect.poll(opened).toEqual([0]);
    await box('Numerator').fill('7');
    expect(chord()).toEqual(['7/2', '5/4']);
    await expect.element(button('7/2')).toBeVisible();

    opener(1).click();
    await expect.poll(opened).toEqual([1]);
    await box('Denominator').fill('');
    expect(chord()).toEqual(['7/2', '5/']);
    await expect.element(button('5/?, unfinished')).toBeVisible();

    opener(1).click();
    await expect.poll(opened).toEqual([]);
  });

  it('plays in its own size button what its menu asks for, and can be sent to the other tabs (RAT-7)', async () => {
    const { player, opener } = await show(['3/2', '5/4']);
    opener(1).click();
    await expect.element(button('Ratio menu')).toBeVisible();
    press(button('Ratio menu'));
    await expect.element(button('Send to To Ratio')).toBeVisible();
    const targets = button(/^Send to/)
      .elements()
      .map(({ ariaLabel }) => ariaLabel);
    expect(targets).toEqual(['Send to From Ratio', 'Send to To Ratio', 'Send to Operations']);

    press(button('Harmonic').first()); // the last one is that of the chord

    expect(player.requests.map(({ mode }) => mode)).toEqual(['together']);
    const [low, high] = player.requests[0]!.frequencies;
    expect(high! / low!).toBeCloseTo(5 / 4, 9);
  });

  it('stays under the finger when one above it closes', async () => {
    const { scroller, opened, opener } = await show(FULL, { height: 420 });
    opener(0).click();
    await expect.poll(opened).toEqual([0]);
    await nextFrames();
    scroller.scrollTop += top(opener(1)) - top(scroller) - 20;
    const place = top(opener(1));

    opener(1).click();

    await expect.poll(opened).toEqual([1]);
    await nextFrames();
    expect(Math.abs(top(opener(1)) - place)).toBeLessThanOrEqual(1);
  });

  it('ignores the second click of a double click', async () => {
    vi.spyOn(performance, 'now').mockReturnValue(1000);
    const { opened, opener } = await show(['3/2', '5/4']);
    const at = middleOf(opener(1));

    clickAt(...at);
    await expect.poll(opened).toEqual([1]);
    clickAt(...at);

    await nextFrames();
    expect(opened()).toEqual([1]);
  });

  it('takes over the focus from the box of the one that closes, so that the keyboard stays open (PLT-5)', async () => {
    const { opened, opener } = await show(['3/2', '5/4']);
    opener(0).click();
    await expect.poll(opened).toEqual([0]);
    (box('Denominator').element() as HTMLElement).focus();

    opener(1).click();

    await expect.poll(opened).toEqual([1]);
    await expect.element(box('Numerator')).toHaveValue('5');
    await expect.poll(focusedElement).toBe(box('Numerator').element());
  });

  it('shows the box that has taken over the focus, also where there is no room for its line', async () => {
    const { scroller, opened, opener } = await show(['3/2', '5/4'], { height: 150 });
    opener(0).click();
    await expect.poll(opened).toEqual([0]);
    await nextFrames();
    (box('Denominator').element() as HTMLElement).focus();

    opener(1).click();

    await expect.poll(opened).toEqual([1]);
    await nextFrames();
    const { top, bottom } = box('Numerator').element().getBoundingClientRect();
    const outer = scroller.getBoundingClientRect();
    expect(top).toBeGreaterThanOrEqual(outer.top - 1);
    expect(bottom).toBeLessThanOrEqual(outer.bottom + 1);
  });

  it.each([
    ['its line, when it closes', 'Numerator', 0],
    ['the line of the next one, if it was not in a box', 'Ratio menu', 1],
  ] as const)('leaves the focus in %s (GEN-1)', async (_, name, index) => {
    const { opened, opener } = await show(['3/2', '5/4']);
    opener(0).click();
    await expect.poll(opened).toEqual([0]);
    const control = name === 'Numerator' ? box(name) : button(name);
    (control.element() as HTMLElement).focus();

    opener(index).click();

    await expect.poll(opened).toEqual(index === 0 ? [] : [1]);
    await nextFrames();
    expect(focusedElement()).toBe(opener(index));
  });

  it('does not take the focus from elsewhere', async () => {
    const { opened, opener } = await show(['3/2', '5/4']);

    opener(0).click();
    await expect.poll(opened).toEqual([0]);
    opener(1).click();
    await expect.poll(opened).toEqual([1]);

    await nextFrames();
    expect(focusedElement()).toBe(document.body);
  });
});

describe('Add ratio in xc-chord-tab (CHD-1)', () => {
  it('appends 1/1, opens it, and focuses its numerator', async () => {
    const { chord, opened, opener } = await show(['3/2', '5/4']);
    opener(0).click();
    await expect.poll(opened).toEqual([0]);

    press(add());

    expect(chord()).toEqual(['3/2', '5/4', '1/1']);
    await expect.poll(opened).toEqual([2]);
    await expect.element(box('Numerator')).toHaveValue('1');
    await expect.poll(focusedElement).toBe(box('Numerator').element());
  });

  it('focuses the box within the tap, or iOS does not open the keyboard (PLT-5)', async () => {
    await show(['3/2']);

    press(add());
    const { port1, port2 } = new MessageChannel(); // its event is the next task: all promises of the tap are done
    await new Promise((resolve) => {
      port1.onmessage = resolve;
      port2.postMessage(undefined);
    });

    expect(focusedElement()).toBe(box('Numerator').element());
  });

  it('scrolls to the new ratio', async () => {
    const { rows, scroller } = await show(FULL.slice(0, 20), { height: 600 });

    press(add());

    await expect.poll(() => rows().length).toBe(21);
    await nextFrames();
    const row = rows()[20]!.getBoundingClientRect();
    const outer = scroller.getBoundingClientRect();
    expect(row.top).toBeGreaterThanOrEqual(outer.top);
    expect(row.bottom).toBeLessThanOrEqual(outer.bottom + 1);
  });

  it.each([
    ['ignores the second click of a double click, whatever is there by then', 300, 1],
    ['adds another one with a later click', 600, 2],
  ])('%s', async (_, delay, added) => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
    const { chord } = await show(FULL.slice(0, 20), { height: 500 }); // the button doesn't move
    const at = middleOf(add().element());

    clickAt(...at);
    await nextFrames();
    now.mockReturnValue(1000 + delay);
    clickAt(...at);

    expect(chord()).toHaveLength(20 + added);
  });

  it('protects what comes under the pointer when it moves down', async () => {
    vi.spyOn(performance, 'now').mockReturnValue(1000);
    const { chord } = await show(['3/2']);
    const { left, top, height } = add().element().getBoundingClientRect();
    const at = [left + 30, top + height / 2] as const;

    clickAt(...at);
    await nextFrames();
    expect(document.elementFromPoint(...at)).not.toBeNull();
    for (let y = top + 1; y < top + height; y += 6) {
      clickAt(at[0], y);
    }

    expect(chord()).toEqual(['3/2', '1/1']);
  });

  it('is not available with 32 ratios, and says so', async () => {
    const { chord, opened } = await show(FULL.slice(0, 31));

    press(add());
    expect(chord()).toHaveLength(32);
    const full = button('32 ratios is the most');
    await expect.element(full).toHaveAttribute('aria-disabled', 'true');
    expect((full.element() as HTMLButtonElement).disabled).toBe(false); // or it would drop the focus
    await expect.poll(opened).toEqual([31]);

    press(full);

    await nextFrames();
    expect(chord()).toHaveLength(32);
  });
});

describe('Remove and Undo in xc-chord-tab (CHD-1)', () => {
  async function showOpen(ratios: readonly string[], index: number, size = {}) {
    const shown = await show(ratios, size);
    shown.opener(index).click();
    await expect.poll(shown.opened).toEqual([index]);
    await nextFrames();
    return shown;
  }

  it('puts a row with Undo in the place of the ratio, which brings it back there', async () => {
    const { chord, opened, opener, rows } = await showOpen(['3/2', '7/4', '5/4'], 1);
    const place = top(rows()[1]!);

    press(remove());

    expect(chord()).toEqual(['3/2', '5/4']);
    await expect.poll(removed).toBe('Removed 7/4');
    expect(opened()).toEqual([]);
    const row = undo().element().closest('li')!;
    expect(top(row)).toBeCloseTo(place, 0);
    expect(row.getBoundingClientRect().height).toBeGreaterThanOrEqual(60);
    expect(top(rows()[1]!)).toBeGreaterThan(top(row));
    await expect.poll(focusedElement).toBe(undo().element());
    await expect.element(undo()).toHaveAccessibleDescription('Removed 7/4');
    expect(row).toHaveAttribute('data-unsaved'); // only here, so no update may reload the page

    press(undo());

    expect(chord()).toEqual(['3/2', '7/4', '5/4']);
    await expect.poll(removed).toBeUndefined();
    await expect.poll(focusedElement).toBe(opener(1));
    expect(opened()).toEqual([]);
  });

  it.each([
    ['the last one', ['3/2', '5/4'], 1, 'Removed 5/4', 'Removed 5/4'],
    ['the only one, not finished', ['3/'], 0, 'Removed 3/?', 'Removed 3/?'],
    ['a long one', ['3/2', `${'9'.repeat(60)}/4`], 1, 'Removed 999\u2009999…999/4', 'Removed 60-digit number/4'],
  ])('removes %s, and brings it back as it was', async (_, ratios, index, text, description) => {
    const { chord } = await showOpen(ratios, index);

    press(remove());
    await expect.poll(removed).toBe(text);
    await expect.element(undo()).toHaveAccessibleDescription(description);
    expect(chord()).toEqual(ratios.filter((_, i) => i !== index));

    press(undo());
    expect(chord()).toEqual(ratios);
  });

  it('says how to go on after the last ratio is removed, and still offers Undo', async () => {
    await showOpen(['3/2'], 0);

    press(remove());

    await expect.element(undo()).toBeVisible();
    await expect.element(page.getByText(/^Add ratios to build a chord/)).toBeVisible();
  });

  it('keeps Undo while another ratio changes: neither the ratio is lost, nor the box moves away', async () => {
    const { chord, opened, opener } = await showOpen(['3/2', '7/4', '5/4'], 0);
    press(remove());
    await expect.element(undo()).toBeVisible();
    opener(1).click();
    await expect.poll(opened).toEqual([1]);
    await nextFrames();
    const place = top(button('Increase numerator').element());

    press(button('Increase numerator'));
    await expect.element(box('Numerator')).toHaveValue('6');

    expect(top(button('Increase numerator').element())).toBe(place);
    press(undo());
    expect(chord()).toEqual(['3/2', '7/4', '6/4']);
    await expect.poll(opened).toEqual([2]); // the same ratio as before
  });

  it('leaves a ratio above it open when it brings one back', async () => {
    const { opened, opener } = await showOpen(['3/2', '7/4', '5/4'], 2);
    press(remove());
    await expect.element(undo()).toBeVisible();
    opener(0).click();
    await expect.poll(opened).toEqual([0]);

    press(undo());

    await expect.poll(removed).toBeUndefined();
    expect(opened()).toEqual([0]);
  });

  it('offers Undo only until another ratio is added', async () => {
    const { chord } = await showOpen(['3/2', '7/4'], 0);
    press(remove());
    await expect.element(undo()).toBeVisible();

    press(add());

    await expect.element(undo()).not.toBeInTheDocument();
    expect(chord()).toEqual(['7/4', '1/1']);
  });

  it('offers Undo only for the last ratio that was removed', async () => {
    const { chord, opened, opener } = await showOpen(['3/2', '7/4', '5/4'], 0);
    press(remove());
    await expect.poll(removed).toBe('Removed 3/2');
    opener(1).click();
    await expect.poll(opened).toEqual([1]);

    press(remove());

    await expect.poll(removed).toBe('Removed 5/4');
    expect(undo().elements()).toHaveLength(1);
    press(undo());
    expect(chord()).toEqual(['7/4', '5/4']);
  });

  it('brings a ratio back into a chord that was full', async () => {
    const { chord } = await showOpen(FULL, 3);
    press(remove());
    await expect.element(add()).not.toHaveAttribute('aria-disabled');

    press(undo());

    expect(chord()).toEqual(FULL);
    await expect.element(button('32 ratios is the most')).toBeVisible();
  });

  it('shows the row with Undo where the line of the ratio was scrolled away', async () => {
    const { scroller, rows } = await showOpen(FULL, 10, { height: 360 });
    scroller.scrollTop += top(rows()[10]!) + 100 - top(scroller);

    press(remove());

    await expect.element(undo()).toBeVisible();
    await nextFrames();
    const { top: above, bottom } = undo().element().closest('li')!.getBoundingClientRect();
    expect(above).toBeGreaterThanOrEqual(top(scroller) - 1);
    expect(bottom).toBeLessThanOrEqual(scroller.getBoundingClientRect().bottom + 1);
  });

  it('shows the whole row with Undo after the last one of a list that hardly scrolls is removed', async () => {
    const { scroller } = await showOpen(['5/6', '5/4', '3/2', '7/4'], 3, { height: 330 });

    press(remove());

    await expect.element(undo()).toBeVisible();
    await nextFrames();
    const bottom = scroller.getBoundingClientRect().bottom;
    expect(undo().element().closest('li')!.getBoundingClientRect().bottom).toBeLessThanOrEqual(bottom + 1);
  });

  it('keeps the place when the row of an earlier Undo goes away above it', async () => {
    const { scroller, rows, opened, opener } = await showOpen(FULL, 0, { height: 500 });
    press(remove());
    await expect.element(undo()).toBeVisible();
    opener(9).click();
    await expect.poll(opened).toEqual([9]);
    await nextFrames();
    const place = top(rows()[9]!);
    expect(scroller.scrollTop).toBeGreaterThan(60);

    press(remove());

    await expect.poll(removed).toBe('Removed 43/32');
    await nextFrames();
    expect(Math.abs(top(undo().element().closest('li')!) - place)).toBeLessThanOrEqual(1);
  });

  it.each([
    ['ignore the second click of a double click, whatever is there by then', 300],
    ['let a later click through', 600],
  ])('%s', async (_, delay) => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
    const { player, opened, tab } = await showOpen(['3/2', '7/4', '5/4', '9/8', '11/8', '13/8'], 0);
    const clicked = vi.fn();
    tab.shadowRoot!.querySelector('ul')!.addEventListener('click', clicked);
    now.mockReturnValue(3000);
    const bin = middleOf(remove().element());
    clickAt(...bin);
    await expect.element(undo()).toBeVisible();
    await nextFrames();
    clicked.mockClear();
    now.mockReturnValue(3000 + delay);
    clickAt(...bin);
    await nextFrames();
    expect(opened().length).toBe(delay > 500 ? 1 : 0);

    now.mockReturnValue(5000);
    const place = middleOf(undo().element());
    clickAt(...place);
    await expect.poll(removed).toBeUndefined();
    await nextFrames();
    now.mockReturnValue(5000 + delay);
    clickAt(...place);
    expect(player.requests).toHaveLength(delay > 500 ? 1 : 0); // the size is there
  });

  it('is not pressed again and again while Enter is held, which has just removed a ratio', async () => {
    await showOpen(['3/2', '7/4'], 0);
    press(remove());
    await expect.element(undo()).toBeVisible();

    const held = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true });
    undo().element().dispatchEvent(held);

    expect(held.defaultPrevented).toBe(true);
  });
});

describe('swiping a ratio of xc-chord-tab to the left (CHD-1)', () => {
  const swipe = (line: HTMLElement) => new Finger(line).move(-130).lift();
  const slideOut = () => new Promise((resolve) => setTimeout(resolve, 170));
  const status = (tab: XcChordTab) => tab.shadowRoot!.querySelector('.tab > [role=status]')!;

  it('puts the row with Undo in its place, and nothing moves', async () => {
    const { tab, chord, rows, opener } = await show(['3/2', '7/4', '5/4']);
    const places = rows().map(top);

    swipe(opener(1));

    await expect.poll(chord).toEqual(['3/2', '5/4']);
    await expect.poll(removed).toBe('Removed 7/4');
    expect(top(undo().element().closest('li')!)).toBeCloseTo(places[1]!, 0);
    expect(top(rows()[1]!)).toBeCloseTo(places[2]!, 0);
    await expect.poll(focusedElement).toBe(undo().element());
    expect(status(tab).textContent.trim()).toBe(''); // Undo says it

    press(undo());
    expect(chord()).toEqual(['3/2', '7/4', '5/4']);
    await expect.poll(rows).toHaveLength(3); // its row is a new one
    await expect.poll(focusedElement).toBe(opener(1));
  });

  it('removes an unfinished ratio, and one that is open', async () => {
    const { chord, opened, opener } = await show(['3/', '7/4']);
    opener(0).click();
    await expect.poll(opened).toEqual([0]);

    swipe(opener(0));

    await expect.poll(removed).toBe('Removed 3/?');
    expect(chord()).toEqual(['7/4']);
    expect(opened()).toEqual([]);
  });

  it.each([
    ['above', 0, [1], ['7/4', '5/4']],
    ['below', 2, [1], ['3/2', '7/4']],
  ])('leaves the focus in the number of another row, %s it, and says it (GEN-1)', async (_, index, open, left) => {
    const { tab, chord, opened, opener } = await show(['3/2', '7/4', '5/4']);
    opener(1).click();
    await expect.poll(opened).toEqual([1]);
    const numerator = box('Numerator').element() as HTMLInputElement;
    numerator.focus();
    const region = status(tab);
    let blurs = 0;
    numerator.addEventListener('blur', () => blurs++);

    swipe(opener(index));

    await expect.poll(chord).toEqual(left);
    await expect.poll(removed).toMatch(/^Removed/);
    await nextFrames();
    expect(focusedElement()).toBe(numerator);
    expect(blurs).toBe(0);
    expect(opened()).toEqual(open.map((i) => (index < i ? i - 1 : i)));
    await expect.element(box('Numerator')).toHaveValue('7');
    expect(status(tab)).toBe(region);
    expect(region).toHaveTextContent(index === 0 ? 'Removed 3/2' : 'Removed 5/4');

    press(undo());
    expect(chord()).toEqual(['3/2', '7/4', '5/4']);
    await expect.poll(opened).toEqual([1]);
    await expect.poll(() => region.textContent.trim()).toBe('');
  });

  it('says it again for an equal ratio', async () => {
    const { tab, chord, opened, opener } = await show(['3/2', '3/2', '7/4']);
    opener(2).click();
    await expect.poll(opened).toEqual([2]);
    (box('Numerator').element() as HTMLElement).focus();

    swipe(opener(0));
    await expect.poll(chord).toHaveLength(2);
    await nextFrames();
    const before = status(tab).firstElementChild;
    expect(before).not.toBeNull();
    swipe(opener(0));
    await expect.poll(chord).toHaveLength(1);
    await nextFrames();

    expect(status(tab)).toHaveTextContent('Removed 3/2');
    expect(status(tab).firstElementChild).not.toBe(before);
  });

  it('gives the focus to Undo when it was in the open row, but not in a number', async () => {
    const { opened, opener } = await show(['3/2', '7/4']);
    opener(1).click();
    await expect.poll(opened).toEqual([1]);
    (button('Ratio menu').element() as HTMLElement).focus();

    swipe(opener(0));

    await expect.poll(() => undo().elements()).toHaveLength(1);
    await expect.poll(focusedElement).toBe(undo().element());
    expect(opened()).toEqual([0]);
  });

  it('removes the ratio that was swiped, also when the others move meanwhile', async () => {
    const { chord, opened, opener } = await show(['3/2', '7/4', '5/4', '9/8']);
    opener(0).click();
    await expect.poll(opened).toEqual([0]);
    press(remove());
    await expect.element(undo()).toBeVisible();

    swipe(opener(1)); // 5/4
    press(undo());

    expect(chord()).toEqual(['3/2', '7/4', '5/4', '9/8']);
    await expect.poll(chord).toEqual(['3/2', '7/4', '9/8']);
  });

  it('does nothing when the ratio is gone before it has slid out', async () => {
    const { chord, opened, opener } = await show(['3/2', '7/4', '5/4']);
    opener(1).click();
    await expect.poll(opened).toEqual([1]);

    swipe(opener(1));
    press(remove());
    await slideOut();

    expect(chord()).toEqual(['3/2', '5/4']);
    expect(removed()).toBe('Removed 7/4');
  });

  it('removes the ratio also when the user leaves the tab before it has slid out', async () => {
    const { tab, opener } = await show(['3/2', '7/4']);
    const changes: string[][] = [];
    tab.addEventListener('xc-change', (event) => {
      changes.push((event as XcChordTabChange).detail.value.ratios.map(textOf));
    });

    swipe(opener(0));
    tab.remove();
    await slideOut();

    expect(changes).toEqual([['7/4']]);
  });

  it('keeps a change of a ratio in its row', async () => {
    const { tab, rows, opened, opener } = await show(['3/2', '7/4']);
    const before = rows();
    opener(1).click();
    await expect.poll(opened).toEqual([1]);
    press(button('Increase numerator'));
    await expect.element(box('Numerator')).toHaveValue('8');
    tab.value = { ratios: [...tab.value.ratios, ratioText('9/8')] }; // sent from elsewhere
    await tab.updateComplete;

    expect(rows().slice(0, 2)).toEqual(before);
    expect(rows()).toHaveLength(3);
  });
});

it.each(['Add ratio', 'Remove from chord', 'Undo'])(
  '%s in xc-chord-tab leaves the focus in the box when it is pressed, or the keyboard closes (PLT-5)',
  async (name) => {
    const { opened, opener } = await show(['3/2', '7/4', '5/4']);
    opener(0).click();
    await expect.poll(opened).toEqual([0]);
    if (name === 'Undo') {
      press(remove());
      await expect.element(undo()).toBeVisible();
    }

    const event = new MouseEvent('mousedown', { bubbles: true, composed: true, cancelable: true });
    button(name).element().dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
  },
);
