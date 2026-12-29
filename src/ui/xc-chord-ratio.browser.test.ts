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
import { page } from 'vitest/browser';
import { provideContexts } from '../../tests/support/contexts.ts';
import { alsoWithWiderText } from '../../tests/support/wider-text.ts';
import type { RatioText } from '../core/input.ts';
import { INITIAL_STATE } from '../core/state/app-state.ts';
import './tokens.css';
import './xc-chord-ratio.ts';

beforeAll(async () => {
  await Promise.all([400, 600].map((weight) => document.fonts.load(`${weight} 16px 'Archivo Variable'`)));
});
afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

const C4 = 440 * 2 ** (-9 / 12);
const LONG = ['5/4', '531441/524288', '3486784401/2147483648', '147808829414345923316083210206383297601/1'];
const HARMONICS = Array.from({ length: 32 }, (_, i) => `${i + 33}/32`);

const ratioText = (text: string): RatioText => {
  const [numerator = '', denominator = ''] = text.split('/');
  return { numerator, denominator };
};

/** In an app of this size, without its other parts. `textSize` is the factor by which the user has made the text larger. */
async function show(ratios: readonly string[], { width = 390, height = 700, textSize = 1, isTyping = false } = {}) {
  const parent = document.createElement('xc-app'); // only for the tokens: it isn't defined here
  parent.style.cssText = `
    display: grid; grid-template-columns: minmax(0, 1fr); align-items: end; --xc-u: ${textSize}px;
    width: ${width}px; height: ${height}px;
    font: 400 var(--xc-text-m) / 1.35 'Archivo Variable'; font-variant-numeric: tabular-nums; container: app / size`;
  const contexts = provideContexts(parent);
  if (isTyping) {
    contexts.openKeyboard();
  }
  const pane = document.createElement('xc-chord-ratio');
  let value = (pane.ratios = ratios.map(ratioText));
  document.body.append(parent);
  parent.append(pane);
  await pane.updateComplete;
  await nextFrames();
  const root = pane.shadowRoot!;
  return {
    ...contexts,
    parent,
    pane,
    root,
    /** Keeps the ratios that stay the same, as the state of the app does. */
    change: async (index: number, ratio: string) => {
      value = [...value];
      value[index] = ratioText(ratio);
      pane.ratios = value;
      await pane.updateComplete;
    },
    chooseMode: (playMode: 'together' | 'oneAtATime') => contexts.change({ playMode }),
    setBase: (frequency: number) =>
      contexts.change({ baseNote: { ...INITIAL_STATE.settings.baseNote, kind: 'frequency', frequency } }),
    numbers: () => [...root.querySelectorAll<HTMLElement>('.number')],
    chord: () => root.querySelector<HTMLElement>('.chord')!,
    section: () => root.querySelector('section')!,
  };
}

async function nextFrames() {
  for (let i = 0; i < 3; i++) {
    await new Promise(requestAnimationFrame);
  }
}

/** On how many lines these characters of the element are. */
function linesOf(element: Element, start: number, length: number): number {
  const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const tops = new Set<number>();
  let offset = 0;
  while (texts.nextNode()) {
    const text = texts.currentNode as Text;
    for (let i = 0; i < text.length; i++, offset++) {
      if (offset >= start && offset < start + length) {
        const range = document.createRange();
        range.setStart(text, i);
        range.setEnd(text, i + 1);
        tops.add(Math.round(range.getBoundingClientRect().top));
      }
    }
  }
  return tops.size;
}

const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
const press = (name: string) => (button(name).element() as HTMLElement).click();
const group = () => page.getByRole('group');
const alert = () => page.getByRole('alert');
const status = () => page.getByRole('status');
/** With the colons, but without the mark of 1/1. */
const text = (numbers: readonly Element[]) => numbers.map((number) => number.firstElementChild!.textContent).join('');

