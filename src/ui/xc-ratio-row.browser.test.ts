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
import { focusedElement } from '../../tests/support/focus.ts';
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

    row.play('oneAtATime');

    expect(player.requests.map(({ mode }) => mode)).toEqual(['oneAtATime']);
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
