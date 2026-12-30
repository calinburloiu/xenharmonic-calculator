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

import type { Page } from '@playwright/test';
import { expect, storeState, test } from './fixtures.ts';

const recentEdos = [5, 7, 12, 19, 22, 24, 31, 41, 53, 72];
const ratios = [17, 18, 19, 20, 21, 22, 24, 26, 28].map((n) => ({ numerator: `${n}`, denominator: '16' }));

/** The scrolling areas, the tab and the buttons that lead there, and a control in the area to start from. */
const AREAS: readonly (readonly [name: string, hash: string, openers: readonly string[], last: string])[] = [
  ['From Ratio', '#/from', [], 'xc-from-tab .find'],
  ['To Ratio', '#/to', [], 'xc-to-tab li:last-child xc-size-button button'],
  ['an open candidate', '#/to', ['5/4, error −13.7 cents'], 'xc-candidate-details [aria-haspopup]'],
  ['Operations', '#/operations', [], 'xc-result-ratio .menu'],
  ['Chord', '#/chord', [], 'xc-chord-tab li:last-child xc-size-button button'],
  ['an open ratio of a chord', '#/chord', ['28/16'], 'xc-chord-tab li:last-child xc-ratio .menu'],
  ['the ratio menu', '#/from', ['Ratio menu'], 'xc-ratio-sheet .targets button:last-child'],
  ['the unit sheet', '#/from', ['Interval size unit: Cents'], 'xc-unit-sheet li:last-child button'],
  ['the menu', '#/from', ['Menu'], 'xc-menu-sheet li:last-child button'],
  ['the settings', '#/from', ['Menu', 'Settings'], 'xc-settings-sheet section:last-child input:checked'],
  ['the licenses', '#/from', ['Menu', 'Credits and licenses'], 'xc-licenses-sheet [role=region]'],
];

/** It is taller than its area, so the upper and the lower side of its ring can't always be visible. */
const TALL = 'SECTION License texts';

interface Focused {
  readonly name: string;
  /** Whether it is in a scrolling area, or one itself. */
  readonly isInside: boolean;
  /** By how many px the ring is cut off, at the sides where it is. */
  readonly cutOff: Readonly<Record<string, number>>;
}

/** With ten recent EDOs, a chord and larger text. */
async function open(page: Page, width: number, height: number, hash = ''): Promise<void> {
  await page.setViewportSize({ width, height });
  await storeState(page, { settings: { unit: { kind: 'cents' }, recentEdos }, chord: { ratios } });
  await page.goto(`./${hash}`);
  await page.addStyleTag({ content: 'html { font-size: 135% }' });
}

function focused(page: Page): Promise<Focused> {
  return page.evaluate(async () => {
    for (let i = 0; i < 2; i++) {
      await new Promise(requestAnimationFrame); // the app scrolls in the next frame
    }
    let element = document.activeElement!;
    while (element.shadowRoot?.activeElement) {
      element = element.shadowRoot.activeElement;
    }
    const { outlineOffset, outlineWidth, outlineStyle } = getComputedStyle(element);
    const reach = outlineStyle === 'none' ? 0 : parseFloat(outlineOffset) + parseFloat(outlineWidth);
    const ring = element.getBoundingClientRect();
    const cutOff: Record<string, number> = {};
    let isInside = getComputedStyle(element).overflowY === 'auto'; // Firefox stops at the area, too
    const parentOf = (node: Element): Element | null =>
      node.assignedSlot ?? node.parentElement ?? (node.getRootNode() as ShadowRoot).host ?? null;
    for (let area = parentOf(element); area !== null; area = parentOf(area)) {
      const { overflowY } = getComputedStyle(area);
      isInside ||= overflowY === 'auto';
      if (overflowY !== 'visible') {
        const { left, top } = area.getBoundingClientRect();
        const rooms = {
          left: ring.left - reach - left,
          right: left + area.clientWidth - ring.right - reach,
          top: ring.top - reach - top,
          bottom: top + area.clientHeight - ring.bottom - reach,
        };
        for (const [side, room] of Object.entries(rooms)) {
          if (room < -0.5) {
            cutOff[side] = Math.max(cutOff[side] ?? 0, Math.round(-room * 10) / 10);
          }
        }
      }
      if (area.tagName === 'DIALOG') {
        break; // the top layer: nothing further up cuts it off
      }
    }
    const name = (element.getAttribute('aria-label') ?? element.textContent).trim().replace(/\s+/g, ' ');
    return { name: `${element.tagName} ${name}`, isInside, cutOff };
  });
}

for (const [width, height] of [
  [320, 640],
  [844, 390],
  [1280, 800],
] as const) {
  for (const [area, hash, openers, last] of AREAS) {
    test(`${width}×${height}, larger text: the whole focus ring is visible in ${area} (GEN-1)`, async ({
      page,
      press,
      browserName,
    }) => {
      const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'; // by default, Tab skips buttons in Safari
      await open(page, width, height, hash);
      for (const name of openers) {
        await press(page.getByRole('button', { name, exact: true }).first());
      }
      const wrong: Record<string, unknown> = {};
      const names = new Set<string>();
      /** Goes on until the focus leaves the area. */
      const go = async (key: string) => {
        for (let i = 0; i < 40; i++) {
          await page.keyboard.press(key);
          const { name, isInside, cutOff } = await focused(page);
          if (!isInside) {
            return;
          }
          names.add(name);
          const sides = Object.entries(cutOff).filter(([side]) => name !== TALL || side === 'left' || side === 'right');
          if (sides.length > 0) {
            wrong[`${key}, ${name}`] = Object.fromEntries(sides);
          }
        }
      };

      const end = page.locator(last);
      await end.focus();
      await go(`Shift+${tab}`);
      await go(tab);

      expect(names.size).toBeGreaterThan(2);
      expect(wrong).toEqual({});
    });
  }
}

test('a tap on a row that is partly visible chooses it and scrolls nothing', async ({ page, press, hasTouch }) => {
  await open(page, 320, 640);
  await press(page.getByRole('button', { name: 'Interval size unit: cents' }));
  const content = page.locator('xc-unit-sheet .content');
  const row = page.getByRole('button', { name: /^31-EDO/ });
  const lowerEdge = await content.evaluate((element) => element.getBoundingClientRect().bottom);
  const { x, y, height } = (await row.boundingBox())!;
  expect(y).toBeLessThan(lowerEdge - 10);
  expect(y + height).toBeGreaterThan(lowerEdge + 10);
  const scrolled = await content.evaluateHandle((element) => {
    const positions: number[] = [];
    element.addEventListener('scroll', () => positions.push(element.scrollTop));
    return positions;
  });

  await (hasTouch ? page.touchscreen.tap(x + 20, y + 5) : page.mouse.click(x + 20, y + 5));

  await expect(page.getByRole('button', { name: 'Interval size unit: 31-EDO' })).toBeVisible();
  expect(await scrolled.jsonValue()).toEqual([]);
});
