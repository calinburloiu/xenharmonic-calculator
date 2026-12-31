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
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { provideContexts } from '../../tests/support/contexts.ts';
import { focusedElement } from '../../tests/support/focus.ts';
import { Finger } from '../../tests/support/finger.ts';
import { alsoWithWiderText } from '../../tests/support/wider-text.ts';
import type { RatioText } from '../core/input.ts';
import type { SizeUnit } from '../core/state/app-state.ts';
import './tokens.css';
import './xc-ratio-row.ts';

beforeAll(async () => {
  await Promise.all([400, 600].map((weight) => document.fonts.load(`${weight} 16px 'Archivo Variable'`)));
});
afterEach(() => document.body.replaceChildren());

const CENTS: SizeUnit = { kind: 'cents' };
const inEdo = (edo: number): SizeUnit => ({ kind: 'edo', edo });

/** `textSize` is the factor by which the user has made the text larger. */
interface Options {
  readonly width?: number;
  readonly unit?: SizeUnit;
  readonly textSize?: number;
}

function show(numerator: number, denominator: number, error: number, options: Options = {}) {
  return showRow({ numerator: `${numerator}`, denominator: `${denominator}` }, { error, tolerance: 15 }, options);
}

/** Without an error, as in Chord. */
function showNote(text: string, options: Options = {}) {
  const [numerator, denominator] = text.split('/') as [string, string];
  return showRow({ numerator, denominator }, {}, options);
}

async function showRow(
  value: RatioText,
  search: { readonly error?: number; readonly tolerance?: number },
  { width = 358, unit = CENTS, textSize = 1 }: Options,
) {
  const parent = document.createElement('xc-app'); // only for the tokens: it isn't defined here
  parent.style.cssText = `
    display: block; width: ${width}px; --xc-u: ${textSize}px;
    font: 400 var(--xc-text-m) / 1.35 'Archivo Variable'; font-variant-numeric: tabular-nums`;
  const contexts = provideContexts(parent);
  contexts.chooseUnit(unit);
  const row = Object.assign(document.createElement('xc-ratio-row'), { value, ...search });
  document.body.append(parent);
  parent.append(row);
  await row.updateComplete;
  await new Promise(requestAnimationFrame);
  return { ...contexts, row };
}

const WIDTHS = [264, 288, 328, 358, 361, 370, 380, 382, 386, 390, 394, 398, 404, 412, 420, 428, 437, 572];

const size = (name: string | RegExp = /^Play/) => page.getByRole('button', { name });
const opener = () => page.getByRole('button', { name: /error/ });

