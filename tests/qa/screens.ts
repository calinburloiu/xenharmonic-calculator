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

import { writeFile } from 'node:fs/promises';
import type { Locator, Page } from '@playwright/test';
import { expect, test as base } from '../e2e/fixtures.ts';

export { closeKeyboard, expect, openKeyboard, storeState } from '../e2e/fixtures.ts';

interface Fixtures {
  /** Takes note of something that isn't as it should be. The test goes on, and the run fails at its end. */
  report: (finding: string) => void;
}

/**
 * Taps where the size is one of a phone, and always in WebKit, whose mouse can miss on a Mac. Reports the errors and
 * warnings in the console.
 */
export const test = base.extend<Fixtures>({
  hasTouch: async ({ browserName, viewport }, use) => {
    await use(browserName === 'webkit' || (browserName === 'chromium' && viewport!.width < 1000));
  },
  report: [
    async ({ context }, use, testInfo) => {
      const report = (finding: string): void => {
        if (!testInfo.annotations.some(({ description }) => description === finding)) {
          testInfo.annotations.push({ type: 'finding', description: finding });
        }
      };
      context.on('console', (message) => {
        if (['error', 'warning'].includes(message.type())) {
          report(`console of ${message.page()?.url()}: ${message.text()}`);
        }
      });
      context.on('weberror', (error) => report(`uncaught: ${error.error().message}`));
      await use(report);
    },
    { auto: true },
  ],
});

export const SIZES = [
  [390, 844],
  [320, 640],
  [844, 390], // a phone on its side
  [1280, 800],
] as const;

export interface Screen {
  readonly height: number;
  readonly textSize: '100%' | '135%';
  readonly colorScheme: 'light' | 'dark';
}

/** Declares tests for each size, text size and theme. Their titles start with "390x844, text 135%, light". */
export function forEachScreen(declareTests: (screen: Screen) => void): void {
  for (const [width, height] of SIZES) {
    for (const textSize of ['100%', '135%'] as const) {
      for (const colorScheme of ['light', 'dark'] as const) {
        test.describe(`${width}x${height}, text ${textSize}, ${colorScheme}`, () => {
          test.use({ viewport: { width, height }, colorScheme });
          declareTests({ height, textSize, colorScheme });
        });
      }
    }
  }
}

export interface Area {
  readonly name: string;
  /** The address of its tab, if it isn't From Ratio. */
  readonly hash?: string;
  /** The button that opens it, if it is a sheet. */
  readonly opener?: string;
  /** The row to press then, if the sheet is opened from the menu. */
  readonly item?: string;
  /** Its boxes, which open the on-screen keyboard. Of several with the same name, the first one is used. */
  readonly boxes: readonly string[];
  /** The file in `docs/ux/sketches/`, for the overview. */
  readonly sketch: string;
}

/** What the app has to show. An issue that adds a tab or a sheet adds it here, and what fills it to `FULL_STATE`. */
export const AREAS: readonly Area[] = [
  { name: 'From Ratio', boxes: ['Numerator', 'Denominator'], sketch: 'from-ratio.html' },
  { name: 'ratio menu', opener: 'Ratio menu', boxes: [], sketch: 'ratio-menu.html' },
  { name: 'unit sheet', opener: 'Interval size unit: Cents', boxes: ['Another EDO'], sketch: 'unit-picker.html' },
  {
    name: 'search',
    opener: 'Find by name, ratio, number or prime factor',
    boxes: ['Name, ratio, number or prime factor'],
    sketch: 'name-search.html',
  },
  { name: 'menu', opener: 'Menu', boxes: [], sketch: 'menu.html' },
  { name: 'settings', opener: 'Menu', item: 'Settings', boxes: ['A4 in Hz'], sketch: 'settings.html' },
  { name: 'help', opener: 'Menu', item: 'Help', boxes: [], sketch: 'help.html' },
  { name: 'about', opener: 'Menu', item: 'About', boxes: [], sketch: 'about.html' },
  { name: 'licenses', opener: 'Menu', item: 'Credits and licenses', boxes: [], sketch: 'licenses.html' },
  { name: 'To Ratio', hash: '#/to', boxes: ['Cents'], sketch: 'to-ratio.html' },
  { name: 'Operations', hash: '#/operations', boxes: ['Numerator', 'Denominator'], sketch: 'operations.html' },
  { name: 'Chord', hash: '#/chord', boxes: [], sketch: 'chord.html' },
];

