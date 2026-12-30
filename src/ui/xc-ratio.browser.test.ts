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
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { provideContexts } from '../../tests/support/contexts.ts';
import { focusedElement } from '../../tests/support/focus.ts';
import { alsoWithWiderText } from '../../tests/support/wider-text.ts';
import type { RatioText } from '../core/input.ts';
import './xc-ratio.ts';
import type { XcRatioChange } from './xc-ratio.ts';

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

const ratioText = (text: string): RatioText => {
  const [numerator, denominator] = text.split('/') as [string, string];
  return { numerator, denominator };
};

/** Shows a ratio that gets the values it asks for, as in the app. They are in `values`. */
async function show(text: string, { width = 390, height }: { width?: number; height?: number } = {}) {
  const parent = document.createElement('div');
  parent.style.cssText = `width: ${width}px; --xc-touch: 44px; --xc-text-l: 17px; --xc-text-m: 15px; --xc-text-s: 13px`;
  if (height !== undefined) {
    parent.style.cssText += `; display: flex; flex-direction: column; height: ${height}px; container: app / size`;
  }
  const contexts = provideContexts(parent);
  const ratio = Object.assign(document.createElement('xc-ratio'), { value: ratioText(text) });
  const values: string[] = [];
  parent.addEventListener('xc-change', (event) => {
    ratio.value = (event as XcRatioChange).detail.value;
    values.push(`${ratio.value.numerator}/${ratio.value.denominator}`);
  });
  document.body.append(parent);
  parent.append(ratio);
  await ratio.updateComplete;
  return { ...contexts, parent, ratio, values };
}

const numerator = () => page.getByRole('textbox', { name: 'Numerator' });
const denominator = () => page.getByRole('textbox', { name: 'Denominator' });
const button = (name: string | RegExp) => page.getByRole('button', { name });
const playButton = () => button(/^Play/);
/** Not `locator.click()`, which can miss in WebKit: see docs/architecture/tooling.md. */
const tap = (name: string | RegExp) => (button(name).element() as HTMLElement).click();
const focus = (locator: ReturnType<typeof numerator>) => (locator.element() as HTMLElement).focus();
const ruler = (ratio: Element) => ratio.shadowRoot!.querySelector('xc-ruler')!;
const rectOf = (locator: ReturnType<typeof numerator>) => locator.element().getBoundingClientRect();

describe('xc-ratio (RAT-1)', () => {
  it('is a group with both numbers, the ruler and the size', async () => {
    const { ratio } = await show('5/4');

    await expect.element(page.getByRole('group', { name: 'Ratio', exact: true })).toBeInTheDocument();
    await expect.element(numerator()).toHaveValue('5');
    await expect.element(denominator()).toHaveValue('4');
    expect(ruler(ratio).cents).toBeCloseTo(386.3, 1);
    await expect.element(button('Play 5/4, 386.3 cents')).toHaveTextContent('386.3¢');
  });

  it('can have another name', async () => {
    const { ratio } = await show('5/4');

    ratio.label = 'First ratio';

    await expect.element(page.getByRole('group', { name: 'First ratio' })).toBeInTheDocument();
  });

  it('passes the focus on to the numerator, as soon as it has been rendered', async () => {
    const { ratio } = await show('5/4');

    ratio.focus();

    expect(focusedElement()).toBe(numerator().element());
  });

  it.each([
    ['numerator', numerator, true],
    ['denominator', denominator, true],
    ['menu button', () => button('Ratio menu'), false],
  ])('knows whether it is typed in: the focus is in the %s', async (_, control, isTyping) => {
    const { ratio } = await show('5/4');
    expect(ratio.isTyping).toBe(false);

    focus(control());

    expect(ratio.isTyping).toBe(isTyping);
  });

  it.each([390, 200])('has room for a button of its parent at the lower left: %i px', async (width) => {
    const { ratio } = await show('5/4', { width });
    const lead = Object.assign(document.createElement('button'), { slot: 'lead', ariaLabel: 'Remove' });
    lead.style.cssText = 'width: 44px; height: 44px; padding: 0; border: 0; margin: 0';
    const before = rectOf(playButton());

    ratio.append(lead);

    const { left, right, top, bottom } = lead.getBoundingClientRect();
    const play = rectOf(playButton());
    const menu = rectOf(button('Ratio menu'));
    expect(left).toBe(ratio.getBoundingClientRect().left);
    expect(right).toBeLessThanOrEqual(play.left);
    expect((top + bottom) / 2).toBeCloseTo((menu.top + menu.bottom) / 2, 0);
    expect(play.top).toBe(before.top);
    if (width === 390) {
      expect(play.left).toBe(before.left);
    }
  });

  it('asks for a change with both numbers, as typed (RAT-6)', async () => {
    const { values } = await show('3/2');

    await numerator().fill('6');
    await denominator().fill(' 4');

    expect(values).toEqual(['6/2', '6/ 4']);
    await expect.element(button('Play 6/4, 702.0 cents')).toBeInTheDocument();
  });

  it('steps each number (RAT-3)', async () => {
    const { values } = await show('5/4');

    tap('Increase numerator');
    await expect.element(numerator()).toHaveValue('6');
    tap('Decrease denominator');

    expect(values).toEqual(['6/4', '6/3']);
  });

  it('takes "5/4" typed in one go', async () => {
    const { values } = await show('3/2');
    focus(numerator());

    await userEvent.keyboard('5/4');

    expect(values.at(-1)).toBe('5/4');
    expect(focusedElement()).toBe(denominator().element());
  });

  it('ignores "/" in the denominator', async () => {
    const { values } = await show('3/2');
    focus(denominator());

    await userEvent.keyboard('5/4');

    expect(values.at(-1)).toBe('3/54');
    expect(focusedElement()).toBe(denominator().element());
  });
});