describe('xc-ratio-row, a candidate (TO-2, TO-5)', () => {
  it('shows the ratio, its error and its size', async () => {
    const { row } = await show(5, 4, -13.686);

    await expect.element(size('Play 5/4, 386.3 cents')).toHaveTextContent('386.3¢');
    await expect.element(page.getByText('−13.7¢', { exact: true })).toBeVisible();
    await expect.element(page.getByText('5/4', { exact: true })).toBeInTheDocument();
    const needle = row.shadowRoot!.querySelector('xc-ruler')!.shadowRoot!.querySelector<HTMLElement>('.needle')!;
    expect(parseFloat(needle.style.left)).toBeCloseTo((100 * (15 - 13.686)) / 30, 2);
    expect(row.getBoundingClientRect().height).toBeGreaterThanOrEqual(60);
  });

  it('plays the candidate', async () => {
    const { player } = await show(5, 4, -13.686);

    (size().element() as HTMLElement).click();

    expect(player.requests).toHaveLength(1);
    await expect.element(size()).toHaveAttribute('aria-pressed', 'true');
  });

  it('plays the candidate in the mode that its menu has asked for', async () => {
    const { player, row } = await show(5, 4, -13.686);

    row.play('together');

    expect(player.requests.map(({ mode }) => mode)).toEqual(['together']);
    await expect.element(size()).toHaveAttribute('aria-pressed', 'true');
  });

  it.each([
    [359, true],
    [361, false],
  ])('has a size in an EDO on two lines in a list under 360 px: %i px', async (width, isBroken) => {
    await show(5, 4, -13.686, { width, unit: inEdo(31) });

    await expect.element(size(/steps/)).toBeVisible();
    const [steps, offset] = [...size(/steps/).element().querySelectorAll('.line')].map((line) =>
      line.getBoundingClientRect(),
    );
    expect(offset!.top >= steps!.bottom - 1).toBe(isBroken);
  });

  it('asks to be opened and closed, and leaves that to its parent (TO-3)', async () => {
    const { row } = await show(5, 4, -13.686);
    const toggled = vi.fn((event: Event) => event.composedPath()[0]);
    document.body.addEventListener('xc-toggle', toggled, { once: true });
    await expect.element(opener()).toHaveAccessibleName('5/4, error −13.7 cents');

    (opener().element() as HTMLElement).click();

    expect(toggled).toHaveReturnedWith(opener().element());
    await row.updateComplete;
    await expect.element(opener()).toHaveAttribute('aria-expanded', 'false');
  });

  it('shows its details only while it is open (TO-3)', async () => {
    const { row } = await show(5, 4, -13.686);
    row.append('details');
    const shown = () => {
      const range = document.createRange();
      range.selectNodeContents(row);
      return range.getBoundingClientRect().height > 0;
    };
    expect(shown()).toBe(false);

    row.open = true;
    await row.updateComplete;

    await expect.element(opener()).toHaveAttribute('aria-expanded', 'true');
    expect(shown()).toBe(true);
  });

  it('passes the focus on to its first control', async () => {
    const { row } = await show(5, 4, -13.686);

    row.focus();

    expect(focusedElement()).toBe(opener().element());
  });

  it('leaves the focus in the box when it is tapped, so that the on-screen keyboard stays open', async () => {
    await show(5, 4, -13.686);
    const mousedown = new MouseEvent('mousedown', { bubbles: true, composed: true, cancelable: true });

    expect(opener().element().dispatchEvent(mousedown)).toBe(false);
  });

  it('does not open and close all the time while Enter is held', async () => {
    await show(5, 4, -13.686);
    const enter = { key: 'Enter', bubbles: true, composed: true, cancelable: true };

    expect(
      opener()
        .element()
        .dispatchEvent(new KeyboardEvent('keydown', { ...enter, repeat: true })),
    ).toBe(false);
    expect(opener().element().dispatchEvent(new KeyboardEvent('keydown', enter))).toBe(true);
  });

  // The widest that a search can find: 5 digits in a number, 14 octaves, an error of ±100¢
  const WIDEST: readonly (readonly [number, number])[] = [
    [5, 4],
    [10000, 9999],
    [1, 10000],
    [10000, 1],
    [9604, 5],
  ];
  for (const width of WIDTHS) {
    for (const textSize of [1, 1.15, 1.35]) {
      it(`has room for all its parts at ${width} px, text at ${Math.round(textSize * 100)}%`, async () => {
        const problems: string[] = [];
        for (const [numerator, denominator] of WIDEST) {
          for (const unit of [CENTS, inEdo(31), inEdo(9999)]) {
            const { row } = await show(numerator, denominator, -100, { width, unit, textSize });
            const name = `${numerator}/${denominator}, ${JSON.stringify(unit)}`;
            problems.push(...alsoWithWiderText(row, () => problemsIn(row)).map((problem) => `${name}: ${problem}`));
            document.body.replaceChildren();
          }
        }
        expect(problems).toEqual([]);
      });
    }
  }
});

describe('xc-ratio-row, a ratio of a chord (CHD-1)', () => {
  const noteOpener = (name: string) => page.getByRole('button', { name, exact: true });

  it('has the ruler of an octave, and no error', async () => {
    const { row } = await showNote('5/4');

    await expect.element(noteOpener('5/4')).toBeVisible();
    await expect.element(size('Play 5/4, 386.3 cents')).toBeVisible();
    const ruler = row.shadowRoot!.querySelector('xc-ruler')!.shadowRoot!;
    expect(parseFloat(ruler.querySelector<HTMLElement>('.needle')!.style.left)).toBeCloseTo(32.193, 2);
    expect(row.shadowRoot!.querySelector('.error')).toBeNull();
  });

  it.each([
    ['3/', '3/?, unfinished'],
    ['0/4', '?/4, unfinished'],
    [`${'1'.repeat(61)}/4`, '61-digit number/4, unfinished'],
  ])('has no ruler and no size while it is not finished: %s', async (text, name) => {
    const { row } = await showNote(text);

    await expect.element(noteOpener(name)).toBeVisible();
    expect(row.shadowRoot!.querySelector('xc-ruler')).toBeNull();
    expect(size().elements()).toEqual([]);
    expect(row.getBoundingClientRect().height).toBeGreaterThanOrEqual(60);
  });

  // 60 digits, and what is as wide on the line. The list of a chord is at least 288 px wide,
  // or 273 px on a computer, beside its scroll bar
  const WIDEST = [
    '5/4',
    `${'8'.repeat(60)}/${'6'.repeat(60)}`,
    `${'8'.repeat(60)}/1`,
    `1/${'8'.repeat(60)}`,
    '888888888/666666666',
    '88888888/66666',
    '8888888/6666666', // the longest in the larger font
  ];
  for (const width of [273, ...WIDTHS.filter((width) => width >= 288), 300, 316, 344, 644]) {
    for (const textSize of [1, 1.15, 1.35]) {
      it(`has room for all its parts at ${width} px, text at ${Math.round(textSize * 100)}%`, async () => {
        const problems: string[] = [];
        for (const text of WIDEST) {
          for (const unit of [CENTS, inEdo(31), inEdo(9999)]) {
            const { row } = await showNote(text, { width, unit, textSize });
            const name = `${text}, ${JSON.stringify(unit)}`;
            problems.push(...alsoWithWiderText(row, () => problemsIn(row)).map((problem) => `${name}: ${problem}`));
            document.body.replaceChildren();
          }
        }
        expect(problems).toEqual([]);
      });
    }
  }
});