/**
 * For `storeState`. It fills the areas: a ratio with factors and names, ten recent EDOs, more search results than fit, more
 * candidates than are shown at first, more ratios in the chord than fit.
 */
export const FULL_STATE = {
  settings: { unit: { kind: 'cents' }, recentEdos: [5, 7, 12, 19, 22, 24, 31, 41, 53, 72] },
  from: { ratio: { numerator: '81', denominator: '80' }, nameSearch: 'comma' },
  to: {
    kind: 'cents',
    cents: '400',
    search: { tolerance: 16, primes: [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37], maximum: 1000, sort: 'simplest' },
  },
  operations: {
    operation: 'multiply',
    first: { numerator: '81', denominator: '80' },
    second: { numerator: '3', denominator: '2' },
    exponent: '12',
  },
  chord: { ratios: Array.from({ length: 16 }, (_, i) => ({ numerator: `${i + 17}`, denominator: '16' })) },
};

export const boxIn = (page: Page, name: string): Locator => page.getByRole('textbox', { name }).first();

async function load(page: Page, { hash }: Area, url: string): Promise<void> {
  if (hash !== undefined) {
    await page.goto('about:blank'); // an address that differs only in its hash, or not at all, isn't loaded again
  }
  await page.goto(url + (hash ?? ''));
}

const buttonIn = (page: Page, name: string): Locator => page.getByRole('button', { name, exact: true }).first();

/**
 * Opens the app at `url` and shows the area, also in a page that was used before. Returns where the button is that was
 * pressed last.
 */
export async function openArea(
  page: Page,
  area: Area,
  { textSize }: Pick<Screen, 'textSize'>,
  press: (locator: Locator) => Promise<void>,
  url = './',
) {
  await load(page, area, url);
  await page.addStyleTag({ content: `html { font-size: ${textSize} }` });
  let box: Awaited<ReturnType<Locator['boundingBox']>> = null;
  for (const name of [area.opener, area.item].filter((name) => name !== undefined)) {
    const button = buttonIn(page, name);
    box = await button.boundingBox();
    await press(button);
    await expect(page.getByRole('dialog')).toBeVisible();
    await settled(page);
  }
  await settled(page);
  return box;
}

/** Whether the app at `url` has the area. A tab that is still empty has none of its boxes. */
export async function hasArea(page: Page, area: Area, url: string): Promise<boolean> {
  const [box] = area.boxes;
  if (area.opener === undefined && box === undefined) {
    return true;
  }
  await load(page, area, url);
  await page.locator('xc-app').waitFor({ state: 'attached' });
  await settled(page);
  const control = area.opener === undefined ? boxIn(page, box!) : buttonIn(page, area.opener);
  return (await control.count()) > 0;
}

/** Waits until nothing has moved, scrolled, appeared or disappeared for some frames. Use it instead of a fixed time. */
export async function settled(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const layoutOf = (root: ParentNode): string =>
      Array.from(root.querySelectorAll('*'), (element) => {
        const { x, y, width, height } = element.getBoundingClientRect();
        const inside = element.shadowRoot === null ? '' : layoutOf(element.shadowRoot);
        return `${x} ${y} ${width} ${height} ${element.scrollTop} ${element.scrollLeft} ${inside}`;
      }).join();
    await document.fonts.ready;
    let last = '';
    for (let unchanged = 0; unchanged < 6; unchanged++) {
      await new Promise(requestAnimationFrame);
      const layout = layoutOf(document);
      if (layout !== last) {
        unchanged = 0;
        last = layout;
      }
    }
  });
}

/**
 * The names of the controls in the sheet, or in the app if none is open, of which a part is cut off where nothing
 * scrolls, so that nobody can get there. At the left and the right, also where something scrolls: an area that scrolls
 * up and down also scrolls sideways once its content is too wide, but nobody expects that.
 */
