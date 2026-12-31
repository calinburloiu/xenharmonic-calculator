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
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { provideContexts } from '../../tests/support/contexts.ts';
import { alsoWithWiderText } from '../../tests/support/wider-text.ts';
import { moveIntoOctave, power, ratio, type Ratio } from '../core/ratio.ts';
import './xc-result-ratio.ts';

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

const TOKENS =
  "font: calc(15 * var(--xc-u)) 'Archivo Variable'; --xc-touch: 44px; --xc-text-l: calc(17 * var(--xc-u)); " +
  '--xc-text-m: calc(15 * var(--xc-u)); --xc-text-s: calc(13 * var(--xc-u)); --xc-safe-left: 0px; --xc-safe-right: 0px';

async function show(of: Ratio | undefined, { width = 358, height = 600, textScale = 1 } = {}) {
  const parent = document.createElement('div');
  parent.style.cssText = `${TOKENS}; --xc-u: ${textScale}px; width: ${width}px; height: ${height}px; container: app / size`;
  const contexts = provideContexts(parent);
  const result = Object.assign(document.createElement('xc-result-ratio'), {
    ratio: of,
    missing: 'Complete the first ratio.',
    targets: ['from', 'operations'],
  });
  document.body.append(parent);
  parent.append(result);
  await result.updateComplete;
  await document.fonts.ready;
  return { ...contexts, parent, result };
}

const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
/** Not `locator.click()`, which can miss in WebKit: see docs/architecture/tooling.md. */
const press = (name: string | RegExp) => (button(name).element() as HTMLElement).click();
/** What is shown, with plain spaces. */
const numbers = (result: Element) =>
  [...result.shadowRoot!.querySelectorAll('.number')].map((n) =>
    n.textContent.trim().replaceAll(/[\u2009\u00a0]/g, ' '),
  );
const LONG = power(ratio(531441, 524288), -7);
/** Whose size is long, or can't be played. */
const RESULTS = {
  '(531441/524288)^-7': LONG,
  '(3/2)^30': power(ratio(3, 2), 30),
  '(3/2)^-999': power(ratio(3, 2), -999),
  '(5/4)^50': power(ratio(5, 4), 50),
  '(81/80)^200': power(ratio(81, 80), 200),
};
/** As they are and moved into the octave: the last one is moved by the most octaves that there can be. */
const MOVED = Object.fromEntries(
  Object.entries({
    '(3/2)^2': power(ratio(3, 2), 2),
    '(3/2)^12': power(ratio(3, 2), 12),
    '(3/2)^999': power(ratio(3, 2), 999),
    '(3/2)^-999': power(ratio(3, 2), -999),
    '(10^60 - 1)^999': power(ratio(10n ** 60n - 1n, 1), 999),
  }).map(([name, from]) => {
    const { ratio, octaves } = moveIntoOctave(from);
    return [name, { ratio, moved: { from, octaves } }];
  }),
);
const edgesOf = (element: Element) => element.getBoundingClientRect();

describe('xc-result-ratio (RAT-8)', () => {
  it('shows a ratio that can only be read, and played', async () => {
    const { result, player } = await show(ratio(531441, 262144));

    await expect.element(page.getByRole('group', { name: 'Result' })).toBeVisible();
    expect(numbers(result)).toEqual(['531 441', '262 144']);
    await expect.element(page.getByText('531441/262144', { exact: true }).first()).toBeInTheDocument();
    expect(page.getByRole('textbox').elements()).toEqual([]);
    expect(result.shadowRoot!.querySelector('xc-ruler')!.cents).toBeCloseTo(1223.5, 1);

    press('Play 531441/262144, 1223.5 cents');

    expect(player.requests).toHaveLength(1);
  });

  it('shortens numbers over 60 digits, and tells screen readers their length', async () => {
    const { result } = await show(power(ratio(3, 2), 200));

    expect(numbers(result)).toEqual([
      '265 613 988 875 874 … 699 044 001 (96 digits)',
      '1 606 938 044 258 … 835 301 376 (61 digits)',
    ]);
    await expect.element(page.getByText('96-digit number/61-digit number', { exact: true })).toBeInTheDocument();
  });

  it('has a menu with what does not change it, and plays from there (SND-2)', async () => {
    await show(ratio(15, 8));

    press('Ratio menu');
    await expect.element(page.getByRole('dialog', { name: 'Ratio 15/8' })).toBeVisible();
    for (const name of ['Copy 15/8', 'Send to From Ratio', 'Send to Operations']) {
      await expect.element(button(name)).toBeVisible();
    }
    expect(button('Paste').elements()).toEqual([]);
    press('Melodic');

    await expect.element(button('Play 15/8, 1088.3 cents')).toHaveAttribute('aria-pressed', 'true');
  });

  it('says what is missing while there is no ratio, and shows no old value (RAT-4)', async () => {
    const { result } = await show(ratio(15, 8));

    result.ratio = undefined;

    await expect.element(page.getByText('Complete the first ratio.')).toBeVisible();
    expect(page.getByRole('button').elements()).toEqual([]);
    expect(numbers(result)).toEqual([]);
  });
});

