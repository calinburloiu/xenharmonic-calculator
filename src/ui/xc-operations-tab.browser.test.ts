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

import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { provideContexts } from '../../tests/support/contexts.ts';
import { focusedElement } from '../../tests/support/focus.ts';
import { INITIAL_STATE, type AppState } from '../core/state/app-state.ts';
import './xc-operations-tab.ts';
import type { XcOperationsTabChange } from './xc-operations-tab.ts';
import type { XcRatioSheetSend } from './xc-ratio-sheet.ts';

type Operations = AppState['operations'];

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

/** Shows a tab that gets the values it asks for, as in the app. */
async function show(changed: Partial<Operations> = {}) {
  const parent = document.createElement('div');
  const contexts = provideContexts(parent);
  const value: Operations = { ...INITIAL_STATE.operations, ...changed };
  const tab = Object.assign(document.createElement('xc-operations-tab'), { value });
  parent.addEventListener('xc-change', (event) => {
    tab.value = (event as XcOperationsTabChange).detail.value;
  });
  document.body.append(parent);
  parent.append(tab);
  await tab.updateComplete;
  return { ...contexts, tab };
}

const group = (name: string) => page.getByRole('group', { name, exact: true });
const button = (name: string) => page.getByRole('button', { name, exact: true });
const press = (locator: ReturnType<typeof group>) => (locator.element() as HTMLElement).click();
const choose = (name: RegExp) => press(page.getByRole('radio', { name }));
const result = () => group('Result').getByRole('button', { name: /^Play/ });
const exponent = () => page.getByRole('textbox', { name: 'Exponent' });
/** The visible one: the other one is for screen readers. */
const meaning = (text: string) => page.getByText(text).first();
const swapButton = () => button('Swap the ratios');
/** Not a locator: one in the group of the result doesn't find what is in a slot, and the menus have such an item, too. */
const normalizeButton = () =>
  document.querySelector('xc-operations-tab')!.shadowRoot!.querySelector<HTMLButtonElement>('.normalize')!;
const size = (operand: string) => group(operand).getByRole('button', { name: /^Play/ });
const isPressed = (locator: ReturnType<typeof group>) => locator.element().getAttribute('aria-pressed') === 'true';