/** What overlaps in the row, sticks out or is too small. */
function problemsIn(row: Element): string[] {
  const root = row.shadowRoot!;
  const boxOf = (element: Element) => element.getBoundingClientRect();
  const problems: string[] = [];
  const rowBox = boxOf(row);
  const fraction = boxOf(root.querySelector('xc-fraction')!);
  const chevron = boxOf(root.querySelector('xc-icon')!);
  const error = root.querySelector('.error');
  const ruler = boxOf(root.querySelector('xc-ruler')!);
  const meter = [ruler, ...(error === null ? [] : [boxOf(error)])];
  const button = root.querySelector('xc-size-button')!.shadowRoot!.querySelector('button')!;
  const texts = [...button.querySelectorAll('.line, small')].map(boxOf);
  if (chevron.left < rowBox.left || chevron.right > fraction.left) {
    problems.push('the chevron has no room');
  }
  if (meter.some(({ left }) => fraction.right > left)) {
    problems.push('the fraction reaches into the ruler or the error');
  }
  if (ruler.width < 48) {
    problems.push(`the ruler has only ${ruler.width} px`);
  }
  if (meter.some(({ right }) => right > boxOf(button).left + 0.5)) {
    problems.push('the ruler or the error reaches into the size');
  }
  if ([...texts, boxOf(button)].some(({ right }) => right > rowBox.right + 0.5)) {
    problems.push('the size sticks out');
  }
  return problems;
}