describe('xc-chord-ratio, the chord ratio (CHD-3, CHD-4)', () => {
  it.each([
    [['5/4', '3/2'], '4:5:6', '4 to 5 to 6, 1/1 is 4', 0],
    [['5/6', '5/4', '3/2'], '10:12:15:18', '10 to 12 to 15 to 18, 1/1 is 12', 1],
    [['5/6'], '5:6', '5 to 6, 1/1 is 6', 1],
  ])('of %j is %s, with a mark under the number of 1/1', async (ratios, shown, spoken, root) => {
    const { numbers } = await show(ratios);

    expect(text(numbers())).toBe(shown);
    await expect.element(group()).toHaveAccessibleName(spoken);
    const mark = page.getByText('1/1', { exact: true }).element().getBoundingClientRect();
    const range = document.createRange();
    const { childNodes } = numbers()[root]!.firstElementChild!;
    range.selectNode([...childNodes].find((node) => node.textContent !== '' && node instanceof Text)!); // not the colon
    const number = range.getBoundingClientRect();
    expect(Math.abs(mark.left + mark.right - number.left - number.right) / 2).toBeLessThanOrEqual(3);
    expect(mark.top).toBeGreaterThan(number.top + 20);
  });

  it('has a region with a heading', async () => {
    await show(['5/4']);

    await expect.element(page.getByRole('region', { name: 'Chord ratio' })).toBeVisible();
    await expect.element(page.getByRole('heading', { name: 'Chord ratio', level: 2 })).toBeVisible();
  });

  it.each([
    ['17 characters', ['11/10', '12/10', '13/10', '14/10', '15/10'], '32px', '100%'], // 10:11:12:13:14:15
    ['18 characters', ['9/8', '10/8', '11/8', '12/8', '13/8', '14/8'], '24px', '100%'], // 8:9:10:11:12:13:14
    ['a number of 12 digits', ['999999999999/1'], '32px', '100%'],
    ['a number of 13 digits', ['9999999999999/1'], '20px', '75%'],
  ])('is as large as fits: %s', async (_, ratios, fontSize, fontStretch) => {
    const { chord } = await show(ratios);

    expect(getComputedStyle(chord())).toMatchObject({ fontSize, fontStretch });
  });

  it('groups the digits of long numbers, and shortens those over 60 digits', async () => {
    const { numbers } = await show(['12345/1', `${'9'.repeat(60)}/17`]);

    expect(text(numbers().slice(0, 2))).toBe('17:209\u2009865:');
    expect(numbers()[2]!.textContent).toMatch(/^999(\u2009999){19}$/);

    const { numbers: longer } = await show([`${'9'.repeat(60)}/17`, '8/11']);
    expect(longer().at(-1)!.textContent).toMatch(/ … .* \(62\u00a0digits\)$/);
  });

  it('wraps after a colon, and long numbers between their groups', async () => {
    const { numbers, chord } = await show(HARMONICS.slice(0, 12), { width: 320 });
    const lines = new Set(numbers().map((number) => Math.round(number.getBoundingClientRect().top)));

    expect(lines.size).toBeGreaterThan(1);
    expect(numbers().every((number) => number.getClientRects().length === 1)).toBe(true);
    expect(chord().scrollWidth).toBeLessThanOrEqual(chord().clientWidth);

    const { numbers: long, chord: longChord } = await show(LONG, { width: 320 });
    expect(long().at(-1)!.getBoundingClientRect().height).toBeGreaterThan(40);
    expect(longChord().scrollWidth).toBeLessThanOrEqual(longChord().clientWidth);
  });

  it('scrolls inside the pane over three lines, also with the arrow keys (GEN-1)', async () => {
    const { chord, pane } = await show(['5/4', '3/2']);
    const { height } = pane.getBoundingClientRect();
    expect(chord().scrollHeight).toBeLessThanOrEqual(chord().clientHeight);
    expect(chord().hasAttribute('tabindex')).toBe(false);

    pane.ratios = HARMONICS.map(ratioText);
    await pane.updateComplete;
    await nextFrames();

    expect(chord().scrollHeight).toBeGreaterThan(chord().clientHeight + 1);
    expect(chord().getAttribute('tabindex')).toBe('0');
    expect(pane.getBoundingClientRect().height).toBeLessThanOrEqual(height + 80);
  });

  it.each([[[]], [['1/1']], [['1/1', '7/7']]])('says that only 1/1 is there: %j', async (ratios) => {
    const { player } = await show(ratios);

    await expect.element(page.getByText('Only 1/1 so far.')).toBeVisible();
    expect(group().elements()).toEqual([]);
    expect(button('Copy chord ratio').elements()).toEqual([]);
    for (const name of ['Harmonic', 'Melodic']) {
      await expect.element(button(name)).toHaveAttribute('aria-disabled', 'true');
      press(name);
    }
    expect(player.requests).toEqual([]);
  });

  it.each([
    ['3/', 'Complete the ratio 3/? first.', 'Complete the ratio 3/? first.'],
    ['5a/7', 'Complete the ratio ?/7 first.', 'Complete the ratio ?/7 first.'],
    [
      `${'1'.repeat(61)}/4`,
      'Complete the ratio 1\u2009111…111/4 first.',
      'Complete the ratio 61-digit number/4 first.',
    ],
  ])('says which ratio is not finished: %s', async (ratio, shown, spoken) => {
    const { player } = await show(['5/4', ratio, '/']);

    await expect.element(page.getByText(shown).first()).toBeVisible();
    await expect.element(page.getByText(spoken).first()).toBeInTheDocument();
    expect(group().elements()).toEqual([]);
    expect(button('Copy chord ratio').elements()).toEqual([]);
    for (const name of ['Harmonic', 'Melodic']) {
      await expect.element(button(name)).toHaveAttribute('aria-disabled', 'true');
      press(name);
    }
    expect(player.requests).toEqual([]);
  });

  it('is announced 500 ms after the last change (GEN-1)', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { root, pane, change } = await show(['5/4', '3/2']);
    const said = () => root.querySelector('[aria-live="polite"]')!.textContent;
    expect(said()).toBe('');

    await change(1, '7/4');
    vi.advanceTimersByTime(400);
    await change(1, '');
    vi.advanceTimersByTime(400);
    await change(1, '6/4');
    vi.advanceTimersByTime(499);
    await pane.updateComplete;
    expect(said()).toBe('');

    vi.advanceTimersByTime(1);
    await pane.updateComplete;
    expect(said()).toBe('4 to 5 to 6, 1/1 is 4');
  });
});

