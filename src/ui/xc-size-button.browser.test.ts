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

import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { provideContexts } from '../../tests/support/contexts.ts';
import { focusedElement } from '../../tests/support/focus.ts';
import { centsOf } from '../core/interval-size.ts';
import { ratio } from '../core/ratio.ts';
import './xc-size-button.ts';

const C4 = 440 * 2 ** (-9 / 12);

afterEach(() => document.body.replaceChildren());

async function show(numerator = 5, denominator = 4) {
  const parent = document.createElement('div');
  const contexts = provideContexts(parent);
  document.body.append(parent);
  const add = async (numerator: number, denominator: number) => {
    const button = document.createElement('xc-size-button');
    button.cents = centsOf(ratio(numerator, denominator));
    button.name = `${numerator}/${denominator}`;
    parent.append(button);
    await button.updateComplete;
    return button;
  };
  return { ...contexts, add, size: await add(numerator, denominator) };
}

const button = (name: string | RegExp = /^Play/) => page.getByRole('button', { name });
/** Not `locator.click()`, which can miss in WebKit: see docs/architecture/tooling.md. */
const tap = (name?: string | RegExp) => (button(name).element() as HTMLElement).click();

describe('the size on xc-size-button (RAT-5)', () => {
  it('is shown in the unit chosen, and named with the ratio', async () => {
    const { chooseUnit } = await show();
    await expect.element(button('Play 5/4, 386.3 cents')).toHaveTextContent('386.3¢');

    chooseUnit({ kind: 'edo', edo: 31 });

    await expect.element(button('Play 5/4, 10 steps of 31-EDO, −0.8 cents')).toHaveTextContent('10\\31 −0.8¢');
  });
});

describe('a size without a ratio on xc-size-button (TO-5)', () => {
  it.each([
    [400, 'Play 400.0 cents'],
    [12000, '12000.0 cents, too high to play'],
  ])('is named by itself: %d', async (cents, name) => {
    const { size } = await show();

    Object.assign(size, { cents, name: '' });

    await expect.element(button(/cents/)).toHaveAccessibleName(name);
  });
});

describe('playback with xc-size-button (RAT-9, SND-1)', () => {
  it('plays 1/1 and the interval in the default mode, and shows that it plays', async () => {
    const { player, change } = await show(2, 1);
    change({ playMode: 'together' });
    await expect.element(button()).toHaveAttribute('aria-pressed', 'false');

    tap();

    await expect.element(button()).toHaveAttribute('aria-pressed', 'true');
    expect(player.requests).toEqual([
      { frequencies: [expect.closeTo(C4, 6), expect.closeTo(2 * C4, 6)], mode: 'together' },
    ]);
  });

  it('plays from the base note of the settings (SND-3)', async () => {
    const { player, change } = await show(2, 1);
    change({ baseNote: { kind: 'frequency', frequency: 100, note: 'C', octave: 4, a4: 440 } });

    tap();

    expect(player.requests[0]!.frequencies).toEqual([100, 200]);
  });

  it('plays in the mode that it is asked for', async () => {
    const { player, size } = await show();

    size.play('together');

    expect(player.requests).toMatchObject([{ mode: 'together' }]);
    expect(player.current).toBe(size);
  });

  it('stops when it is tapped again', async () => {
    const { player } = await show();
    tap();

    tap();

    expect(player.current).toBeUndefined();
    expect(player.requests).toHaveLength(1);
    await expect.element(button()).toHaveAttribute('aria-pressed', 'false');
  });

  it('shows when the sound has come to its end', async () => {
    const { player } = await show();
    tap();
    await expect.element(button()).toHaveAttribute('aria-pressed', 'true');

    player.finish();

    await expect.element(button()).toHaveAttribute('aria-pressed', 'false');
  });

  it('no longer shows that it plays when another one starts', async () => {
    const { add } = await show(5, 4);
    await add(3, 2);
    tap(/3\/2/);
    await expect.element(button(/3\/2/)).toHaveAttribute('aria-pressed', 'true');

    tap(/5\/4/);

    await expect.element(button(/3\/2/)).toHaveAttribute('aria-pressed', 'false');
    await expect.element(button(/5\/4/)).toHaveAttribute('aria-pressed', 'true');
  });

  it.each([
    ['another interval', { cents: 0, name: '1/1' }],
    ['another ratio of the same interval', { name: '10/8' }],
  ])('stops when it gets %s', async (_, change) => {
    const { player, size } = await show();
    tap();

    Object.assign(size, change);
    await size.updateComplete;

    expect(player.current).toBeUndefined();
  });

  it("doesn't stop when the unit changes", async () => {
    const { player, size, chooseUnit } = await show();
    tap();

    chooseUnit({ kind: 'edo', edo: 31 });
    await size.updateComplete;

    expect(player.current).toBe(size);
  });

  it('stops when it is removed', async () => {
    const { player, size } = await show();
    tap();

    size.remove();

    expect(player.current).toBeUndefined();
  });

  it('leaves the focus where it is when it is pressed, so that the keyboard stays open', async () => {
    await show();

    const mouseDown = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    button().element().dispatchEvent(mouseDown);

    expect(mouseDown.defaultPrevented).toBe(true);
  });

  it('is touched itself, and not its icon, which changes when the sound ends', async () => {
    const { size } = await show();
    const { x, y, width, height } = size.shadowRoot!.querySelector('xc-icon')!.getBoundingClientRect();
    expect(width).toBeGreaterThan(0);

    const touched = size.shadowRoot!.elementFromPoint(x + width / 2, y + height / 2);

    expect(touched).toBe(button().element());
  });

  it('passes the focus on to its button', async () => {
    const { size } = await show();

    size.focus();

    expect(focusedElement()).toBe(button().element());
  });

  it("isn't pressed again and again while Enter is held", async () => {
    await show();
    const press = (repeat: boolean) => {
      const keyDown = new KeyboardEvent('keydown', { key: 'Enter', repeat, bubbles: true, cancelable: true });
      button().element().dispatchEvent(keyDown);
      return keyDown.defaultPrevented;
    };

    expect(press(false)).toBe(false);
    expect(press(true)).toBe(true);
  });
});

describe('an interval that is not audible (SND-1)', () => {
  it.each([
    [404, 1, '10389.9¢ Too high to play', '404/1, 10389.9 cents, too high to play'],
    [1, 14, '−4568.8¢ Too low to play', '1/14, −4568.8 cents, too low to play'],
  ])('%d/%d says why it cannot be played, and does nothing', async (numerator, denominator, text, name) => {
    const { player, size } = await show(numerator, denominator);

    await expect.element(button(name)).toHaveAttribute('aria-disabled', 'true');
    await expect.element(button(name)).not.toHaveAttribute('aria-pressed');
    await expect.element(button(name)).toHaveTextContent(text);
    tap(name);
    size.play('together');

    expect(player.requests).toEqual([]);
  });

  it('keeps the focus when it becomes so', async () => {
    const { size } = await show();
    (button().element() as HTMLElement).focus();

    Object.assign(size, { cents: 12000, name: '1024/1' });

    await expect.element(button(/too high to play$/)).toBeInTheDocument();
    expect(size.shadowRoot!.activeElement).toBe(button(/too high to play$/).element());
  });
});