describe('xc-operations-tab', () => {
  it('has two ratios with the operation between them, and the result (OPS-1, OPS-3)', async () => {
    await show();

    await expect.element(group('First ratio').getByRole('button', { name: 'Play 3/2, 702.0 cents' })).toBeVisible();
    await expect.element(group('Second ratio').getByRole('button', { name: 'Play 5/4, 386.3 cents' })).toBeVisible();
    await expect.element(result()).toHaveAccessibleName('Play 15/8, 1088.3 cents');
    const radios = page.getByRole('radiogroup', { name: 'Operation' }).getByRole('radio').elements();
    expect(radios.map((radio) => radio.getAttribute('aria-label'))).toEqual([
      'Multiply: add the intervals',
      'Divide: subtract the intervals',
      'Power: repeat the interval',
    ]);
  });

  it('calculates with each operation, says what it does, and keeps the operands (OPS-2)', async () => {
    const { tab } = await show({ exponent: '3' });
    await expect.element(meaning('Multiplying adds the intervals.')).toBeVisible();

    choose(/^Divide/);
    await expect.element(result()).toHaveAccessibleName('Play 6/5, 315.6 cents');
    await expect.element(meaning('Dividing subtracts the second interval from the first.')).toBeVisible();

    choose(/^Power/);
    await expect.element(result()).toHaveAccessibleName('Play 27/8, 2105.9 cents');
    await expect.element(meaning('A power repeats the interval, downward if negative.')).toBeVisible();
    await expect.element(exponent()).toHaveValue('3');
    expect(group('Second ratio').elements()).toEqual([]);

    choose(/^Multiply/);
    await expect.element(result()).toHaveAccessibleName('Play 15/8, 1088.3 cents');
    expect(tab.value).toEqual({ ...INITIAL_STATE.operations, exponent: '3' });
  });

  it('changes each operand', async () => {
    const { tab } = await show();

    await group('First ratio').getByRole('textbox', { name: 'Numerator' }).fill('7');
    await group('Second ratio').getByRole('textbox', { name: 'Denominator' }).fill('3');

    expect(tab.value).toEqual({
      ...INITIAL_STATE.operations,
      first: { numerator: '7', denominator: '2' },
      second: { numerator: '5', denominator: '3' },
    });
    await expect.element(result()).toHaveAccessibleName(/^Play 35\/6,/);
  });

  it('changes the exponent, also its sign, up to its limits (OPS-2)', async () => {
    const { tab } = await show({ operation: 'power', exponent: '998' });

    press(button('Increase exponent'));
    await expect.element(exponent()).toHaveValue('999');
    await expect.element(button('Increase exponent')).toHaveAttribute('aria-disabled', 'true');
    press(button('Change sign'));

    await expect.element(exponent()).toHaveValue('\u2212999');
    await expect.element(button('Decrease exponent')).toHaveAttribute('aria-disabled', 'true');
    expect(tab.value.exponent).toBe('\u2212999');
  });

  it.each([
    ['', 'Enter a number.'],
    ['\u2212', 'Enter a number.'],
    ['2a', 'Use digits only.'],
    ['1000', 'Use \u2212999 to 999.'],
  ])('says what is wrong with the exponent "%s"', async (text, error) => {
    await show({ operation: 'power', exponent: text });

    await expect.element(group('Exponent').getByRole('alert')).toHaveTextContent(error);
    await expect.element(exponent()).toHaveAccessibleDescription(error);
    await expect.element(page.getByText('Complete the exponent.')).toBeVisible();
  });

  it.each([
    [{ first: { numerator: '', denominator: '2' } }, 'Complete the first ratio.'],
    [{ second: { numerator: '5', denominator: '0' } }, 'Complete the second ratio.'],
  ])('has no result for an operand that is not valid (RAT-4)', async (changed, text) => {
    await show(changed);

    await expect.element(group('Result').getByText(text)).toBeVisible();
    expect(result().elements()).toEqual([]);
  });

  it.each([
    ['First ratio', ['Send to From Ratio', 'Send to To Ratio', 'Send to Chord']],
    ['Second ratio', ['Send to From Ratio', 'Send to To Ratio', 'Send to Chord']],
    ['Result', ['Send to From Ratio', 'Send to To Ratio', 'Send to Operations', 'Send to Chord']],
  ])('offers where the %s can be sent to (RAT-7)', async (name, targets) => {
    await show();

    const menuButton = group(name).getByRole('button', { name: 'Ratio menu' });
    await expect.element(menuButton).toBeVisible();
    press(menuButton);

    await expect.element(page.getByRole('dialog')).toBeVisible();
    const items = page
      .getByRole('button', { name: /^Send to/ })
      .elements()
      .filter((item) => item.checkVisibility()); // in WebKit, the locator also finds those of the closed menus
    expect(items.map((item) => item.getAttribute('aria-label'))).toEqual(targets);
  });

  it('leaves out what the operation does while the keyboard is open', async () => {
    const { openKeyboard } = await show();
    const text = meaning('Multiplying adds the intervals.');
    await expect.element(text).toBeVisible();

    openKeyboard();

    await expect.element(text).not.toBeInTheDocument();
    await expect.element(result()).toBeVisible();
  });
});

