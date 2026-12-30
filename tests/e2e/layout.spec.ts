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
import { expect, fontsLoaded, storeState, test } from './fixtures.ts';

const TABS = ['From Ratio', 'To Ratio', 'Operations', 'Chord'];

async function open(page: Page, width: number, height: number, textSize: string): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.goto('./#/operations'); // the longest name
  // What the text size in the settings of the browser changes
  await page.addStyleTag({ content: `html { font-size: ${textSize} }` });
  await page.evaluate(() => document.fonts.ready);
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  return box!;
}

/** The contrast ratio of WCAG between two opaque colours, written as `rgb(…)`. */
function contrast(one: string, other: string): number {
  const [darker, lighter] = [one, other]
    .map((colour) => {
      const [red, green, blue] = colour.match(/[\d.]+/g)!.map((channel) => {
        const value = Number(channel) / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
    })
    .sort((a, b) => a - b);
  return (lighter! + 0.05) / (darker! + 0.05);
}

/** Each tab's link is a big enough target, inside the window, beside the one before, and shows all its text. */
async function expectLinksToFit(page: Page): Promise<void> {
  const { width, height } = page.viewportSize()!;
  let end = 0;
  for (const name of TABS) {
    const link = page.getByRole('link', { name });
    const box = await boxOf(link);
    expect(box.x).toBeGreaterThanOrEqual(end);
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(height);
    expect(await link.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);
    end = box.x + box.width;
  }
  expect(end).toBeLessThanOrEqual(width);
}

test.describe('the layout holds (PLT-5)', () => {
  for (const textSize of ['100%', '200%']) {
    for (const [width, height] of [
      [320, 640],
      [390, 844],
    ] as const) {
      test(`${width}×${height}, text at ${textSize}: tabs at the bottom`, async ({ page }) => {
        await open(page, width, height, textSize);

        const heading = page.getByRole('heading', { name: 'Operations' });
        await expect(heading).toBeInViewport({ ratio: 1 });
        expect(await heading.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);
        await expectLinksToFit(page);
        const main = await boxOf(page.getByRole('main'));
        const tabs = await boxOf(page.getByRole('navigation', { name: 'Tabs' }));
        expect(main.y + main.height).toBeCloseTo(tabs.y, 0);
        expect(tabs.y + tabs.height).toBeCloseTo(height, 0);
      });
    }

    for (const [width, height, barHeight, hasAppName] of [
      [640, 360, 48, false],
      [844, 390, 48, false],
      [840, 1000, 64, false],
      [999, 800, 64, false],
      [1000, 800, 64, true],
      [1280, 800, 64, true],
    ] as const) {
      test(`${width}×${height}, text at ${textSize}: tabs at the top`, async ({ page }) => {
        await open(page, width, height, textSize);

        await expectLinksToFit(page);
        const main = await boxOf(page.getByRole('main'));
        const tabs = await boxOf(page.getByRole('navigation', { name: 'Tabs' }));
        expect(main.y).toBeCloseTo(barHeight, 0);
        expect(main.y + main.height).toBeCloseTo(height, 0);
        expect(tabs.y + tabs.height).toBeLessThanOrEqual(main.y);
        const appName = page.getByRole('banner').getByText('Xenharmonic Calculator');
        await expect(appName).toBeVisible({ visible: hasAppName });
      });
    }
  }
});

for (const [width, height] of [
  [320, 640],
  [640, 360],
  [667, 375],
  [844, 390],
  [840, 1000],
  [960, 800],
  [1000, 800],
  [1280, 800],
] as const) {
  test(`${width}×${height}, larger text: the menu button is completely visible, with its margin (PLT-5)`, async ({
    page,
  }) => {
    await storeState(page, { settings: { unit: { kind: 'edo', edo: 9999 } } });
    await open(page, width, height, '135%');
    await expect(page.getByRole('button', { name: 'Interval size unit: 9999-EDO' })).toBeVisible();
    await fontsLoaded(page);

    const button = page.getByRole('button', { name: 'Menu', exact: true });
    await expect(button).toBeInViewport({ ratio: 1 });
    const { x, width: own } = await boxOf(button);
    expect(own).toBeGreaterThanOrEqual(44);
    expect(width - x - own).toBeCloseTo(width < 640 ? 8 : 24, 0);
  });
}

/** Without the limits, the text would be 27 px and 16.2 px at 320 px, and the names of the tabs wouldn't fit. */
for (const [width, textSize, headingSize, tabSize] of [
  [320, '200%', 19.52, 12.48],
  [1280, '100%', 20, 15],
  [1280, '200%', 27, 20.25],
] as const) {
  test(`${width} px wide, text at ${textSize}: the text has the size that the user has set, up to a limit`, async ({
    page,
  }) => {
    const fontSizeOf = (locator: Locator) =>
      locator.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
    await open(page, width, 800, textSize);

    expect(await fontSizeOf(page.getByRole('heading', { name: 'Operations' }))).toBeCloseTo(headingSize, 1);
    expect(await fontSizeOf(page.getByRole('link', { name: 'Operations' }))).toBeCloseTo(tabSize, 1);
  });
}

for (const [width, height] of [
  [320, 640],
  [844, 390],
  [1280, 800],
] as const) {
  test(`${width}×${height}: each tab scrolls to its end, and the bars stay`, async ({ page }) => {
    await open(page, width, height, '100%');
    const tabs = page.getByRole('navigation', { name: 'Tabs' });
    const before = await boxOf(tabs);

    for (const name of TABS) {
      await page.getByRole('link', { name }).evaluate((link: HTMLElement) => link.click());
      await expect(page.getByRole('heading', { name, level: 1 })).toBeAttached();
      await page.locator('.scroller').evaluate((scroller) => {
        const content = document.createElement('div');
        content.style.height = '3000px';
        const end = document.createElement('p');
        end.textContent = 'The end';
        scroller.append(content, end);
        scroller.scrollTop = scroller.scrollHeight;
      });

      const main = await boxOf(page.getByRole('main'));
      const end = await boxOf(page.getByText('The end', { exact: true }));
      expect(end.y).toBeGreaterThanOrEqual(main.y);
      expect(end.y + end.height).toBeLessThanOrEqual(main.y + main.height);
      expect(await boxOf(tabs)).toEqual(before);
    }
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`${width}×${height}, ${colorScheme}: the focus ring is inside the tabs and the buttons of the toolbar, and stands out`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      await open(page, width, height, '100%');

      const links = TABS.map((name) => page.getByRole('link', { name }));
      const names = ['Interval size unit: Cents', 'Menu'];
      const buttons = names.map((name) => page.getByRole('button', { name, exact: true }));
      for (const control of [...links, ...buttons]) {
        await control.focus();
        const ring = await control.evaluate((element) => {
          const { outlineStyle, outlineWidth, outlineOffset, outlineColor } = getComputedStyle(element);
          let behind: Element | null = element;
          while (behind !== null && getComputedStyle(behind).backgroundColor === 'rgba(0, 0, 0, 0)') {
            behind = behind.assignedSlot ?? behind.parentElement ?? (behind.getRootNode() as ShadowRoot).host ?? null;
          }
          return {
            style: outlineStyle,
            reach: parseFloat(outlineWidth) + parseFloat(outlineOffset),
            colour: outlineColor,
            background: getComputedStyle(behind).backgroundColor,
          };
        });

        expect(ring.style).toBe('solid');
        expect(ring.reach).toBeLessThanOrEqual(0);
        expect(contrast(ring.colour, ring.background)).toBeGreaterThanOrEqual(3);
      }
    });
  }
}

test('in a low window, only the content of a tab scrolls, and not the app with its toolbar', async ({ page }) => {
  await open(page, 640, 220, '100%');

  for (const name of TABS) {
    await page.getByRole('link', { name }).evaluate((link: HTMLElement) => link.click());
    await expect(page.getByRole('heading', { name, level: 1 })).toBeAttached();
    const hidden = await page.locator('xc-app').evaluate((app) => app.scrollHeight - app.clientHeight);

    expect(hidden, name).toBe(0);
  }
});

test('the page has the colour of the app around it, in both themes (GEN-2)', async ({ page }) => {
  const backgroundOf = (selector: string) =>
    page.locator(selector).evaluate((element) => getComputedStyle(element).backgroundColor);
  await page.goto('./');

  const colours = [];
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    const colour = await backgroundOf('xc-app');
    expect(await backgroundOf('html')).toBe(colour);
    colours.push(colour);
  }
  expect(colours[0]).not.toBe(colours[1]);
});

test('no container is named on a host, where Safari on iOS 27.3 finds it only in the same shadow root', async ({
  page,
}) => {
  await page.goto('./');

  for (const name of TABS) {
    await page.getByRole('link', { name }).evaluate((link: HTMLElement) => link.click());
    await expect(page.getByRole('heading', { name, level: 1 })).toBeAttached();
    const named = await page.evaluate(() => {
      const hostsIn = (root: ParentNode): Element[] =>
        [...root.querySelectorAll('*')].flatMap((element) =>
          element.shadowRoot === null ? [] : [element, ...hostsIn(element.shadowRoot)],
        );
      return hostsIn(document)
        .filter((host) => getComputedStyle(host).containerName !== 'none')
        .map((host) => host.localName);
    });

    expect(named, name).toEqual([]);
  }
});