describe('playing in xc-chord-ratio (CHD-6, SND-1, SND-2)', () => {
  it.each([
    ['Harmonic', 'together'],
    ['Melodic', 'oneAtATime'],
  ] as const)('%s plays all notes, from low to high, and stops', async (name, mode) => {
    const { player } = await show(['5/4', '5/6', '3/2', '6/4']);
    const other = name === 'Harmonic' ? 'Melodic' : 'Harmonic';
    await expect.element(button(name)).toHaveAttribute('aria-pressed', 'false');

    press(name);

    expect(player.requests).toEqual([
      { mode, frequencies: [5 / 6, 1, 5 / 4, 3 / 2].map((ratio) => expect.closeTo(C4 * ratio, 6) as number) },
    ]);
    await expect.element(button(name)).toHaveAttribute('aria-pressed', 'true');
    await expect.element(button(other)).toHaveAttribute('aria-pressed', 'false');

    press(name);
    expect(player.current).toBeUndefined();
    await expect.element(button(name)).toHaveAttribute('aria-pressed', 'false');
    expect(player.requests).toHaveLength(1);
  });

  it('switches from one way to the other', async () => {
    const { player } = await show(['5/4', '3/2']);
    press('Harmonic');
    await expect.element(button('Harmonic')).toHaveAttribute('aria-pressed', 'true');

    press('Melodic');

    expect(player.requests.map(({ mode }) => mode)).toEqual(['together', 'oneAtATime']);
    await expect.element(button('Harmonic')).toHaveAttribute('aria-pressed', 'false');
    await expect.element(button('Melodic')).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows when the sound has ended, or something else plays', async () => {
    const { player } = await show(['5/4', '3/2']);
    press('Melodic');
    await expect.element(button('Melodic')).toHaveAttribute('aria-pressed', 'true');
    player.finish();
    await expect.element(button('Melodic')).toHaveAttribute('aria-pressed', 'false');

    press('Melodic');
    await expect.element(button('Melodic')).toHaveAttribute('aria-pressed', 'true');
    player.play({}, { frequencies: [200], mode: 'together' });
    await expect.element(button('Melodic')).toHaveAttribute('aria-pressed', 'false');
  });

  it.each([
    ['another chord', '7/4', false],
    ['an unfinished ratio', '3/', false],
    ['the same chord, written in another way', '6/4', true],
  ])('goes on only while the chord is the same: %s', async (_, ratio, goesOn) => {
    const { player, change } = await show(['5/4', '3/2']);
    press('Melodic');

    await change(1, ratio);

    expect(player.current !== undefined).toBe(goesOn);
  });

  it('goes on when 1/1 is added, which is in the chord already', async () => {
    const { player, change } = await show(['5/4', '3/2']);
    press('Melodic');

    await change(2, '1/1');
    expect(player.current).toBeDefined();
  });

  it('stops when it is removed, as when the user leaves the tab', async () => {
    const { player, pane } = await show(['5/4', '3/2']);
    press('Melodic');
    expect(player.current).toBeDefined();

    pane.remove();

    expect(player.current).toBeUndefined();
  });

  it.each([
    [15_000, 'Some notes are too high to play.'],
    [21, 'Some notes are too low to play.'],
  ])('is not available if a note is not audible: 1/1 at %i Hz', async (frequency, reason) => {
    const { player, setBase } = await show(['5/6', '3/2']);
    expect(page.getByText(/^Some notes/).elements()).toEqual([]);

    setBase(frequency);

    await expect.element(page.getByText(reason)).toBeVisible();
    for (const name of ['Harmonic', 'Melodic']) {
      await expect.element(button(name)).toHaveAttribute('aria-disabled', 'true');
      await expect.element(button(name)).toHaveAccessibleDescription(reason);
      press(name);
    }
    expect(player.requests).toEqual([]);
    await expect.element(group()).toBeVisible();
  });
});