describe('a ratio that is not valid (RAT-4)', () => {
  it.each([
    ['/4', 'Enter a number.'],
    ['0/4', 'Must be above 0.'],
    ['5a/4', 'Use digits only.'],
    [`${'9'.repeat(61)}/4`, 'At most 60 digits.'],
    ['5/', 'Enter a number.'],
    ['0/x', 'Must be above 0.'], // the text is about the numerator
  ])('%s says what is wrong in place of the size, and has no needle', async (text, error) => {
    const { ratio } = await show(text);

    await expect.element(page.getByRole('alert')).toHaveTextContent(error);
    await expect.element(playButton()).not.toBeInTheDocument();
    expect(ruler(ratio).cents).toBeUndefined();
  });

  it('marks each number that is wrong, with its own error', async () => {
    const { ratio } = await show('0/x');

    await expect.element(numerator()).toHaveAccessibleDescription('Must be above 0.');
    await expect.element(denominator()).toHaveAccessibleDescription('Use digits only.');

    ratio.value = ratioText('5/4');

    await expect.element(numerator()).toHaveAttribute('aria-invalid', 'false');
    await expect.element(denominator()).toHaveAttribute('aria-invalid', 'false');
    await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
  });
});

describe('playback of a ratio (RAT-9)', () => {
  it.each([
    ['a change', '6'],
    ['an invalid number', ''],
  ])('is stopped by %s', async (_, typed) => {
    const { player, ratio } = await show('5/4');
    tap(/^Play/);
    expect(player.current).toBeDefined();

    await numerator().fill(typed);
    await ratio.updateComplete;

    await expect.poll(() => player.current).toBeUndefined();
  });
});

describe('pasting into a box', () => {
  /** Pastes into the box as the browser does. Returns whether the browser is left to insert the text. */
  function paste(into: ReturnType<typeof numerator>, text: string): boolean {
    // Not a ClipboardEvent: in Firefox, one that a script creates has no text
    const event = new Event('paste', { bubbles: true, composed: true, cancelable: true });
    Object.assign(event, { clipboardData: { getData: () => text } });
    return into.element().dispatchEvent(event);
  }

  it.each([
    ['numerator', numerator],
    ['denominator', denominator],
  ])('fills both numbers with a ratio: %s', async (_, box) => {
    const { values } = await show('3/2');

    const isLeftToBrowser = paste(box(), ' 5 : 4\n');

    expect(isLeftToBrowser).toBe(false);
    expect(values).toEqual(['5/4']);
    await expect.element(numerator()).toHaveValue('5');
    await expect.element(denominator()).toHaveValue('4');
  });

  it.each(['7', 'hello', '0/4', `${'9'.repeat(61)}/4`])('leaves %s to the browser', async (text) => {
    const { values } = await show('3/2');

    expect(paste(numerator(), text)).toBe(true);
    expect(values).toEqual([]);
  });
});