describe('the result for screen readers (GEN-1)', () => {
  it('is said 500 ms after the last change, also after there was none, and not at the start', async () => {
    vi.useFakeTimers();
    const { result } = await show(undefined);
    const spoken = () => result.shadowRoot!.querySelector('[aria-live="polite"]')!.textContent.trim();
    expect(spoken()).toBe('');

    result.ratio = ratio(9, 8);
    await result.updateComplete;
    vi.advanceTimersByTime(400);
    result.ratio = ratio(15, 8);
    await result.updateComplete;
    vi.advanceTimersByTime(499);
    await result.updateComplete;
    expect(spoken()).toBe('');

    vi.advanceTimersByTime(1);
    await result.updateComplete;
    expect(spoken()).toBe('Result 15/8, 1088.3 cents');
  });

  it('is not said for a quiet change, nor is what was to be said before it', async () => {
    vi.useFakeTimers();
    const { result } = await show(ratio(9, 8));
    const spoken = () => result.shadowRoot!.querySelector('[aria-live="polite"]')!.textContent.trim();
    const change = async (value: Ratio | undefined, isQuiet: boolean) => {
      Object.assign(result, { ratio: value, isQuiet });
      await result.updateComplete;
    };
    const wait = async (time: number) => {
      vi.advanceTimersByTime(time);
      await result.updateComplete;
    };
    await change(ratio(15, 8), false);
    await wait(500);
    expect(spoken()).toBe('Result 15/8, 1088.3 cents');

    await change(ratio(15, 8), true); // the same, as after a swap of the factors
    expect(spoken()).toBe('');

    await change(ratio(5, 4), false);
    await wait(100);
    await change(ratio(4, 3), true);
    await wait(1000);
    expect(spoken()).toBe('');

    await change(ratio(15, 8), false);
    await wait(500);
    expect(spoken()).toBe('Result 15/8, 1088.3 cents');
  });
});

describe('a result that was moved into the octave (OPS-5)', () => {
  const NINE_FOURTHS = { from: ratio(9, 4), octaves: -1 };
  const shortForm = (result: Element) => result.shadowRoot!.querySelector<HTMLElement>('.moved');

  it('says so in a short form while the keyboard is open, and as a sentence for screen readers', async () => {
    const { result, openKeyboard } = await show(ratio(9, 8));
    result.moved = NINE_FOURTHS;
    await result.updateComplete;
    expect(shortForm(result)).toBeNull();

    openKeyboard();
    await expect.poll(() => shortForm(result)).not.toBeNull();

    const shown = shortForm(result)!.querySelector<HTMLElement>('[aria-hidden="true"]')!;
    expect(shown.innerText.split('\n')).toEqual(['moved', '\u22121 oct.']);
    expect(shortForm(result)!.querySelector('.spoken')).toHaveTextContent('9/4 moved down 1 octave.');

    result.moved = undefined;
    await expect.poll(() => shortForm(result)).toBeNull();
  });

  it('is said with the result, also when only the ratio before it changes', async () => {
    vi.useFakeTimers();
    const { result } = await show(ratio(15, 8));
    const spoken = async () => {
      vi.advanceTimersByTime(500);
      await result.updateComplete;
      return result.shadowRoot!.querySelector('[aria-live="polite"]')!.textContent.trim();
    };

    Object.assign(result, { ratio: ratio(9, 8), moved: NINE_FOURTHS });
    await result.updateComplete;
    expect(await spoken()).toBe('Result 9/8, 203.9 cents. 9/4 moved down 1 octave.');

    Object.assign(result, { ratio: ratio(9, 8), moved: { from: ratio(9, 2), octaves: -2 } });
    await result.updateComplete;
    expect(await spoken()).toBe('Result 9/8, 203.9 cents. 9/2 moved down 2 octaves.');
  });
});

