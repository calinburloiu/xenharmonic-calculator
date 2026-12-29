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
import type { RatioText } from '../core/input.ts';
import { ratio, type Ratio } from '../core/ratio.ts';
import type { TabId } from '../core/state/app-state.ts';
import type { XcRatioSheet, XcRatioSheetChange, XcRatioSheetPlay, XcRatioSheetSend } from './xc-ratio-sheet.ts';
import './xc-ratio-sheet.ts';

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

const COPIED_FOR = 900;
const DIGITS_61 = '1'.repeat(61);

const ratioText = (text: string): RatioText => {
  const [numerator, denominator] = text.split('/') as [string, string];
  return { numerator, denominator };
};

/** Opens the menu of a ratio: text can be changed, a `Ratio` is read-only. */
async function open(of: string | Ratio, targets: readonly TabId[] = []) {
  const parent = document.createElement('div');
  const contexts = provideContexts(parent);
  const sheet = document.createElement('xc-ratio-sheet');
  if (typeof of === 'string') {
    sheet.value = ratioText(of);
  } else {
    sheet.ratio = of;
  }
  sheet.targets = targets;
  const changes: string[] = [];
  parent.addEventListener('xc-change', (event) => {
    const { numerator, denominator } = (event as XcRatioSheetChange).detail.value;
    changes.push(`${numerator}/${denominator}`);
  });
  const plays: string[] = [];
  parent.addEventListener('xc-play', (event) => plays.push((event as XcRatioSheetPlay).detail.mode));
  document.body.append(parent);
  parent.append(sheet);
  await sheet.updateComplete;
  sheet.show(document.body);
  await expect.element(dialog()).toBeVisible();
  return { ...contexts, sheet, changes, plays };
}

const dialog = () => page.getByRole('dialog');
const alert = () => page.getByRole('alert');
const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
/** Not `locator.click()`, which can miss in WebKit: see docs/architecture/tooling.md. */
const press = (name: string | RegExp) => (button(name).element() as HTMLElement).click();
/** The names of the buttons, in their order, or only of those that can be used. */
const names = (which: 'all' | 'usable' = 'all') =>
  page
    .getByRole('button')
    .elements()
    .filter((element) => which === 'all' || !(element as HTMLButtonElement).disabled)
    .map((element) => element.getAttribute('aria-label') ?? element.textContent.trim())
    .filter((name) => name !== 'Close');
const isOpen = (sheet: XcRatioSheet) =>
  sheet.shadowRoot!.querySelector('xc-sheet')!.shadowRoot!.querySelector('dialog')!.open;

describe('xc-ratio-sheet (RAT-7)', () => {
  it('has the ratio as its title, and its items with their outcomes', async () => {
    await open('6/4');

    await expect.element(page.getByRole('dialog', { name: 'Ratio 6/4', exact: true })).toBeVisible();
    expect(names()).toEqual([
      'Copy 6/4',
      'Paste',
      'Normalize 3/2',
      'Simplify 3/2',
      'Invert 4/6',
      'Together',
      'One at a time',
    ]);
    expect(names('usable')).toEqual(names());
    await expect.element(button('Invert 4/6')).toHaveTextContent('Invert 4/6');
  });

  it.each([
    ['3/2', ['Copy 3/2', 'Paste', 'Invert 2/3', 'Together', 'One at a time']],
    ['3/1', ['Copy 3/1', 'Paste', 'Normalize 3/2', 'Invert 1/3', 'Together', 'One at a time']],
    ['1/1', ['Copy 1/1', 'Paste', 'Together', 'One at a time']],
    ['5/', ['Paste']],
    ['0/4', ['Paste']],
    [`${DIGITS_61}/4`, ['Paste']],
  ])('%s: only what is of use can be pressed', async (text, usable) => {
    await open(text);

    expect(names('usable')).toEqual(usable);
    expect(names()).toHaveLength(7);
  });

  it('has a plain title for a ratio that is not valid', async () => {
    await open('5/');

    await expect.element(page.getByRole('heading', { name: 'Ratio', exact: true })).toBeVisible();
    expect(names()).toContain('Copy');
  });

  it.each([
    ['Normalize 3/2', '3/2'],
    ['Simplify 3/1', '3/1'],
    ['Invert 4/12', '4/12'],
  ])('%s changes the ratio and closes', async (name, changed) => {
    const { sheet, changes } = await open('12/4');

    press(name);

    expect(changes).toEqual([changed]);
    expect(isOpen(sheet)).toBe(false);
  });

  it('leaves out what is longer than 24 characters, and speaks long numbers by their length (GEN-1)', async () => {
    const { sheet } = await open('123456789012/12345678901'); // 24 characters

    expect(names()).toContain('Invert 12345678901/123456789012');
    await expect.element(page.getByRole('dialog', { name: 'Ratio 123456789012/12345678901' })).toBeVisible();

    sheet.value = ratioText('1234567890123/2');
    await sheet.updateComplete;
    expect(names()).toContain('Invert 2/13-digit number');
    await expect.element(button('Invert 2/13-digit number')).toHaveTextContent('Invert 2/1234567890123');

    sheet.value = ratioText('123456789012/123456789013');
    await sheet.updateComplete;
    expect(names()).toEqual(['Copy', 'Paste', 'Normalize', 'Simplify', 'Invert', 'Together', 'One at a time']);
    expect(names('usable')).toContain('Copy');
    await expect.element(page.getByRole('heading', { name: 'Ratio', exact: true })).toBeVisible();
  });
});

