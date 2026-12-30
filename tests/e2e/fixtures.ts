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

import { expect, test as base, type BrowserContext, type Locator, type Page } from '@playwright/test';

export { expect };

/**
 * `press` taps on a phone and clicks on desktop, as a user does. Whatever a test plays goes on until something stops it:
 * see `keepSounding`.
 */
export const test = base.extend<{ press: (locator: Locator) => Promise<void> }>({
  context: async ({ context }, use) => {
    await context.addInitScript(keepSounding);
    await use(context);
  },
  press: async ({ hasTouch }, use) => {
    await use((locator) => (hasTouch ? locator.tap() : locator.click()));
  },
});

/**
 * Makes the sound independent of the computer. Without an audio output, as in CI's container, a context never runs in
 * Firefox, and the player gives up after 3 s. With one, a sound ends by itself after some seconds, which a slow test can
 * miss. So every context reports that it runs, and no note ends. The tests of `WebAudioPlayer` check both cases.
 */
function keepSounding(): void {
  AudioContext.prototype.resume = () => Promise.resolve();
  Object.defineProperty(AudioContext.prototype, 'state', { get: () => 'running' });
  OscillatorNode.prototype.stop = () => {}; // a sound that the app stops fades out all the same
}

/**
 * Whenever the app opens in the page or in the context, it finds this as the saved part of its state. It has no version,
 * unless `state` has one, so that every build reads it as it is: `npm run qa` compares two of them.
 */
export async function storeState(where: Page | BrowserContext, state: object): Promise<void> {
  await where.addInitScript((json) => {
    // An empty page has no storage
    if (location.href !== 'about:blank') {
      localStorage.setItem('xenharmonic-calculator/state', json);
    }
  }, JSON.stringify(state));
}

/**
 * Call it before measuring text. Until its font is loaded, text has another one, which is wider. The font is requested
 * only for text that is there: so first wait for the text.
 */
export async function fontsLoaded(page: Page): Promise<void> {
  await page.evaluate(async () => {
    document.body.getBoundingClientRect(); // the browser requests a font when it lays out the text
    await document.fonts.ready;
  });
}

/** Leaves only `height` px of the page visible, as the on-screen keyboard does. Browsers on a computer have none. */
export async function openKeyboard(page: Page, height: number): Promise<void> {
  await page.evaluate((height) => {
    Object.defineProperty(visualViewport, 'height', { configurable: true, value: height });
    visualViewport!.dispatchEvent(new Event('resize'));
  }, height);
}

export async function closeKeyboard(page: Page): Promise<void> {
  await page.evaluate(() => {
    Reflect.deleteProperty(visualViewport!, 'height');
    visualViewport!.dispatchEvent(new Event('resize'));
  });
}

/** Whether all of it can be seen above `height`, and nothing cuts it off. */
export async function isVisibleAbove(locator: Locator, height: number): Promise<boolean> {
  const { y, height: own } = (await locator.boundingBox())!;
  const isInside = await locator.evaluate((element) => {
    const { top, bottom } = element.getBoundingClientRect();
    for (let node: Node | null = element; node !== null; node = node.parentNode ?? (node as ShadowRoot).host ?? null) {
      if (node instanceof HTMLElement && getComputedStyle(node).overflowY !== 'visible') {
        const outer = node.getBoundingClientRect();
        if (top < outer.top - 1 || bottom > outer.bottom + 1) {
          return false;
        }
      }
    }
    return true;
  });
  return isInside && y >= -1 && y + own <= height + 1;
}

/** Opens an item of the menu in the toolbar. */
export async function openFromMenu(
  page: Page,
  press: (locator: Locator) => Promise<void>,
  item: 'Settings' | 'Help' | 'About' | 'Credits and licenses',
): Promise<void> {
  for (const name of ['Menu', item]) {
    await press(page.getByRole('button', { name, exact: true }));
  }
  await expect(page.getByRole('dialog', { name: item })).toBeVisible();
  await page.waitForTimeout(500); // until then, the sheet ignores a tap where the item was: see DoubleClickGuard
}