describe('the layout of xc-result-ratio', () => {
  const rows = (result: Element) =>
    [...result.shadowRoot!.querySelectorAll('.number')].map((n) => n.getBoundingClientRect());

  it.each([288, 358, 760])('wraps long numbers between their groups at %d px', async (width) => {
    const { result } = await show(LONG, { width });

    for (const number of result.shadowRoot!.querySelectorAll<HTMLElement>('.number')) {
      expect(number.scrollWidth).toBeLessThanOrEqual(number.clientWidth);
      expect(parseFloat(getComputedStyle(number.firstElementChild!).fontSize)).toBeGreaterThanOrEqual(18);
    }
    expect(result.scrollWidth).toBeLessThanOrEqual(width);
  });

  it('has the equals sign level with the ruler, also where the numbers have different heights', async () => {
    const { result } = await show(power(ratio(3, 1), 100), { width: 288 });

    const middle = (selector: string) => {
      const { top, bottom } = result.shadowRoot!.querySelector(selector)!.getBoundingClientRect();
      return (top + bottom) / 2;
    };
    expect(rows(result)[0]!.height).toBeGreaterThan(rows(result)[1]!.height);
    // The box is up to 3 px higher: the sign isn't in its middle
    expect(Math.abs(middle('.equals') - middle('xc-ruler'))).toBeLessThan(3);
  });

  it.each([
    [320, 474, 56],
    [390, 474, 56],
    [844, 155, 44],
    [568, 120, 44],
  ])('is one line while the keyboard is open: %d×%d', async (width, height, line) => {
    const { result, player, openKeyboard } = await show(LONG, { width, height });
    press(/^Play/);
    const size = button(/^Play/).element();

    openKeyboard();

    await expect.poll(() => result.offsetHeight).toBe(line);
    expect(result.shadowRoot!.querySelector('xc-fraction')).not.toBeNull();
    expect(numbers(result)).toEqual([]);
    expect(button(/^Play/).element()).toBe(size); // the same button, so the sound goes on
    expect(player.current).toBeDefined();
    const { right } = result.getBoundingClientRect();
    expect(button('Ratio menu').element().getBoundingClientRect().right).toBeLessThanOrEqual(right);
    const fraction = result.shadowRoot!.querySelector('xc-fraction')!.getBoundingClientRect();
    expect(fraction.right).toBeLessThanOrEqual(size.getBoundingClientRect().left);
  });

  describe.each([320, 360, 375, 390, 430])('in one line of %d px', (width) => {
    it.each([1, 1.15, 1.25, 1.35])(
      'keeps the fraction, the size and the menu apart, with text × %d',
      async (textScale) => {
        const { result, chooseUnit, openKeyboard } = await show(LONG, { width, height: 474, textScale });
        openKeyboard();
        await expect.poll(() => result.shadowRoot!.querySelector('xc-fraction')).not.toBeNull();
        const overlaps: string[] = [];

        for (const [name, of] of Object.entries(RESULTS)) {
          for (const edo of [undefined, 31, 1200, 9999]) {
            result.ratio = of;
            chooseUnit(edo === undefined ? { kind: 'cents' } : { kind: 'edo', edo });
            await result.updateComplete;
            const size = result.shadowRoot!.querySelector('xc-size-button')!;
            await size.updateComplete;
            await result.shadowRoot!.querySelector('xc-fraction')!.updateComplete;

            const parts = [...size.shadowRoot!.querySelectorAll('xc-icon, .line, small')].map(edgesOf);
            const fraction = edgesOf(result.shadowRoot!.querySelector('xc-fraction')!);
            const menu = edgesOf(result.shadowRoot!.querySelector('.menu xc-icon')!);
            const left = Math.min(...parts.map((part) => part.left)) - fraction.right;
            const right = menu.left - Math.max(...parts.map((part) => part.right));
            if (left < 0 || right < 0) {
              overlaps.push(
                `${name}, ${edo ?? 'cents'}: ${left.toFixed(1)} px at the left, ${right.toFixed(1)} at the right`,
              );
            }
          }
        }

        expect(overlaps).toEqual([]);
      },
    );
  });

  /** The space between neighbours in a line, if they overlap: each is the edges of what is drawn in it. */
  const overlapsOf = (parts: Record<string, Element[]>): string[] => {
    const boxes = Object.entries(parts).map(([name, elements]) => {
      const edges = elements.map(edgesOf);
      return { name, left: Math.min(...edges.map((e) => e.left)), right: Math.max(...edges.map((e) => e.right)) };
    });
    return boxes.slice(1).flatMap(({ name, left }, i) => {
      const space = left - boxes[i]!.right;
      return space < 0 ? [`${space.toFixed(1)} px between ${boxes[i]!.name} and ${name}`] : [];
    });
  };

  const UNITS = [undefined, 31, 1200, 9999] as const;
  const unitOf = (edo: number | undefined) =>
    edo === undefined ? { kind: 'cents' as const } : { kind: 'edo' as const, edo };

  describe.each([320, 344, 360, 375, 390, 430, 568, 844])(
    'of a moved result, in one line of %d px (OPS-5)',
    (width) => {
      it.each([1, 1.15, 1.25, 1.35])('keeps all parts apart, with text × %d', async (textScale) => {
        const height = width > 500 ? 120 : 474;
        const { result, chooseUnit, openKeyboard } = await show(ratio(9, 8), { width, height, textScale });
        openKeyboard();
        await expect.poll(() => result.shadowRoot!.querySelector('xc-fraction')).not.toBeNull();
        const problems: string[] = [];

        for (const [name, value] of Object.entries(MOVED)) {
          for (const edo of UNITS) {
            Object.assign(result, value);
            chooseUnit(unitOf(edo));
            await result.updateComplete;
            const find = (selector: string) => [...result.shadowRoot!.querySelectorAll(selector)];
            const size = result.shadowRoot!.querySelector('xc-size-button')!;
            await size.updateComplete;
            await result.shadowRoot!.querySelector('xc-fraction')!.updateComplete;

            const measured = alsoWithWiderText(result, () => {
              const overlaps = overlapsOf({
                '=': find('.equals'),
                fraction: [...result.shadowRoot!.querySelector('xc-fraction')!.shadowRoot!.querySelectorAll('.number')],
                moved: find('.moved [aria-hidden], .moved .part'),
                size: [...size.shadowRoot!.querySelectorAll('xc-icon, .line, small')],
                menu: find('.menu xc-icon'),
              });
              const { right, height } = edgesOf(result);
              const outside = edgesOf(find('.menu')[0]!).right - (right - 16);
              if (outside > 0) {
                overlaps.push(`${outside.toFixed(1)} px too wide`);
              }
              return height > (width > 500 ? 44 : 56) ? [...overlaps, `${height} px high`] : overlaps;
            });
            problems.push(...measured.map((problem) => `${name}, ${edo ?? 'cents'}: ${problem}`));
          }
        }

        expect(problems).toEqual([]);
      });
    },
  );

  describe.each([288, 328, 343, 358, 398, 760])('with a button beside the size, at %d px (OPS-5)', (width) => {
    it.each([1, 1.15, 1.25, 1.35])('keeps them apart, with text × %d', async (textScale) => {
      const { result, chooseUnit } = await show(ratio(9, 8), { width, textScale });
      const lead = Object.assign(document.createElement('button'), { slot: 'lead', textContent: 'Normalize' });
      lead.style.cssText =
        'padding: 0 12px; border: 1px solid; font: inherit; font-weight: 600; letter-spacing: inherit';
      result.append(lead);
      const problems: string[] = [];
      const results = Object.values(MOVED).flatMap(({ ratio, moved }) => [ratio, moved.from]);

      for (const value of [...results, ...Object.values(RESULTS)]) {
        for (const edo of UNITS) {
          result.ratio = value;
          chooseUnit(unitOf(edo));
          await result.updateComplete;
          const size = result.shadowRoot!.querySelector('xc-size-button')!;
          await size.updateComplete;

          const measured = alsoWithWiderText(result, () =>
            overlapsOf({
              button: [lead],
              size: [...size.shadowRoot!.querySelectorAll('xc-icon, .line, small')],
              menu: [...result.shadowRoot!.querySelectorAll('.menu xc-icon')],
            }),
          );
          problems.push(...measured.map((problem) => `${size.shadowRoot!.textContent.trim()}: ${problem}`));
        }
      }

      expect(problems).toEqual([]);
    });
  });

  it.each([844, 568])('keeps what is in the 44 px line within it with larger text, at %d px', async (width) => {
    const { result, openKeyboard } = await show(power(ratio(3, 2), 30), { width, height: 120, textScale: 1.35 });

    openKeyboard();

    await expect.poll(() => result.offsetHeight).toBe(44);
    await expect.element(page.getByText('Too high to play')).toBeVisible();
    const line = result.getBoundingClientRect();
    const size = button(/too high to play$/)
      .element()
      .getBoundingClientRect();
    expect(size.top).toBeGreaterThanOrEqual(line.top);
    expect(size.bottom).toBeLessThanOrEqual(line.bottom);
  });

  it('gives way to the box in use under 88 px, only for the eye', async () => {
    const { result, openKeyboard } = await show(ratio(15, 8), { width: 844, height: 87 });

    openKeyboard();

    await expect.poll(() => result.offsetHeight).toBe(0);
    await expect.element(button('Play 15/8, 1088.3 cents')).toBeInTheDocument();
  });
});
