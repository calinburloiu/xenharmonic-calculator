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
import { mayLoseEnd } from './lost-touch.ts';

afterEach(() => document.body.replaceChildren());

/** An input of 300 x 100 px with the focus, at the top left. Its text is 22 px high, in the middle. */
function focusInput(properties: { type?: string; value?: string }, style = ''): void {
  const input = Object.assign(document.createElement('input'), properties);
  input.style.cssText = `position: fixed; left: 0; top: 0; width: 300px; height: 100px; box-sizing: border-box;
    margin: 0; border: 0; padding: 0; font-size: 20px; ${style}`;
  document.body.append(input);
  input.focus();
  expect(document.activeElement).toBe(input);
}

const press = (clientX: number, clientY: number, pointerType = 'touch') =>
  new PointerEvent('pointerdown', { clientX, clientY, pointerType });

describe('mayLoseEnd', () => {
  it.each([
    ['touch', true],
    ['pen', true],
    ['mouse', false],
  ])('for a press with %s near the number in use: %s', (pointerType, expected) => {
    focusInput({ value: '5' }, 'text-align: center');

    expect(mayLoseEnd(press(150, 100, pointerType))).toBe(expected);
  });

  it('is false near a control without text, as a radio button that was tapped', () => {
    focusInput({ type: 'radio' });

    expect(mayLoseEnd(press(150, 50))).toBe(false);
  });

  it('reaches 60 px, so that it is enough also with the page at 75%', () => {
    focusInput({ value: '5' }, 'text-align: center');

    expect(mayLoseEnd(press(150, 50 + 11 + 59))).toBe(true);
    expect(mayLoseEnd(press(150, 50 + 11 + 61))).toBe(false);
  });

  it('is measured from the text, which the padding below it moves up', () => {
    focusInput({ value: '5' }, 'text-align: center; padding-bottom: 20px');

    expect(mayLoseEnd(press(150, 40 + 11 + 59))).toBe(true);
    expect(mayLoseEnd(press(150, 40 + 11 + 61))).toBe(false);
  });

  it('is measured from the whole width of a box whose text is not centered', () => {
    focusInput({ value: '5' });

    expect(mayLoseEnd(press(359, 50))).toBe(true);
    expect(mayLoseEnd(press(361, 50))).toBe(false);
  });
});