describe('Copy (RAT-7)', () => {
  it('puts the ratio on the clipboard, says so for 0.9 s, and closes', async () => {
    vi.useFakeTimers();
    const { sheet, clipboard } = await open(' 6/04');

    press('Copy 6/4');
    await vi.advanceTimersByTimeAsync(COPIED_FOR - 1);

    expect(clipboard.text).toBe('6/4');
    await expect.element(page.getByRole('status')).toHaveTextContent('Copied');
    expect(isOpen(sheet)).toBe(true);

    await vi.advanceTimersByTimeAsync(1);
    expect(isOpen(sheet)).toBe(false);
  });

  it('stays open and explains itself if the system refuses', async () => {
    vi.useFakeTimers();
    const { sheet, clipboard } = await open('6/4');
    clipboard.isRefused = true;

    press('Copy 6/4');
    await vi.advanceTimersByTimeAsync(COPIED_FOR);

    await expect.element(alert()).toHaveTextContent('The ratio could not be copied.');
    await expect.element(page.getByRole('status')).toHaveTextContent('');
    expect(isOpen(sheet)).toBe(true);
  });

  it('does not close a menu that was opened again meanwhile', async () => {
    vi.useFakeTimers();
    const { sheet } = await open('6/4');
    press('Copy 6/4');
    await vi.advanceTimersByTimeAsync(500);

    sheet.close();
    sheet.show(document.body);
    await vi.advanceTimersByTimeAsync(COPIED_FOR);

    expect(isOpen(sheet)).toBe(true);
    await expect.element(page.getByRole('status')).toHaveTextContent('');
  });

  it('does nothing if the answer comes after the menu was closed', async () => {
    vi.useFakeTimers();
    const { sheet, clipboard } = await open('6/4');
    const release = clipboard.hold();
    press('Copy 6/4');

    sheet.close();
    sheet.show(document.body);
    release();
    await vi.advanceTimersByTimeAsync(20);
    await expect.element(page.getByRole('status')).toHaveTextContent('');

    await vi.advanceTimersByTimeAsync(COPIED_FOR);
    expect(isOpen(sheet)).toBe(true);
  });

  it('does not close the menu when Paste was tried meanwhile, and failed', async () => {
    vi.useFakeTimers();
    const { sheet, clipboard } = await open('6/4');
    press('Copy 6/4');
    await vi.advanceTimersByTimeAsync(500);
    clipboard.text = 'hello';

    press('Paste');
    await vi.advanceTimersByTimeAsync(COPIED_FOR);

    expect(isOpen(sheet)).toBe(true);
    await expect.element(alert()).toBeVisible();
    await expect.element(page.getByRole('status')).toHaveTextContent('');
  });
});