describe('the menu of a ratio (RAT-7)', () => {
  const dialog = () => page.getByRole('dialog', { name: 'Ratio 6/4' });

  it('opens from its button, which gets the focus back', async () => {
    const { ratio, values } = await show('6/4');
    await expect.element(button('Ratio menu')).toHaveAttribute('aria-haspopup', 'dialog');

    tap('Ratio menu');
    await expect.element(dialog()).toBeVisible();
    tap('Simplify 3/2');

    await expect.element(numerator()).toHaveValue('3');
    await expect.element(dialog()).not.toBeInTheDocument();
    expect(values).toEqual(['3/2']);
    expect(focusedElement()).toBe(ratio.shadowRoot!.querySelector('[aria-label="Ratio menu"]'));
  });

  it('is there for a ratio that is not valid', async () => {
    const { clipboard } = await show('6/');
    clipboard.text = '5/4';

    tap('Ratio menu');
    tap('Paste');

    await expect.element(denominator()).toHaveValue('4');
  });

  it('plays, and the size button shows and stops it (SND-2)', async () => {
    const { player } = await show('3/2');
    tap('Ratio menu');

    tap('Harmonic');

    expect(player.requests.map(({ mode }) => mode)).toEqual(['together']);
    await expect.element(playButton()).toHaveAttribute('aria-pressed', 'true');

    tap(/^Play/);
    expect(player.current).toBeUndefined();
  });

  it('opens once while Enter is held', async () => {
    await show('6/4');
    const menu = button('Ratio menu').element();
    const isRepeatIgnored = !menu.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true }),
    );

    expect(isRepeatIgnored).toBe(true);
  });
});

describe('the size for screen readers (GEN-1)', () => {
  const spoken = (ratio: Element) => ratio.shadowRoot!.querySelector('[aria-live="polite"]')!.textContent;

  it('is said 500 ms after the last change, and not at the start', async () => {
    vi.useFakeTimers();
    const { ratio } = await show('5/4');
    const change = async (text: string) => {
      ratio.value = ratioText(text);
      await ratio.updateComplete;
    };
    await vi.advanceTimersByTimeAsync(1000);
    expect(spoken(ratio)).toBe('');

    await change('6/4');
    await vi.advanceTimersByTimeAsync(499);
    await change('7/4');
    await vi.advanceTimersByTimeAsync(499);
    expect(spoken(ratio)).toBe('');

    await vi.advanceTimersByTimeAsync(1);
    await ratio.updateComplete;
    expect(spoken(ratio)).toBe('968.8 cents');
  });

  it('is said in the new unit, and is empty for an invalid ratio', async () => {
    vi.useFakeTimers();
    const { ratio, chooseUnit } = await show('3/2');

    chooseUnit({ kind: 'edo', edo: 12 });
    await ratio.updateComplete;
    await vi.advanceTimersByTimeAsync(500);
    await ratio.updateComplete;
    expect(spoken(ratio)).toBe('7 steps of 12-EDO, +2.0 cents');

    ratio.value = ratioText('3/');
    await ratio.updateComplete;
    await vi.advanceTimersByTimeAsync(500);
    await ratio.updateComplete;
    expect(spoken(ratio)).toBe('');
  });

  it('is not said for a quiet change, nor is what was to be said before it', async () => {
    vi.useFakeTimers();
    const { ratio } = await show('5/4');
    const change = async (text: string, isQuiet: boolean) => {
      Object.assign(ratio, { value: ratioText(text), isQuiet });
      await ratio.updateComplete;
    };
    const wait = async (time: number) => {
      await vi.advanceTimersByTimeAsync(time);
      await ratio.updateComplete;
    };
    await change('6/4', false);
    await wait(500);
    expect(spoken(ratio)).toBe('702.0 cents');
    await change('7/4', false);
    await wait(100);

    await change('9/8', true);
    expect(spoken(ratio)).toBe('');
    await wait(1000);
    expect(spoken(ratio)).toBe('');

    await change('9/8', false);
    await wait(1000);
    expect(spoken(ratio)).toBe('');
    await change('6/4', false);
    await wait(500);
    expect(spoken(ratio)).toBe('702.0 cents');
  });

  it('is said in a new unit also after a quiet change', async () => {
    vi.useFakeTimers();
    const { ratio, chooseUnit } = await show('5/4');
    Object.assign(ratio, { value: ratioText('3/2'), isQuiet: true });
    await ratio.updateComplete;

    chooseUnit({ kind: 'edo', edo: 12 });
    await ratio.updateComplete;
    await vi.advanceTimersByTimeAsync(500);
    await ratio.updateComplete;

    expect(spoken(ratio)).toBe('7 steps of 12-EDO, +2.0 cents');
  });

  it('is replaced by an error that is an alert, except after a quiet change', async () => {
    const { ratio } = await show('5/4');
    const alerts = () => page.getByRole('alert').elements();
    const change = async (text: string, isQuiet: boolean) => {
      Object.assign(ratio, { value: ratioText(text), isQuiet });
      await ratio.updateComplete;
    };

    await change('3/', true);
    await expect.element(page.getByText('Enter a number.').first()).toBeVisible();
    expect(alerts()).toEqual([]);

    await change('4/', false); // the same error, which was there before
    expect(alerts()).toEqual([]);

    await change('4/a', false);
    await expect.element(page.getByRole('alert')).toHaveTextContent('Use digits only.');

    await change('4/3', false);
    await change('4/', false);
    await expect.element(page.getByRole('alert')).toHaveTextContent('Enter a number.');
  });
});

