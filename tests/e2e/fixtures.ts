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

import { test as base, type BrowserContext, type Locator, type Page } from '@playwright/test';

export { expect } from '@playwright/test';

/** `press` taps on a phone and clicks on desktop, as a user does. */
export const test = base.extend<{ press: (locator: Locator) => Promise<void> }>({
  press: async ({ hasTouch }, use) => {
    await use((locator) => (hasTouch ? locator.tap() : locator.click()));
  },
});

/** Whenever the app opens in the page or in the context, it finds this as the saved part of its state. */
export async function storeState(where: Page | BrowserContext, state: object): Promise<void> {
  await where.addInitScript(
    (json) => {
      // An empty page has no storage
      if (location.href !== 'about:blank') {
        localStorage.setItem('xenharmonic-calculator/state', json);
      }
    },
    JSON.stringify({ version: 1, ...state }),
  );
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