describe('Copy in xc-chord-ratio (CHD-5)', () => {
  it('copies every digit, and says for 1.5 s that it has', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { clipboard, pane, root } = await show(LONG);
    const icon = () => root.querySelector<HTMLElementTagNameMap['xc-icon']>('header xc-icon')!.name;
    expect(icon()).toBe('copy');

    press('Copy chord ratio');

    await expect.element(status()).toHaveTextContent('Copied');
    expect(icon()).toBe('check');
    const terms = clipboard.text.split(':').map(BigInt);
    expect(terms).toHaveLength(5);
    expect(terms[4]).toBe(terms[0]! * 147808829414345923316083210206383297601n);
    vi.advanceTimersByTime(1499);
    await pane.updateComplete;
    expect(icon()).toBe('check');
    vi.advanceTimersByTime(1);
    await pane.updateComplete;
    expect(icon()).toBe('copy');
    expect(status().element().textContent).toBe('');
  });

  it('says that the system has refused, until the next try has an answer', async () => {
    const { clipboard, pane } = await show(['5/4', '3/2']);
    clipboard.isRefused = true;

    press('Copy chord ratio');
    await expect.element(alert()).toHaveTextContent('The chord ratio could not be copied.');
    const heading = page.getByRole('heading').element().getBoundingClientRect();
    const error = alert().element().getBoundingClientRect();
    expect(error.top).toBeGreaterThanOrEqual(heading.bottom);
    expect(error.bottom).toBeLessThanOrEqual(group().element().getBoundingClientRect().top);
    const first = alert().element();

    press('Copy chord ratio');
    await expect.poll(() => alert().query()).not.toBe(first); // a new element, so that it is announced again

    clipboard.isRefused = false;
    press('Copy chord ratio');
    await expect.element(status()).toHaveTextContent('Copied');
    expect(alert().elements()).toEqual([]);
    expect(clipboard.text).toBe('4:5:6');
    await pane.updateComplete;
  });

  it('explains a refusal only when a second tap can no longer follow, because the error moves the button', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
    const { clipboard, pane } = await show(['5/4', '3/2']);
    clipboard.isRefused = true;
    const element = button('Copy chord ratio').element();
    for (const type of ['pointerdown', 'pointerup']) {
      element.dispatchEvent(new PointerEvent(type, { bubbles: true, composed: true }));
    }

    press('Copy chord ratio');
    await vi.advanceTimersByTimeAsync(499);
    await pane.updateComplete;
    expect(alert().elements()).toEqual([]);

    await vi.advanceTimersByTimeAsync(1);
    await pane.updateComplete;
    expect(alert().elements()).toHaveLength(1);
  });
});