describe('Paste (RAT-7)', () => {
  it.each([
    ['6/4', '6/4'],
    [' 5 : 4\n', '5/4'],
  ])('%j replaces the ratio and closes', async (text, pasted) => {
    const { sheet, clipboard, changes } = await open('3/2');
    clipboard.text = text;

    press('Paste');

    await expect.poll(() => isOpen(sheet)).toBe(false);
    expect(changes).toEqual([pasted]);
  });

  it.each([
    ['hello', '“hello” is not a ratio. Copy something like 5/4 first.'],
    ['a much longer text than fits', '“a much longer text t…” is not a ratio. Copy something like 5/4 first.'],
    ['0/4', '“0/4” is not a ratio. Copy something like 5/4 first.'],
    [`${DIGITS_61}/4`, 'This ratio is too long: over 60 digits.'],
    ['', 'The clipboard is empty. Copy something like 5/4 first.'],
  ])('of %j stays open and explains itself', async (text, error) => {
    const { sheet, clipboard, changes } = await open('3/2');
    clipboard.text = text;

    press('Paste');

    await expect.element(alert()).toHaveTextContent(error);
    expect(isOpen(sheet)).toBe(true);
    expect(changes).toEqual([]);
  });

  it('stays open and explains itself if the system refuses, until the next answer', async () => {
    const { sheet, clipboard } = await open('3/2');
    clipboard.isRefused = true;

    press('Paste');
    await expect
      .element(alert())
      .toHaveTextContent('The clipboard could not be read. Allow pasting, or type the ratio.');
    expect(isOpen(sheet)).toBe(true);

    press('Copy 3/2');
    await expect.element(alert()).toHaveTextContent('The ratio could not be copied.');
  });

  it('forgets its error when the menu is closed', async () => {
    const { sheet } = await open('3/2');
    press('Paste');
    await expect.element(alert()).toBeVisible();

    sheet.close();
    sheet.show(document.body);

    await expect.element(alert()).not.toBeInTheDocument();
  });

  it('does nothing if the answer comes after the menu was closed', async () => {
    const { sheet, clipboard, changes } = await open('3/2');
    clipboard.text = '5/4';
    const release = clipboard.hold();
    press('Paste');

    sheet.close();
    sheet.show(document.body);
    release();
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(changes).toEqual([]);
    expect(isOpen(sheet)).toBe(true);
  });

  describe('on an iPhone, where a tap elsewhere refuses, and ends only after the answer', () => {
    const fire = (type: string) => document.body.dispatchEvent(new PointerEvent(type, { bubbles: true }));

    async function refuseWithTap() {
      vi.useFakeTimers();
      const context = await open('3/2');
      context.clipboard.isRefused = true;
      const release = context.clipboard.hold();
      press('Paste');
      fire('pointerdown');
      release();
      await vi.advanceTimersByTimeAsync(100);
      return context;
    }

    it('explains itself after that tap: otherwise the error moves another item under the finger', async () => {
      await refuseWithTap();
      expect(alert().elements()).toHaveLength(0);

      fire('pointerup');
      await vi.advanceTimersByTimeAsync(1000);

      expect(alert().elements()).toHaveLength(1);
    });

    it('is forgotten if that tap has chosen something else', async () => {
      const { clipboard } = await refuseWithTap();
      clipboard.isRefused = false;

      fire('pointerup');
      press('Copy 3/2');
      await vi.advanceTimersByTimeAsync(COPIED_FOR - 1);

      expect(alert().elements()).toHaveLength(0);
      await expect.element(page.getByRole('status')).toHaveTextContent('Copied');
    });
  });

  describe('again after an error: nothing moves under a finger that taps twice, or taps beside the Paste bubble', () => {
    const REFUSED = 'The clipboard could not be read. Allow pasting, or type the ratio.';
    const place = (name: string) => button(name).element().getBoundingClientRect().top;
    const places = () => [place('Copy 3/2'), place('Paste'), place('Invert 2/3')];
    const tap = (name: string) => {
      const element = button(name).element() as HTMLElement;
      element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
      element.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true }));
      element.click();
    };

    /** The error of `item` is shown, and the next answer is held back. */
    async function failOnce(item = 'Paste') {
      vi.useFakeTimers();
      const context = await open('3/2');
      const section = context.sheet.shadowRoot!.querySelector('xc-sheet')!.shadowRoot!.querySelector('section')!;
      section.getAnimations().forEach((slideIn) => slideIn.finish());
      context.clipboard.isRefused = true;
      tap(item);
      await vi.advanceTimersByTimeAsync(1000);
      expect(alert().elements()).toHaveLength(1);
      return { ...context, release: context.clipboard.hold() };
    }

    it.each(['Paste', 'Copy 3/2'])('keeps the error of %s until there is an answer', async (item) => {
      const { sheet } = await failOnce(item);
      const before = places();
      const error = alert().element().textContent;

      tap('Paste');
      await vi.advanceTimersByTimeAsync(5000);
      await sheet.updateComplete;

      expect(places()).toEqual(before);
      expect(alert().element().textContent).toBe(error);
    });

    it.each([
      ['another refusal', undefined, REFUSED],
      ['a shorter error', 'x'.repeat(61), '“xxxxxxxxxxxxxxxxxxxx…” is not a ratio. Copy something like 5/4 first.'],
      ['an empty clipboard', '', 'The clipboard is empty. Copy something like 5/4 first.'],
    ])('%s is shown only when a second tap can no longer follow', async (_, text, error) => {
      const { clipboard, release } = await failOnce();
      const before = places();
      const old = alert().element();
      if (text !== undefined) {
        clipboard.isRefused = false;
        clipboard.text = text;
      }

      tap('Paste');
      release();
      await vi.advanceTimersByTimeAsync(499);
      expect(places()).toEqual(before);
      expect(alert().element()).toBe(old);

      await vi.advanceTimersByTimeAsync(1);
      expect(alert().elements()).toHaveLength(1);
      await expect.element(alert()).toHaveTextContent(error);
      expect(alert().element()).not.toBe(old); // a new element, so that screen readers announce also the same error
    });

    it('a failed Copy is explained only when a second tap can no longer follow', async () => {
      const { release } = await failOnce();
      const before = places();
      const old = alert().element();

      tap('Copy 3/2');
      release();
      await vi.advanceTimersByTimeAsync(499);
      expect(places()).toEqual(before);
      expect(alert().element()).toBe(old);

      await vi.advanceTimersByTimeAsync(1);
      expect(alert().elements()).toHaveLength(1);
      await expect.element(alert()).toHaveTextContent('The ratio could not be copied.');
    });

    it('a second tap on Paste starts the wait again', async () => {
      const { release } = await failOnce();
      const old = alert().element();
      release();
      tap('Paste');
      await vi.advanceTimersByTimeAsync(300);
      tap('Paste');
      await vi.advanceTimersByTimeAsync(499);
      expect(alert().element()).toBe(old);

      await vi.advanceTimersByTimeAsync(1);
      expect(alert().element()).not.toBe(old);
    });
  });

  it('asks the clipboard inside the tap, or the browser refuses', async () => {
    const { clipboard } = await open('3/2');
    const readText = vi.spyOn(clipboard, 'readText');

    press('Paste');

    expect(readText).toHaveBeenCalledOnce();
  });
});