describe('the layout of xc-ratio', () => {
  const fontSizeOf = (locator: ReturnType<typeof numerator>) => getComputedStyle(locator.element()).fontSize;

  it.each(['5/5559060566555523', '5559060566555523/5'])(
    'gives both numbers the size of the longer one: %s',
    async (text) => {
      const { ratio } = await show('5/4');
      const before = fontSizeOf(numerator());

      ratio.value = ratioText(text);
      await expect.element(numerator()).toHaveValue(ratio.value.numerator);
      await expect.element(denominator()).toHaveValue(ratio.value.denominator);

      expect(fontSizeOf(numerator())).not.toBe(before);
      expect(fontSizeOf(numerator())).toBe(fontSizeOf(denominator()));
    },
  );

  it.each([114, 149])(
    'has the steppers above and below the numbers at %d px, and nothing sticks out',
    async (width) => {
      const { parent, ratio, chooseUnit } = await show('531441/524288', { width });
      // The font of the app: the text sizes are calculated for it
      parent.style.fontFamily = "'Archivo Variable'";
      parent.style.fontVariantNumeric = 'tabular-nums lining-nums';
      expect(await document.fonts.load("600 15px 'Archivo Variable'")).not.toHaveLength(0);
      const isAbove = (one: string, other: ReturnType<typeof numerator>) =>
        button(one).element().getBoundingClientRect().bottom <= rectOf(other).top + 1;

      expect(isAbove('Increase numerator', numerator())).toBe(true);
      expect(rectOf(denominator()).bottom).toBeLessThanOrEqual(rectOf(button('Increase denominator')).top + 1);

      // The longest sizes that must fit
      for (const [text, edo] of [
        ['1000/2027', 0],
        ['3/2', 2000],
      ] as const) {
        ratio.value = ratioText(text);
        chooseUnit(edo === 0 ? { kind: 'cents' } : { kind: 'edo', edo });
        await ratio.updateComplete;
        await expect.element(button(new RegExp(`^Play ${text}`))).toBeInTheDocument();
        const problems = alsoWithWiderText(parent, () =>
          rectOf(playButton()).right > ratio.getBoundingClientRect().right - 44
            ? ['the size reaches into the menu']
            : [],
        );
        expect(problems).toEqual([]);
      }
    },
  );

  it('has the steps of an EDO and the offset on two lines when it is narrow, even with room for one', async () => {
    const { ratio, chooseUnit } = await show('5/4', { width: 259 });
    chooseUnit({ kind: 'edo', edo: 31 });
    await expect.element(playButton()).toHaveTextContent('10\\31 −0.8¢');

    const lines = ratio.shadowRoot!.querySelector('xc-size-button')!.shadowRoot!.querySelectorAll('.line');
    const [steps, offset] = [...lines].map((line) => line.getBoundingClientRect());

    expect(offset!.top).toBeGreaterThanOrEqual(steps!.bottom - 1);
  });

  it('keeps the full height of its numbers in a low window without the keyboard', async () => {
    const { parent, ratio } = await show('5/4', { height: 600 });
    const height = () => ratio.shadowRoot!.querySelector('.numbers')!.getBoundingClientRect().height;
    const full = height();

    parent.style.height = '120px';

    expect(height()).toBe(full);
  });

  it('shrinks its numbers, and not the line with the size, on a phone on its side with the keyboard', async () => {
    const { parent, openKeyboard } = await show('5/4', { height: 120 });
    openKeyboard();
    await expect.poll(() => rectOf(playButton()).bottom).toBeLessThanOrEqual(parent.getBoundingClientRect().bottom);

    for (const box of [numerator(), denominator()]) {
      focus(box);
      expect(rectOf(box).top).toBeGreaterThanOrEqual(parent.getBoundingClientRect().top);
      expect(rectOf(box).bottom).toBeLessThanOrEqual(rectOf(playButton()).top + 1);
    }
  });

  it('shows only the box under 88 px', async () => {
    const { parent, ratio, openKeyboard } = await show('5/4', { height: 56 });
    openKeyboard();
    await expect.poll(() => rectOf(numerator()).height).toBe(44);

    focus(denominator());

    expect(rectOf(denominator()).top).toBeGreaterThanOrEqual(parent.getBoundingClientRect().top);
    expect(rectOf(denominator()).bottom).toBeLessThanOrEqual(parent.getBoundingClientRect().bottom);
    expect(ratio.shadowRoot!.querySelector('.numbers')!.clientHeight).toBe(56); // and nothing under them
    await expect.element(playButton()).toBeInTheDocument(); // still there for screen readers
  });
});