describe('swiping an xc-ratio-row to the left (CHD-1)', () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] }));
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function showRemovable({ open = false, removable = true, text = '5/4' } = {}) {
    const { row, player } = await showNote(text);
    Object.assign(row, { open, removable });
    row.append(document.createElement('input'));
    await row.updateComplete;
    const events: string[] = [];
    for (const type of ['xc-remove', 'xc-toggle']) {
      row.addEventListener(type, () => events.push(type));
    }
    const root = row.shadowRoot!;
    return {
      row,
      player,
      events,
      main: root.querySelector<HTMLElement>('.main')!,
      line: root.querySelector<HTMLElement>('.line')!,
      area: () => root.querySelector<HTMLElement>('.area'),
      /** By how much the line is at the left of its place. */
      shift: () => row.getBoundingClientRect().left - root.querySelector('.line')!.getBoundingClientRect().left,
    };
  }

  const SLIDE = 150;

  it.each(['touch', 'pen'])('asks to remove it once it has slid out, with %s', async (pointerType) => {
    const { row, events, main } = await showRemovable();

    new Finger(main, { pointerType }).move(-60).move(-60).lift();
    await vi.advanceTimersByTimeAsync(SLIDE - 1);
    expect(events).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(events).toEqual(['xc-remove']);

    await row.updateComplete;
  });

  it('follows the finger from 10 px on, and shows what letting go does', async () => {
    const { row, line, main, area, shift } = await showRemovable();
    const finger = new Finger(main).move(-9);
    await row.updateComplete;
    expect(area()).toBeNull();
    expect(shift()).toBe(0);

    finger.move(-41);
    await row.updateComplete;
    expect(shift()).toBeCloseTo(50, 0);
    const label = area()!.firstElementChild!;
    expect(area()!).toHaveAttribute('aria-hidden', 'true');
    expect(label.textContent.trim()).toBe('Remove');
    expect(label.getBoundingClientRect().left).toBeCloseTo(line.getBoundingClientRect().right, 0);
    const before = getComputedStyle(label).backgroundColor;

    finger.move(-69);
    await row.updateComplete;
    expect(getComputedStyle(label).backgroundColor).toBe(before);
    finger.move(-1);
    await row.updateComplete;
    expect(getComputedStyle(label).backgroundColor).not.toBe(before);
    finger.move(1);
    await row.updateComplete;
    expect(getComputedStyle(label).backgroundColor).toBe(before);
    finger.move(200);
    await row.updateComplete;
    expect(shift()).toBe(0); // never to the right
  });

  it('moves an open row as a whole, with the word level with its line', async () => {
    const { row, line, main, area, shift } = await showRemovable({ open: true });
    const details = row.querySelector('input')!;
    const { left } = details.getBoundingClientRect();

    new Finger(main).move(-100);
    await row.updateComplete;

    expect(shift()).toBeCloseTo(100, 0);
    expect(left - details.getBoundingClientRect().left).toBeCloseTo(100, 0);
    expect(area()!.getBoundingClientRect().height).toBeCloseTo(row.getBoundingClientRect().height, 0);
    const middle = (element: Element) => {
      const { y, height } = element.getBoundingClientRect();
      return y + height / 2;
    };
    expect(middle(area()!.querySelector('xc-icon')!)).toBeCloseTo(middle(line), 0);
  });

  it.each([
    ['let go too early', (finger: Finger) => finger.move(-119).lift()],
    ['moved back', (finger: Finger) => finger.move(-200).move(81).lift()],
    ['taken away by the system', (finger: Finger) => finger.move(-200).fire('pointercancel')],
    ['the window loses the focus', (finger: Finger) => (finger.move(-200), window.dispatchEvent(new Event('blur')))],
    [
      'the page is hidden',
      (finger: Finger) => (finger.move(-200), document.dispatchEvent(new Event('visibilitychange'))),
    ],
    [
      'the on-screen keyboard opens or closes',
      (finger: Finger) => (finger.move(-200), visualViewport!.dispatchEvent(new Event('resize'))),
    ],
    ['a second finger comes', (finger: Finger) => (finger.move(-200), new Finger(document.body, { isPrimary: false }))],
  ])('goes back when %s', async (_, end) => {
    const { row, events, main, area, shift } = await showRemovable();
    const finger = new Finger(main);

    end(finger);
    finger.move(-200).lift(); // no longer counts
    await vi.advanceTimersByTimeAsync(SLIDE);
    await row.updateComplete;

    expect(events).toEqual([]);
    expect(area()).toBeNull();
    expect(shift()).toBe(0);
  });

  it('removes nothing when the row leaves the page before the finger is lifted', async () => {
    const { row, events, main } = await showRemovable();
    new Finger(main).move(-200);

    row.remove();
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 2 })); // no longer passes through the row
    await vi.advanceTimersByTimeAsync(SLIDE);

    expect(events).toEqual([]);
  });

  it.each([
    ['up or down', (finger: Finger) => finger.move(-9, 11).move(-200)],
    ['to the right', (finger: Finger) => finger.move(10).move(-300)],
  ])('leaves a touch alone that starts %s', async (_, move) => {
    const { row, events, main, area } = await showRemovable();

    move(new Finger(main)).lift();
    await vi.advanceTimersByTimeAsync(SLIDE);
    await row.updateComplete;

    expect(area()).toBeNull();
    expect(events).toEqual([]);
  });

  it('starts at any part of the line, also of an unfinished ratio, but not in the details', async () => {
    const { row, events } = await showRemovable({ open: true });
    new Finger(row.querySelector('input')!).move(-200).lift();
    await vi.advanceTimersByTimeAsync(SLIDE);
    expect(events).toEqual([]);

    new Finger(row.shadowRoot!.querySelector('xc-size-button')!.shadowRoot!.querySelector('button')!).move(-200).lift();
    await vi.advanceTimersByTimeAsync(SLIDE);
    expect(events).toEqual(['xc-remove']);

    const unfinished = await showRemovable({ text: '3/' });
    new Finger(unfinished.main).move(-200).lift();
    await vi.advanceTimersByTimeAsync(SLIDE);
    expect(unfinished.events).toEqual(['xc-remove']);
  });

  it('is not for the mouse, nor for a row that can not be removed', async () => {
    const removable = await showRemovable();
    new Finger(removable.main, { pointerType: 'mouse' }).move(-200).lift();
    const other = await showRemovable({ removable: false });
    new Finger(other.main).move(-200).lift();
    await vi.advanceTimersByTimeAsync(SLIDE);

    expect([...removable.events, ...other.events]).toEqual([]);
    expect(getComputedStyle(other.line).touchAction).toBe('auto');
  });

  it.each([
    [23, []],
    [24, ['xc-remove']],
  ])('leaves the right edge of the window to the browser: %i px from it', async (distance, expected) => {
    const { events, main } = await showRemovable();
    vi.stubGlobal('innerWidth', 300);

    new Finger(main, { at: [300 - distance, main.getBoundingClientRect().top + 20] }).move(-200).lift();
    await vi.advanceTimersByTimeAsync(SLIDE);

    expect(events).toEqual(expected);
  });

  it('leaves up, down and zooming to the browser, and everything while the page is zoomed in (GEN-1)', async () => {
    const { row, events, line, main } = await showRemovable();
    expect(getComputedStyle(line).touchAction).toBe('pan-y pinch-zoom');

    const scale = vi.spyOn(visualViewport!, 'scale', 'get').mockReturnValue(1.5);
    visualViewport!.dispatchEvent(new Event('resize'));
    await row.updateComplete;
    expect(getComputedStyle(line).touchAction).toBe('auto');
    new Finger(main).move(-200).lift();
    await vi.advanceTimersByTimeAsync(SLIDE);
    expect(events).toEqual([]);

    scale.mockReturnValue(1);
    visualViewport!.dispatchEvent(new Event('resize'));
    await row.updateComplete;
    expect(getComputedStyle(line).touchAction).toBe('pan-y pinch-zoom');
  });

  it('neither opens nor plays, also when it goes back, but the next tap does', async () => {
    const { row, player, events, main } = await showRemovable();
    const play = row.shadowRoot!.querySelector('xc-size-button')!.shadowRoot!.querySelector('button')!;
    const click = (target: Element) =>
      target.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, cancelable: true, detail: 1 }));

    for (const target of [main, play]) {
      new Finger(target).move(-50).move(50).lift();
      click(target);
    }
    expect(events).toEqual([]);
    expect(player.current).toBeUndefined();

    for (const target of [main, play]) {
      new Finger(target).move(-3).lift();
      click(target);
    }
    expect(events).toEqual(['xc-toggle']);
    expect(player.current).toBeDefined();
  });

  it('is pressed by the keyboard or a screen reader right after a swipe', async () => {
    const { events, main } = await showRemovable();

    new Finger(main).move(-50).lift();
    main.click();

    expect(events).toEqual(['xc-toggle']);
  });

  it('can start while another row goes back, but not while one slides out', async () => {
    const [first, second] = [await showRemovable(), await showRemovable()];

    new Finger(first.main).move(-130).lift();
    new Finger(second.main).move(-130).lift();
    await vi.advanceTimersByTimeAsync(SLIDE);
    expect([first.events, second.events]).toEqual([['xc-remove'], []]);

    new Finger(first.main).move(-50).lift();
    new Finger(second.main).move(-130).lift();
    await vi.advanceTimersByTimeAsync(SLIDE);
    expect(second.events).toEqual(['xc-remove']);
  });

  it('goes on with a new touch when iOS has not reported the end of the last one', async () => {
    const { events, main } = await showRemovable();

    new Finger(main).move(-130);
    new Finger(main).move(-50).lift();
    await vi.advanceTimersByTimeAsync(SLIDE);
    expect(events).toEqual([]);

    new Finger(main).move(-130).lift();
    await vi.advanceTimersByTimeAsync(SLIDE);
    expect(events).toEqual(['xc-remove']);
  });

  it('starts with the only finger that is down, which iOS does not call the first one after a touch that it lost', async () => {
    const { events, main } = await showRemovable();
    const touch = (type: string, ...ids: readonly number[]) =>
      window.dispatchEvent(Object.assign(new Event(type), { touches: ids.map((identifier) => ({ identifier })) }));

    touch('touchstart', 7);
    new Finger(main, { isPrimary: false, pointerId: 8 }).move(-130).lift();
    await vi.advanceTimersByTimeAsync(SLIDE);
    expect(events).toEqual([]);

    touch('touchend', 8); // of 7, reported together with the next touch
    new Finger(main, { isPrimary: false, pointerId: 8 }).move(-130).lift();
    await vi.advanceTimersByTimeAsync(SLIDE);
    expect(events).toEqual(['xc-remove']);
    touch('touchend');
  });

  it('is gone at once where the user wants less motion (GEN-1)', async () => {
    const { row, events, main, area } = await showRemovable();
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) => ({ matches: query.includes('reduce') }) as MediaQueryList,
    );

    new Finger(main).move(-50).lift();
    await row.updateComplete;
    expect(area()).toBeNull();

    new Finger(main).move(-130).lift();
    expect(events).toEqual(['xc-remove']);
  });
});