describe('an error in the menu (GEN-1)', () => {
  const RING = 5; // px: how far the focus ring reaches out of a button

  it.each(['Copy 3/2', 'Paste'])('is not covered by the focus ring of %s', async (name) => {
    const { clipboard } = await open('3/2');
    clipboard.isRefused = true;

    press(name);
    await expect.element(alert()).toBeVisible();

    const { bottom } = button(name).element().getBoundingClientRect();
    for (const part of alert().element().children) {
      expect(part.getBoundingClientRect().top).toBeGreaterThanOrEqual(bottom + RING);
    }
  });
});

describe('playback from the menu (SND-2)', () => {
  it.each([
    ['Together', 'together'],
    ['One at a time', 'oneAtATime'],
  ])('%s asks to play and closes', async (name, mode) => {
    const { sheet, plays } = await open('3/2');

    press(name);

    expect(plays).toEqual([mode]);
    expect(isOpen(sheet)).toBe(false);
  });

  it('is not offered for a ratio that is not audible', async () => {
    const { change, sheet } = await open('100/1');
    expect(names('usable')).toEqual(['Copy 100/1', 'Paste', 'Normalize 25/16', 'Invert 1/100']);

    change({ baseNote: { kind: 'frequency', note: 'C', octave: 4, a4: 440, frequency: 100 } });
    await sheet.updateComplete;

    expect(names('usable')).toContain('Together');
  });
});

