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

import { afterEach, describe, expect, it } from 'vitest';
import { css, html, render } from 'lit';
import { keepPlace, keepPlaceStyles } from './keep-place.ts';

afterEach(() => document.body.replaceChildren());

/** A scroller of 200 px, whose content is `height` px high. */
function show(height: number) {
  const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
  const styles = css`
    .scroller {
      box-sizing: border-box;
      overflow: auto;
      height: 200px;
      padding: 5px 0 16px;
    }
  `;
  render(
    html`<style>
        ${keepPlaceStyles.cssText + styles.cssText}
      </style>
      <div class="scroller"><div class="content"></div></div>`,
    root,
  );
  const scroller = root.querySelector<HTMLElement>('.scroller')!;
  const content = root.querySelector<HTMLElement>('.content')!;
  const resize = (to: number) => (content.style.height = `${to}px`);
  resize(height);
  return {
    scroller,
    change: (to: number, isNewLayout = false) => {
      keepPlace(root, isNewLayout);
      resize(to);
    },
  };
}

describe('keepPlace', () => {
  it('keeps the page where it is when its content gets shorter', () => {
    const { scroller, change } = show(600);
    scroller.scrollTop = 1000;
    const end = scroller.scrollTop;

    change(300);

    expect(scroller.scrollTop).toBe(end);
    expect(scroller.scrollHeight).toBe(end + 200); // no longer than before
  });

  it('needs no more than what is visible, and has no memory', () => {
    const { scroller, change } = show(600);
    scroller.scrollTop = 150;
    change(200);
    expect(scroller.scrollHeight).toBe(350);

    scroller.scrollTop = 40;
    change(190);
    expect(scroller.scrollHeight).toBe(240);

    scroller.scrollTop = 0;
    change(190);
    expect(scroller.scrollHeight).toBe(211);
  });

  it('leaves a page alone that gets longer', () => {
    const { scroller, change } = show(600);
    scroller.scrollTop = 100;

    change(700);

    expect(scroller.scrollTop).toBe(100);
    expect(scroller.scrollHeight).toBe(721);
  });

  it('keeps nothing for a new layout', () => {
    const { scroller, change } = show(600);
    scroller.scrollTop = 300;
    change(500);

    change(100, true);

    expect(scroller.scrollTop).toBe(0);
    expect(scroller.scrollHeight).toBe(200);
  });

  it('does nothing before the first update', () => {
    expect(() => keepPlace(document.createElement('div'), false)).not.toThrow();
  });
});
