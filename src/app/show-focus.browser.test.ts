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
import { showFocusOnTab } from './show-focus.ts';

let stop: (() => void) | undefined;

afterEach(() => {
  stop?.();
  document.body.replaceChildren();
});

/** A scroller that shows the first of two buttons and half of the second, both in the same shadow root. */
function setUp() {
  stop = showFocusOnTab();
  const scroller = document.createElement('div');
  scroller.style.cssText = 'height: 60px; overflow: auto';
  const component = document.createElement('div');
  component.attachShadow({ mode: 'open' }).innerHTML = `
    <style>button { display: block; height: 40px; margin: 0; scroll-margin: 6px }</style>
    <button>One</button><button>Two</button><div style="height: 500px"></div>`;
  scroller.append(component);
  document.body.append(scroller);
  const [one, two] = component.shadowRoot!.querySelectorAll('button');
  /** As in Firefox, which doesn't scroll to what is partly visible. */
  const focus = (button: HTMLElement, focusVisible: boolean) => button.focus({ preventScroll: true, focusVisible });
  focus(one!, true);
  return { scroller, one: one!, two: two!, focus };
}

const press = (type: string, key: string, modifiers: KeyboardEventInit = {}) =>
  document.activeElement!.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, composed: true, ...modifiers }));

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

describe('showFocusOnTab (GEN-1)', () => {
  it.each([
    ['before the focus moves, as while the key is held', 'keydown'],
    ['after the focus has moved', 'keyup'],
  ])('scrolls to a control that is partly visible, with its focus ring: Tab comes %s', async (_, type) => {
    const { scroller, two, focus } = setUp();

    if (type === 'keydown') {
      press(type, 'Tab');
      focus(two, true);
    } else {
      focus(two, true);
      press(type, 'Tab');
    }
    await nextFrame();

    expect(scroller.scrollTop).toBe(2 * 40 + 6 - 60);
  });

  it("doesn't scroll for another key, or when the focus ring isn't shown", async () => {
    const { scroller, two, focus } = setUp();

    focus(two, true);
    press('keydown', 'Enter');
    press('keyup', 'Enter');
    await nextFrame();
    expect(scroller.scrollTop).toBe(0);

    two.blur();
    focus(two, false);
    press('keyup', 'Tab');
    await nextFrame();
    expect(scroller.scrollTop).toBe(0);
  });

  it.each([
    ['Ctrl+Tab', { ctrlKey: true }],
    ['Ctrl+Shift+Tab', { ctrlKey: true, shiftKey: true }],
    ['Cmd+Tab', { metaKey: true }],
  ])("doesn't scroll for %s, which switches to another tab or app", async (_, modifiers) => {
    const { scroller, two, focus } = setUp();

    focus(two, true);
    press('keydown', 'Tab', modifiers);
    press('keyup', 'Tab', modifiers);
    await nextFrame();

    expect(scroller.scrollTop).toBe(0);
  });

  it.each([
    ['Shift+Tab', { shiftKey: true }],
    ['Alt+Tab', { altKey: true }],
    ['Shift+Alt+Tab', { shiftKey: true, altKey: true }],
  ])('scrolls for %s, too: Safari uses Alt for links and buttons', async (_, modifiers) => {
    const { scroller, two, focus } = setUp();

    focus(two, true);
    press('keyup', 'Tab', modifiers);
    await nextFrame();

    expect(scroller.scrollTop).toBe(2 * 40 + 6 - 60);
  });

  it('stops', async () => {
    const { scroller, two, focus } = setUp();
    stop!();

    focus(two, true);
    press('keyup', 'Tab');
    await nextFrame();

    expect(scroller.scrollTop).toBe(0);
  });
});