describe('the menu of a read-only ratio (RAT-8)', () => {
  it('has only what does not change the ratio', async () => {
    await open(ratio(6, 4));

    await expect.element(page.getByRole('dialog', { name: 'Ratio 6/4', exact: true })).toBeVisible();
    expect(names()).toEqual(['Copy 6/4', 'Together', 'One at a time']);
  });

  it('copies every digit of a result, which may have more than can be typed (RAT-10)', async () => {
    const { clipboard } = await open(ratio(3n ** 200n, 2n ** 316n)); // 96 digits
    expect(names('usable')).toEqual(['Copy', 'Together', 'One at a time']);

    press('Copy');

    await expect.poll(() => clipboard.text).toBe(`${3n ** 200n}/${2n ** 316n}`);
  });
});

describe('Send to (RAT-7)', () => {
  const TOO_LONG = 'Too long to send: over 60 digits.';
  const FULL = 'The chord has 32 ratios, which is the most it can have.';

  it('has a button for each target, and asks to send the ratio as typed', async () => {
    const { sheet } = await open('6/4', ['from', 'operations']);
    const sent: unknown[] = [];
    document.body.addEventListener('xc-send', (event) => sent.push((event as XcRatioSheetSend).detail), { once: true });
    await expect.element(page.getByRole('heading', { name: 'Send to' })).toBeVisible();
    expect(names().slice(-2)).toEqual(['Send to From Ratio', 'Send to Operations']);

    press('Send to Operations');

    expect(sent).toEqual([{ ratio: ratio(6, 4), target: 'operations' }]);
    expect(isOpen(sheet)).toBe(true); // `xc-app` closes it, because the history depends on the target
  });

  it('is not there without targets', async () => {
    await open('6/4');

    expect(page.getByText('Send to').elements()).toEqual([]);
  });

  it('is offered for a read-only ratio (RAT-8)', async () => {
    await open(ratio(15, 8), ['from']);

    expect(names('usable')).toEqual(['Copy 15/8', 'Together', 'One at a time', 'Send to From Ratio']);
  });

  it.each(['5/', '0/4'])('is disabled for a ratio that is not valid: %s', async (text) => {
    await open(text, ['from']);

    await expect.element(button('Send to From Ratio')).toBeDisabled();
    expect(page.getByText(TOO_LONG).elements()).toEqual([]);
  });

  it.each([`4/${DIGITS_61}`, ratio(BigInt(DIGITS_61), 4)])(
    'is disabled over 60 digits, and says so: %s',
    async (of) => {
      await open(of, ['from']);

      await expect.element(button('Send to From Ratio')).toBeDisabled();
      await expect.element(page.getByText(TOO_LONG)).toBeVisible();
    },
  );

  it('is disabled for a chord that is full, and says so (CHD-1)', async () => {
    const { fillChord } = await open('6/4', ['from', 'chord']);
    await expect.element(button('Send to Chord')).toBeEnabled();
    expect(page.getByText(FULL).elements()).toEqual([]);

    fillChord();

    await expect.element(button('Send to Chord')).toBeDisabled();
    await expect.element(button('Send to From Ratio')).toBeEnabled();
    await expect.element(page.getByText(FULL)).toBeVisible();
  });

  it.each([
    ['a ratio that can not be sent anywhere', `4/${DIGITS_61}`, ['from', 'chord'], TOO_LONG],
    ['a ratio that is not valid', '5/', ['from', 'chord'], undefined],
    ['a menu that does not offer the chord', '6/4', ['from'], undefined],
  ] as const)('does not mention the full chord for %s', async (_, text, targets, note) => {
    const { fillChord } = await open(text, targets);

    fillChord();

    await expect.poll(() => page.getByText(TOO_LONG).elements()).toHaveLength(note === undefined ? 0 : 1);
    expect(page.getByText(FULL).elements()).toEqual([]);
  });
});