export function unreachableControls(page: Page): Promise<string[]> {
  return page.locator('input, select, button, a[href]').evaluateAll((controls) => {
    const parentOf = (node: Element): Element | null =>
      node.assignedSlot ?? node.parentElement ?? (node.getRootNode() as ShadowRoot).host ?? null;
    const isInSheet = (node: Element | null): boolean =>
      node !== null && (node.matches('dialog[open]') || isInSheet(parentOf(node)));
    const isReachable = (control: Element): boolean => {
      let { top, bottom } = control.getBoundingClientRect();
      const { left, right } = control.getBoundingClientRect();
      for (let area = parentOf(control); area !== null; area = parentOf(area)) {
        const { overflowX, overflowY } = getComputedStyle(area);
        const outer = area.getBoundingClientRect();
        if (overflowX !== 'visible' && (left < outer.left - 1 || right > outer.right + 1)) {
          return false;
        }
        if (['auto', 'scroll'].includes(overflowY)) {
          ({ top, bottom } = outer); // whatever is in it can be scrolled to
        } else if (overflowY !== 'visible' && (top < outer.top - 1 || bottom > outer.bottom + 1)) {
          return false;
        }
        if (area.matches('dialog')) {
          break; // the top layer: nothing further up cuts it off
        }
      }
      return top >= -1 && bottom <= innerHeight + 1 && left >= -1 && right <= innerWidth + 1;
    };
    const nameOf = (control: Element): string => {
      const label = (control as HTMLInputElement).labels?.[0]?.textContent;
      return (control.getAttribute('aria-label') ?? label ?? control.textContent).trim();
    };
    const shown = controls.filter((control) => control.getClientRects().length > 0);
    const inSheet = shown.filter(isInSheet);
    const candidates = inSheet.length > 0 ? inSheet : shown;
    const names = candidates.map(nameOf);
    return candidates.flatMap((control, index) => {
      const count = names.slice(0, index + 1).filter((name) => name === names[index]).length;
      return isReachable(control) ? [] : [count === 1 ? names[index]! : `${names[index]!} (${count})`];
    });
  });
}

/**
 * Compares two screenshots of the same size. If pixels differ by more than 2 of 255 in a colour, it says how many, by how
 * much and where, and writes a PNG file with the first image, the second one, and where they differ, in red. Any page can
 * do the work.
 */
export async function compareImages(
  page: Page,
  first: Buffer,
  second: Buffer,
  path: string,
): Promise<string | undefined> {
  const { difference, png } = await page.evaluate(
    async (files) => {
      const [one, two] = await Promise.all(
        files.map(async (file) => {
          const image = new Image();
          image.src = `data:image/png;base64,${file}`;
          await image.decode();
          return image;
        }),
      );
      const { width, height } = one!;
      const gap = 16;
      const canvas = document.createElement('canvas');
      canvas.width = 3 * width + 2 * gap;
      canvas.height = height;
      const context = canvas.getContext('2d', { willReadFrequently: true })!;
      context.drawImage(one!, 0, 0);
      context.drawImage(two!, width + gap, 0);
      const { data } = context.getImageData(0, 0, width, height);
      const { data: other } = context.getImageData(width + gap, 0, width, height);
      const marks = context.createImageData(width, height);
      let [pixels, most, left, right, top, bottom] = [0, 0, width, 0, height, 0];
      for (let i = 0; i < data.length; i += 4) {
        const by = Math.max(...[i, i + 1, i + 2].map((channel) => Math.abs(data[channel]! - other[channel]!)));
        marks.data.set(by > 2 ? [255, 0, 0, 255] : [255, 255, 255, 255], i);
        if (by > 2) {
          const [x, y] = [(i / 4) % width, Math.floor(i / 4 / width)];
          pixels++;
          most = Math.max(most, by);
          [left, right] = [Math.min(left, x), Math.max(right, x)];
          [top, bottom] = [Math.min(top, y), Math.max(bottom, y)];
        }
      }
      context.putImageData(marks, 2 * (width + gap), 0);
      const place = [left, top, right, bottom].map((value) => Math.floor(value / devicePixelRatio));
      const difference =
        pixels === 0
          ? undefined
          : `${pixels} pixels differ by up to ${most} of 255, from (${place[0]}, ${place[1]}) to (${place[2]}, ${place[3]})`;
      return { difference, png: canvas.toDataURL('image/png').split(',')[1]! };
    },
    [first, second].map((file) => file.toString('base64')),
  );
  if (difference !== undefined) {
    await writeFile(path, Buffer.from(png, 'base64'));
  }
  return difference;
}