describe('swapping the ratios (OPS-4)', () => {
  it.each(['multiply', 'divide'] as const)('changes their places, and nothing else: %s', async (operation) => {
    const { tab } = await show({ operation, exponent: '7' });
    const { first, second } = tab.value;
    await expect.element(swapButton()).toBeVisible();

    press(swapButton());

    expect(tab.value).toEqual({ first: second, operation, second: first, exponent: '7', normalize: false });
    const swapped = { multiply: /^Play 15\/8,/, divide: /^Play 5\/6,/ };
    await expect.element(result()).toHaveAccessibleName(swapped[operation]);
  });

  it('keeps them exactly as they were typed, also if they are not valid (RAT-4)', async () => {
    const first = { numerator: ' 06', denominator: '' };
    const second = { numerator: '5a', denominator: '0' };
    const { tab } = await show({ first, second });
    await expect.element(swapButton()).toBeVisible();

    press(swapButton());

    expect(tab.value).toMatchObject({ first: second, second: first });
  });

  it('is not there for a power', async () => {
    await show();
    await expect.element(swapButton()).toBeVisible();

    choose(/^Power/);

    await expect.element(exponent()).toBeVisible();
    expect(swapButton().elements()).toEqual([]);
  });

  it('comes after the operations and before the second ratio (GEN-1)', async () => {
    const { tab } = await show();

    const controls = tab.shadowRoot!.querySelectorAll('xc-ratio, xc-segmented, button');
    expect(Array.from(controls, ({ localName }) => localName)).toEqual([
      'xc-ratio',
      'xc-segmented',
      'button',
      'xc-ratio',
      'button', // Normalize
    ]);
  });

  it('leaves the focus in the box in use, so that the keyboard stays open (PLT-5)', async () => {
    await show();
    await expect.element(swapButton()).toBeVisible();
    const element = swapButton().element();

    expect(element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))).toBe(false);
  });

  it('happens once while Enter is held, and the focus stays on the button (GEN-1)', async () => {
    await show();
    await expect.element(swapButton()).toBeVisible();
    const element = swapButton().element() as HTMLElement;
    element.focus();
    const repeated = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true });

    expect(element.dispatchEvent(repeated)).toBe(false);
    press(swapButton());

    await expect.element(size('First ratio')).toHaveAccessibleName(/^Play 5\/4,/);
    expect(focusedElement()).toBe(element);
  });

  it.each(['First ratio', 'Second ratio'])('stops the sound of the %s (SND-2)', async (operand) => {
    const { player } = await show();
    await expect.element(size(operand)).toBeVisible();
    press(size(operand));
    expect(player.current).toBeDefined();

    press(swapButton());

    await expect.poll(() => player.current).toBeUndefined();
  });

  it('stops the sound of the result only if the result changes (SND-2)', async () => {
    const { player } = await show();
    await expect.element(result()).toBeVisible();
    press(result());
    press(swapButton());
    await expect.element(size('First ratio')).toHaveAccessibleName(/^Play 5\/4,/);
    expect(isPressed(result())).toBe(true);

    choose(/^Divide/);
    await expect.element(result()).toHaveAccessibleName(/^Play 5\/6,/);
    press(result());
    expect(player.current).toBeDefined();
    press(swapButton());

    await expect.poll(() => player.current).toBeUndefined();
  });
});