describe('xc-chord-ratio while the on-screen keyboard is open (CHD-3, CHD-6, PLT-5)', () => {
  const typing = { isTyping: true, height: 474 };

  it('is one line, with the chord ratio, a play button and Add ratio', async () => {
    const { section, numbers } = await show(['5/4', '3/2'], typing);

    expect(section().getBoundingClientRect().height).toBe(52);
    expect(text(numbers())).toBe('4:5:6');
    await expect.element(group()).toHaveAccessibleName('4 to 5 to 6, 1/1 is 4');
    await expect.element(group()).toHaveAttribute('tabindex', '0');
    const names = page
      .getByRole('button')
      .elements()
      .map((element) => element.ariaLabel);
    expect(names).toEqual(['Play chord', 'Add ratio']);
    await expect.element(page.getByRole('region', { name: 'Chord ratio' })).toBeVisible();
    expect(page.getByRole('heading').elements()).toEqual([]);
  });

  it.each([
    ['a phone on its side', { width: 844, height: 155 }, 44],
    ['the least height with room for a box, too', { width: 844, height: 88 }, 44],
    ['room only for a box', { width: 844, height: 87 }, 0],
  ])('is lower where there is less room: %s', async (_, size, height) => {
    const { section } = await show(['5/4', '3/2'], { isTyping: true, ...size });

    expect(section().getBoundingClientRect().height).toBe(height);
  });

  it('is also one line on a small phone on its side, without the keyboard', async () => {
    const { section } = await show(['5/4', '3/2'], { width: 568, height: 320 });
    expect(section().getBoundingClientRect().height).toBe(52);
    await expect.element(button('Play chord')).toBeVisible();
    await expect.element(button('Add ratio')).toBeVisible();
    expect(button('Harmonic').elements()).toEqual([]);
  });

  it('plays in the mode of the settings, and goes on when the keyboard closes', async () => {
    const { player, chooseMode, closeKeyboard } = await show(['5/4', '3/2'], typing);
    await expect.element(button('Play chord')).toHaveAttribute('aria-pressed', 'false');

    press('Play chord');
    await expect.element(button('Play chord')).toHaveAttribute('aria-pressed', 'true');
    press('Play chord');
    expect(player.current).toBeUndefined();

    chooseMode('oneAtATime');
    await expect.element(button('Play chord')).toHaveAttribute('aria-pressed', 'false');
    press('Play chord');
    await expect.element(button('Play chord')).toHaveAttribute('aria-pressed', 'true');
    const sounding = player.current;
    expect(sounding).toBeDefined();

    closeKeyboard();

    await expect.element(button('Melodic')).toHaveAttribute('aria-pressed', 'true');
    await expect.element(button('Harmonic')).toHaveAttribute('aria-pressed', 'false');
    expect(player.current).toBe(sounding);
    expect(player.requests.map(({ mode }) => mode)).toEqual(['together', 'oneAtATime']);
  });

  it('asks for a new ratio, from the button itself', async () => {
    const { parent } = await show(['5/4', '3/2'], typing);
    const added = vi.fn<(from: EventTarget | undefined) => void>();
    parent.addEventListener('xc-add', (event) => added(event.composedPath()[0]));

    press('Add ratio');

    expect(added.mock.calls).toEqual([[button('Add ratio').element()]]);
  });

  it('asks for none if there are 32 ratios, and says so', async () => {
    const { parent } = await show(HARMONICS, typing);
    const added = vi.fn();
    parent.addEventListener('xc-add', added);
    await expect.element(button('32 ratios is the most')).toHaveAttribute('aria-disabled', 'true');

    press('32 ratios is the most');

    expect(added).not.toHaveBeenCalled();
  });

  it.each([
    [[], 'Only 1/1 so far.'],
    [['5/4', '3/'], 'Complete the ratio 3/? first.'],
  ])('says why there is no chord ratio: %j', async (ratios, message) => {
    const { section } = await show(ratios, { ...typing, width: 320 });

    await expect.element(page.getByText(message).first()).toBeVisible();
    await expect.element(button('Play chord')).toHaveAttribute('aria-disabled', 'true');
    await expect.element(button('Add ratio')).not.toHaveAttribute('aria-disabled');
    expect(section().getBoundingClientRect().height).toBe(52);
  });

  it('keeps each number of an unfinished ratio on one line', async () => {
    const long = '1'.repeat(61);
    for (const textSize of [1, 1.35]) {
      const { root, parent } = await show([`${long}/${long}`], { ...typing, width: 320, height: 300, textSize });
      const message = root.querySelector('.unfinished [aria-hidden]')!;
      expect(message.textContent).toBe('Complete the ratio 1\u2009111…111/1\u2009111…111 first.');

      const [first, second] = [...message.textContent.matchAll(/1\u2009111…111/g)];
      const lines = [first!, second!].map(({ index, 0: number }) => linesOf(message, index, number.length));
      expect(lines, `text ${textSize}`).toEqual([1, 1]);
      parent.remove();
    }
  });

  it.each([
    ['3/', '3/?'],
    ['15/', '15/?'],
    ['/15', '?/15'],
    ['1024/', '1024/?'],
    ['/123456789', '?/123\u2009456\u2009789'],
  ])('keeps a short unfinished ratio on one line: %s', async (ratio, shown) => {
    for (const textSize of [1, 1.1, 1.15, 1.2]) {
      const { root, parent } = await show([ratio], { ...typing, width: 320, textSize });
      const message = root.querySelector('.unfinished [aria-hidden]')!;
      const index = message.textContent.indexOf(shown);
      expect(index).toBeGreaterThan(0);
      expect(linesOf(message, index, shown.length), `text ${textSize}`).toBe(1);
      parent.remove();
    }
  });

  it('says to screen readers why a chord cannot be played', async () => {
    const { setBase } = await show(['3/2'], typing);

    setBase(15_000);

    await expect.element(button('Play chord')).toHaveAttribute('aria-disabled', 'true');
    await expect.element(button('Play chord')).toHaveAccessibleDescription('Some notes are too high to play.');
  });

  it('leaves the focus in the box wherever it is tapped, or the keyboard closes', async () => {
    const { chord, section } = await show(['3/2'], typing);

    for (const element of [button('Play chord').element(), button('Add ratio').element(), chord(), section()]) {
      const mousedown = new MouseEvent('mousedown', { bubbles: true, composed: true, cancelable: true });
      expect(element.dispatchEvent(mousedown)).toBe(false);
    }
  });

  it('scrolls the number of the changed ratio to the middle', async () => {
    const { chord, change, numbers } = await show(HARMONICS.slice(0, 20), typing);
    const distance = (index: number) => {
      const number = numbers()[index]!.getBoundingClientRect();
      const { left, right } = chord().getBoundingClientRect();
      return Math.abs(number.left + number.right - left - right) / 2;
    };
    expect(chord().scrollLeft).toBe(0);
    expect(chord().scrollWidth).toBeGreaterThan(chord().clientWidth);

    await change(9, '83/64'); // between 41/32 and 43/32: now all numbers are twice as large
    await nextFrames();
    expect(numbers()[10]!.textContent).toBe('83:');
    expect(distance(10)).toBeLessThanOrEqual(20);

    await change(20, '1/1'); // a new one: its number is there already, at the start
    await nextFrames();
    expect(chord().scrollLeft).toBe(0);
  });

  it('shows the number of the changed ratio also if the keyboard opens only then', async () => {
    const { chord, change, openKeyboard } = await show(HARMONICS.slice(0, 20));
    await change(12, '91/64');

    openKeyboard();

    await expect.poll(() => chord().scrollLeft).toBeGreaterThan(50);
  });

  it('shows its last number whole, not faded out', async () => {
    const { chord, numbers } = await show(HARMONICS.slice(0, 20), typing);

    chord().scrollLeft = chord().scrollWidth;

    const { right } = numbers().at(-1)!.getBoundingClientRect();
    expect(chord().getBoundingClientRect().right - right).toBeGreaterThanOrEqual(19);
  });
});

