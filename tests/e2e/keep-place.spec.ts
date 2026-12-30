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

import type { Locator, Page } from '@playwright/test';
import { closeKeyboard, expect, fontsLoaded, openKeyboard, storeState, test } from './fixtures.ts';

/** The last one is wide, and the prime factors and names of From Ratio are beside the ratio there. */
const SIZES = [
  [390, 640],
  [320, 640],
  [844, 326],
] as const;

const scroller = (page: Page) => page.locator(':is(xc-operations-tab, xc-from-tab) .scroller');
const button = (where: Page | Locator, name: string) => where.getByRole('button', { name, exact: true });
const topOf = (locator: Locator) => locator.evaluate((element) => element.getBoundingClientRect().top);
const times = (count: number, change: () => Promise<void>) => Array.from({ length: count }, () => change);
/** Without scrolling to it, as Playwright does. */
const click = (locator: Locator) => locator.evaluate((element: HTMLElement) => element.click());

/** To the end, or as far as the control stays visible. */
async function scrollDown(page: Page, control: Locator): Promise<void> {
  await fontsLoaded(page);
  await control.evaluate((element) => {
    let node: Node = element;
    while (!(node instanceof Element && node.classList.contains('scroller'))) {
      node = node.parentNode ?? (node as ShadowRoot).host;
    }
    node.scrollTop += element.getBoundingClientRect().top - node.getBoundingClientRect().top - 8;
  });
  expect(await scroller(page).evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
}

/** After each change, once all is laid out. */
async function expectToStay(control: Locator, changes: readonly (() => Promise<void>)[]): Promise<void> {
  const place = await topOf(control);
  for (const change of changes) {
    await change();
    await control.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve))));
    expect(await topOf(control)).toBeCloseTo(place, 0);
  }
}

for (const [width, height] of SIZES) {
  test.describe(`${width}×${height}: the page stays where it is when it gets shorter`, () => {
    test.use({ viewport: { width, height } });

    test('in Operations, with a stepper, Normalize and a number that is deleted (OPS-3)', async ({ page }) => {
      const operations = {
        first: { numerator: '3', denominator: '2' },
        second: { numerator: '7', denominator: '6' },
      };
      await storeState(page, { operations });
      await page.goto('./#/operations');
      const second = page.getByRole('group', { name: 'Second ratio' });
      const stepper = button(second, 'Increase denominator');
      await expect(page.getByRole('heading', { name: 'Names' })).toBeVisible();

      await scrollDown(page, stepper);
      await expectToStay(
        stepper,
        times(14, () => click(stepper)),
      );

      const normalize = button(page, 'Normalize');
      await scrollDown(page, normalize);
      await expectToStay(
        normalize,
        times(4, () => click(normalize)),
      );

      const box = second.getByRole('textbox', { name: 'Denominator' });
      await box.focus();
      await scrollDown(page, box);
      await expectToStay(box, [() => page.keyboard.press('Backspace')]);
      await expect(page.getByRole('heading', { name: 'Names' })).toBeHidden();
    });

    test('in From Ratio, with a stepper (FROM-3)', async ({ page }) => {
      await storeState(page, { from: { ratio: { numerator: '7', denominator: '4' } } });
      await page.goto('./#/from');
      const stepper = button(page, 'Increase denominator');
      await expect(page.getByRole('heading', { name: 'Names' })).toBeVisible();

      await scrollDown(page, stepper);
      await expectToStay(
        stepper,
        times(8, () => click(stepper)),
      );
    });
  });
}

test.describe('in From Ratio with the on-screen keyboard (FROM-3, PLT-5)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the page stays where it is, and the empty space is gone when it closes', async ({ page }) => {
    await storeState(page, { from: { ratio: { numerator: '7', denominator: '4' } } });
    await page.goto('./#/from');
    const box = page.getByRole('textbox', { name: 'Denominator' });
    const stepper = button(page, 'Increase denominator');
    await box.focus();
    await openKeyboard(page, 474);

    await scrollDown(page, stepper);
    await expectToStay(
      stepper,
      times(8, () => click(stepper)),
    );
    await expectToStay(stepper, [() => page.keyboard.press('Backspace')]); // a step selects the number

    await closeKeyboard(page);
    const spare = () => scroller(page).evaluate((element) => element.scrollHeight - element.clientHeight);
    await expect.poll(spare).toBe(0);
  });
});