describe('normalizing the result (OPS-5)', () => {
  const isOn = () => normalizeButton().getAttribute('aria-pressed') === 'true';
  const THREE_HALVES = { numerator: '3', denominator: '2' };
  const FIVE_FOURTHS = { numerator: '5', denominator: '4' };
  const NINE_FOURTHS = { second: THREE_HALVES };
  /** The line under the operands, as it is seen, with plain spaces. */
  const line = (tab: Element) =>
    tab.shadowRoot!.querySelector('.meaning [aria-hidden="true"]')!.textContent.trim().replace(/\s+/g, ' ');

  it('is switched on and off with a button, and changes nothing else', async () => {
    const { tab } = await show(NINE_FOURTHS);
    const before = tab.value;
    await expect.poll(isOn).toBe(false);
    expect(normalizeButton()).toHaveAccessibleName('Normalize');
    await expect.element(result()).toHaveAccessibleName('Play 9/4, 1403.9 cents');

    normalizeButton().click();

    await expect.poll(isOn).toBe(true);
    await expect.element(result()).toHaveAccessibleName('Play 9/8, 203.9 cents');
    expect(tab.value).toEqual({ ...before, normalize: true });

    normalizeButton().click();

    await expect.element(result()).toHaveAccessibleName('Play 9/4, 1403.9 cents');
    expect(tab.value).toEqual(before);
  });

  it.each<[Partial<Operations>, RegExp, string]>([
    [NINE_FOURTHS, /^Play 9\/8,/, '9/4 moved down 1 octave.'],
    [{ first: FIVE_FOURTHS, operation: 'divide', second: THREE_HALVES }, /^Play 5\/3,/, '5/6 moved up 1 octave.'],
    [{ operation: 'power', exponent: '12' }, /^Play 531441\/524288,/, '531 441/4096 moved down 7 octaves.'],
    [{ operation: 'power', exponent: '999' }, /^Play 477-digit number\/477-digit number,/, 'Moved down 584 octaves.'],
    [
      { first: { numerator: '2', denominator: '1' }, second: { numerator: '1', denominator: '1' } },
      /^Play 1\/1,/,
      '2/1 moved down 1 octave.',
    ],
    [{}, /^Play 15\/8,/, 'Multiplying adds the intervals.'],
    [{ operation: 'power', exponent: '1' }, /^Play 3\/2,/, 'A power repeats the interval, downward if negative.'],
  ])('says how the result was moved, in place of the usual line: %o', async (changed, name, text) => {
    const { tab } = await show({ ...changed, normalize: true });

    await expect.element(result()).toHaveAccessibleName(name);
    expect(line(tab)).toBe(text);
  });

  it('speaks long numbers in that line by their length (GEN-1)', async () => {
    const { tab } = await show({
      first: { numerator: '1234567890123', denominator: '4' },
      second: { numerator: '1', denominator: '1' },
      normalize: true,
    });

    expect(line(tab)).toBe('1 234 567 890 123/4 moved down 38 octaves.');
    expect(tab.shadowRoot!.querySelector('.meaning .spoken')).toHaveTextContent(
      '13-digit number/4 moved down 38 octaves.',
    );
  });

  it('only gets new text in the nodes of that line, or a phone would scroll: see docs/architecture/ui.md', async () => {
    const { tab } = await show(NINE_FOURTHS);
    const nodes = () => {
      const paragraph = tab.shadowRoot!.querySelector('.meaning')!;
      const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      const all: Node[] = [paragraph];
      while (walker.nextNode() !== null) {
        all.push(walker.currentNode);
      }
      return all;
    };
    const before = nodes();
    const expectSameNodes = () => {
      const after = nodes();
      expect(after.length).toBe(before.length);
      expect(after.every((node, i) => node === before[i])).toBe(true);
    };

    normalizeButton().click();
    await expect.poll(() => line(tab)).toBe('9/4 moved down 1 octave.');
    expectSameNodes();

    tab.value = { ...tab.value, operation: 'power', exponent: '999' };
    await expect.poll(() => line(tab)).toBe('Moved down 584 octaves.');
    expectSameNodes();

    normalizeButton().click();
    await expect.poll(() => line(tab)).toBe('A power repeats the interval, downward if negative.');
    expectSameNodes();
  });

  it('gives screen readers that line as one text, also when nothing was moved (GEN-1)', async () => {
    const { tab } = await show();
    const spoken = () => tab.shadowRoot!.querySelector('.meaning > :not([aria-hidden])')!;
    expect(spoken().childElementCount).toBe(0);
    expect(spoken().textContent).toBe('Multiplying adds the intervals.');

    tab.value = { ...tab.value, ...NINE_FOURTHS, normalize: true };

    await expect.poll(() => spoken().textContent).toBe('9/4 moved down 1 octave.');
    expect(spoken().childElementCount).toBe(0);
  });

  it('can be used while an operand is not valid, and the line is the usual one', async () => {
    const { tab } = await show({ second: { numerator: '3', denominator: '' }, normalize: true });
    await expect.element(group('Result').getByText('Complete the second ratio.')).toBeVisible();
    expect(line(tab)).toBe('Multiplying adds the intervals.');

    normalizeButton().click();

    await expect.poll(isOn).toBe(false);
    expect(tab.value.normalize).toBe(false);
  });

  it.each([1, 1.35])('keeps the button in its place when an operand gets invalid, with text × %d', async (scale) => {
    const { tab } = await show(NINE_FOURTHS);
    tab.parentElement!.style.cssText = `width: 390px; --xc-touch: 44px; --xc-u: ${scale}px; font: ${15 * scale}px Arial`;
    await expect.poll(() => normalizeButton().checkVisibility()).toBe(true);
    const top = () =>
      normalizeButton().getBoundingClientRect().top - group('Result').element().getBoundingClientRect().top;
    const before = top();

    tab.value = { ...tab.value, second: { numerator: '3', denominator: '' } };
    await expect.element(group('Result').getByText('Complete the second ratio.')).toBeVisible();

    expect(Math.abs(top() - before)).toBeLessThan(0.5);
  });

  it('comes after the numbers of the result and before play (GEN-1)', async () => {
    await show();
    await expect.element(result()).toBeVisible();
    const parts = group('Result').element().querySelectorAll('.number, slot, xc-size-button, .menu');

    expect(Array.from(parts, ({ localName }) => localName)).toEqual(['div', 'div', 'slot', 'xc-size-button', 'button']);
  });

  it('copies and sends the ratio that is shown (RAT-7)', async () => {
    await show({ ...NINE_FOURTHS, normalize: true });
    const menuButton = group('Result').getByRole('button', { name: 'Ratio menu' });
    await expect.element(menuButton).toBeVisible();
    let sent: unknown;
    document.body.addEventListener('xc-send', (event) => (sent = (event as XcRatioSheetSend).detail), { once: true });

    press(menuButton);

    await expect.element(page.getByRole('dialog', { name: 'Ratio 9/8' })).toBeVisible();
    await expect.element(button('Copy 9/8')).toBeVisible();
    const item = page
      .getByRole('button', { name: 'Send to From Ratio' })
      .elements()
      .find((element) => element.checkVisibility()) as HTMLElement;
    item.click();
    expect(sent).toEqual({ ratio: { numerator: 9n, denominator: 8n }, target: 'from' });
  });

  it('stops the sound only when the ratio that is shown changes (SND-2)', async () => {
    const { tab, player } = await show({ ...NINE_FOURTHS, normalize: true });
    await expect.element(result()).toHaveAccessibleName(/^Play 9\/8,/);
    press(result());

    tab.value = { ...tab.value, first: { numerator: '3', denominator: '1' } };
    await expect.poll(() => line(tab)).toBe('9/2 moved down 2 octaves.');
    expect(isPressed(result())).toBe(true);

    normalizeButton().click();
    await expect.poll(() => player.current).toBeUndefined();
  });

  it('goes on sounding when the switch changes nothing (SND-2)', async () => {
    await show();
    await expect.element(result()).toBeVisible();
    press(result());

    normalizeButton().click();

    await expect.poll(isOn).toBe(true);
    expect(isPressed(result())).toBe(true);
  });

  it('leaves the focus in the box in use, and is pressed once while Enter is held (GEN-1)', async () => {
    await show();
    await expect.poll(() => normalizeButton().checkVisibility()).toBe(true);
    const element = normalizeButton();
    const repeated = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true });

    expect(element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))).toBe(false);
    expect(element.dispatchEvent(repeated)).toBe(false);
  });

  it('is hidden while the keyboard is open, also for screen readers', async () => {
    const { openKeyboard } = await show();
    await expect.poll(() => normalizeButton().checkVisibility()).toBe(true);

    openKeyboard();

    await expect.poll(() => normalizeButton().checkVisibility()).toBe(false);
  });
});