describe('the layout of xc-chord-ratio (GEN-1, PLT-5)', () => {
  const CHORDS: readonly (readonly [string, readonly string[]])[] = [
    ['nothing', []],
    ['an unfinished ratio', ['5/4', `${'9'.repeat(60)}/`]],
    ['a triad', ['5/4', '3/2']],
    ['all harmonics', HARMONICS],
    ['long numbers', LONG],
    ['numbers of 12 digits', ['999999999999/999999999998', '3/2']],
    ['numbers over 60 digits', [`${'9'.repeat(60)}/17`, '8/11']],
    ['a note that is too high', ['999/1']],
  ];

  for (const [name, ratios] of CHORDS) {
    it.each([
      [320, 640, false],
      [390, 844, false],
      [568, 320, false],
      [293, 390, false], // the column of a phone on its side
      [320, 395, true],
      [390, 474, true],
      [568, 120, true],
      [844, 88, true],
    ])(`has room for ${name}: %i×%i, typing: %s`, async (width, height, isTyping) => {
      for (const textSize of [1, 1.35]) {
        const { root, parent, section } = await show(ratios, { width, height, isTyping, textSize });
        const isLine = isTyping || width === 568;
        const problems = alsoWithWiderText(parent, () => {
          const outer = section().getBoundingClientRect();
          const parts = [...root.querySelectorAll<HTMLElement>('button, h2, p, .text')];
          const shown = parts.filter((part) => part.offsetWidth > 1);
          return [
            ...shown
              .filter((part) => {
                const { left, right, top, bottom } = part.getBoundingClientRect();
                return left < outer.left || right > outer.right || top < outer.top || bottom > outer.bottom;
              })
              .map((part) => `outside: ${part.className || part.tagName}`),
            ...shown
              .filter((part) => part.scrollWidth > part.clientWidth + 1 || part.scrollHeight > part.clientHeight + 1)
              .map((part) => `too narrow or low: ${part.className || part.tagName}`),
            ...(isLine && ratios.length > 0 && !ratios.at(-1)!.endsWith('/') && outer.height > (height < 300 ? 44 : 52)
              ? [`higher than one line: ${outer.height}`]
              : []),
          ];
        });
        expect(problems, `text ${textSize}`).toEqual([]);
        parent.remove();
      }
    });
  }
});