/** The texts in all live regions, also in nested shadow roots. */
function announced(root: ParentNode): string[] {
  return Array.from(root.querySelectorAll('*')).flatMap((element) => {
    const isLive = element.matches('[aria-live], [role="alert"], [role="status"]');
    const own = isLive ? [element.textContent.trim().replace(/\s+/g, ' ')] : [];
    return [...own, ...(element.shadowRoot === null ? [] : announced(element.shadowRoot))].filter(
      (text) => text !== '',
    );
  });
}

describe('a swap for screen readers (OPS-4, GEN-1)', () => {
  const NINES = '9'.repeat(39);

  /** With what is announced 0 ms and 1 s after a change. */
  async function showWithTimers(changed: Partial<Operations> = {}) {
    vi.useFakeTimers();
    const shown = await show(changed);
    const { tab } = shown;
    const wait = async (time: number) => {
      await vi.advanceTimersByTimeAsync(time);
      await tab.updateComplete;
      await vi.advanceTimersByTimeAsync(0); // the components in it
    };
    return {
      ...shown,
      wait,
      said: () => announced(tab.shadowRoot!),
      status: () => tab.shadowRoot!.querySelector('[role="status"]')!,
      swap: async () => {
        press(swapButton());
        await wait(0);
      },
    };
  }

  it.each<[Partial<Operations>, string]>([
    [{}, 'Swapped. First ratio: 5/4. Result 15/8, 1088.3 cents.'],
    [{ operation: 'divide' }, 'Swapped. First ratio: 5/4. Result 5/6, \u2212315.6 cents.'],
    [
      { second: { numerator: '3', denominator: '' } },
      'Swapped. First ratio: 3/?, unfinished. Complete the first ratio.',
    ],
    [{ first: { numerator: '3', denominator: '0' } }, 'Swapped. First ratio: 5/4. Complete the second ratio.'],
    [
      { second: { numerator: NINES, denominator: '6' } },
      'Swapped. First ratio: 39-digit number/6. Result 39-digit number/4, 153066.2 cents.',
    ],
    [
      {
        first: { numerator: '3', denominator: '2' },
        operation: 'divide',
        second: { numerator: '5', denominator: '4' },
        normalize: true,
      },
      'Swapped. First ratio: 5/4. Result 5/3, 884.4 cents. 5/6 moved up 1 octave.',
    ],
  ])('is announced once, at once: %o', async (changed, text) => {
    const { swap, said, wait } = await showWithTimers(changed);

    await swap();
    expect(said()).toEqual([text]);

    await wait(1000);
    expect(said()).toEqual([text]);
  });

  it('replaces what was said, and what was to be said, about the last change', async () => {
    const { tab, swap, said, wait } = await showWithTimers();
    tab.value = { ...tab.value, first: { numerator: '7', denominator: '4' } };
    await wait(600);
    expect(said()).toEqual(['968.8 cents', 'Result 35/16, 1355.1 cents']);
    tab.value = { ...tab.value, first: { numerator: '4', denominator: '3' } };
    await wait(100);

    await swap();
    await wait(1000);

    expect(said()).toEqual(['Swapped. First ratio: 5/4. Result 5/3, 884.4 cents.']);
  });

  it('is not repeated when Normalize is pressed after it: only the new result is announced (OPS-5)', async () => {
    const { swap, said, wait } = await showWithTimers({ second: { numerator: '3', denominator: '2' } });
    const pressNormalize = async () => {
      normalizeButton().click();
      await wait(0);
      await wait(500);
    };

    await pressNormalize();
    expect(said()).toEqual(['Result 9/8, 203.9 cents. 9/4 moved down 1 octave.']);
    await pressNormalize();
    expect(said()).toEqual(['Result 9/4, 1403.9 cents']);

    await swap();
    expect(said()).toEqual(['Swapped. First ratio: 3/2. Result 9/4, 1403.9 cents.']);
    await pressNormalize();
    expect(said()).toEqual(['Result 9/8, 203.9 cents. 9/4 moved down 1 octave.']);
  });

  it('is announced again when the text is the same: in a new element, in a region that stays', async () => {
    const ratio = { numerator: '3', denominator: '2' };
    const { swap, status } = await showWithTimers({ first: ratio, second: { ...ratio } });
    const region = status();
    expect(region.textContent.trim()).toBe('');

    await swap();
    const first = region.firstElementChild;
    expect(first).toHaveTextContent('Swapped. First ratio: 3/2. Result 9/4, 1403.9 cents.');
    await swap();

    expect(status()).toBe(region);
    expect(region.firstElementChild).toHaveTextContent('Swapped. First ratio: 3/2. Result 9/4, 1403.9 cents.');
    expect(region.firstElementChild).not.toBe(first);
  });

  it('is emptied by the next other change, which is said as usual', async () => {
    const { swap, status, said, wait, chooseUnit } = await showWithTimers();
    await swap();
    choose(/^Divide/);
    await wait(0);
    expect(status().textContent.trim()).toBe('');
    await wait(500);
    expect(said()).toEqual(['Result 5/6, \u2212315.6 cents']);

    await swap();
    chooseUnit({ kind: 'edo', edo: 12 });
    await wait(0);
    expect(status().textContent.trim()).toBe('');
    await wait(500);
    expect(said()).toEqual([
      '7 steps of 12-EDO, +2.0 cents',
      '4 steps of 12-EDO, \u221213.7 cents',
      'Result 6/5, 3 steps of 12-EDO, +15.6 cents',
    ]);

    await swap();
    expect(said()).toEqual(['Swapped. First ratio: 5/4. Result 5/6, \u22123 steps of 12-EDO, \u221215.6 cents.']);
  });
});

describe('the prime factors and the names of the result (OPS-3)', () => {
  const headings = () =>
    page
      .getByRole('heading', { level: 2 })
      .elements()
      .map((it) => it.textContent);
  const spoken = (tab: HTMLElement) =>
    Array.from(
      tab.shadowRoot!.querySelector('xc-factorization')?.shadowRoot?.querySelectorAll('.spoken') ?? [],
      (it) => it.textContent,
    );
  const names = (tab: HTMLElement) =>
    Array.from(
      tab.shadowRoot!.querySelector('xc-interval-names')?.shadowRoot?.querySelectorAll('li') ?? [],
      (it) => it.textContent,
    );

  it('follow the result, and belong to it', async () => {
    const { tab } = await show({ second: { numerator: '5', denominator: '6' } });

    await expect.poll(headings).toEqual(['Prime factors', 'Names']);
    expect(spoken(tab)).toEqual(['5 is prime', '4 = 2 to the power of 2']);
    expect(names(tab)[0]).toBe('red step');
    const parts = tab.shadowRoot!.querySelectorAll('xc-result-ratio, xc-factorization, xc-interval-names');
    expect(Array.from(parts, ({ localName }) => localName)).toEqual([
      'xc-result-ratio',
      'xc-factorization',
      'xc-interval-names',
    ]);
  });

  it('are those of the ratio that is shown, also after Normalize (OPS-5)', async () => {
    const { tab } = await show({
      first: { numerator: '3', denominator: '1' },
      second: { numerator: '1', denominator: '1' },
    });
    await expect.poll(() => spoken(tab)).toEqual(['3 is prime', '1 has no prime factors']);

    normalizeButton().click();

    await expect.poll(() => spoken(tab)).toEqual(['3 is prime', '2 is prime']);
    await expect.poll(() => names(tab)[0]).toBe('wide green step');
  });

  it('of a power come from its ratio', async () => {
    const { tab } = await show({
      first: { numerator: '1000003', denominator: '2' }, // over the limit of the trial division
      operation: 'power',
      exponent: '-3',
    });

    await expect
      .poll(() => spoken(tab))
      .toEqual(['8 = 2 to the power of 3', '19-digit number = 1000003 to the power of 3']);
  });

  it('are missing with their headings while there is no result', async () => {
    const { tab } = await show();
    await expect.poll(headings).toEqual(['Prime factors', 'Names']);

    tab.value = { ...tab.value, first: { numerator: '', denominator: '2' } };

    await expect.poll(headings).toEqual([]);
  });

  it('are hidden while the on-screen keyboard is open, and are right when it closes (PLT-5)', async () => {
    const { tab, openKeyboard, closeKeyboard } = await show();
    await expect.poll(headings).toEqual(['Prime factors', 'Names']);

    openKeyboard();
    await expect.poll(headings).toEqual([]);
    tab.value = { ...tab.value, operation: 'divide' };
    closeKeyboard();

    await expect.poll(() => spoken(tab)).toEqual(['6 = 2 · 3', '5 is prime']);
  });
});
