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

import { relative } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { isDeepStrictEqual } from 'node:util';
import type { Locator, Page, TestInfo } from '@playwright/test';
import { MAIN_URL } from './playwright.config.ts';
import {
  type Area,
  AREAS,
  boxIn,
  closeKeyboard,
  compareImages,
  forEachScreen,
  FULL_STATE,
  hasArea,
  openArea,
  openKeyboard,
  settled,
  storeState,
  test,
  unreachableControls,
} from './screens.ts';

/** By how many px each area is scrolled that has more content than fits. */
type Scrolled = Readonly<Record<string, number>>;
type Point = Readonly<Record<'x' | 'y', number>>;
type Box = NonNullable<Awaited<ReturnType<Locator['boundingBox']>>>;
type Report = (finding: string) => void;
type Pages = readonly [current: Page, main: Page];

/** The rows of a list are all of the same kind: so many of them are tapped at each edge. */
const MAX_ROWS = 4;
/** They use the clipboard, which some browsers ask about. */
const NOT_TAPPED = /^button (Copy|Paste)/;

/** In ms. For so long after a sheet opens, it ignores clicks where its opener is. */
const DOUBLE_CLICK = 500;

const both = <T>([current, main]: Pages, action: (page: Page) => Promise<T>): Promise<[T, T]> =>
  Promise.all([action(current), action(main)]);

function scrollPositions(page: Page): Promise<Scrolled> {
  return page.locator('*').evaluateAll((elements) => {
    const areas = elements.filter(
      (element) =>
        element.scrollTop !== 0 ||
        // The page scrolls although its overflow is visible
        ((element === document.scrollingElement || ['auto', 'scroll'].includes(getComputedStyle(element).overflowY)) &&
          element.scrollHeight > element.clientHeight + 1),
    );
    const names = areas.map((element) => {
      const host = (element.getRootNode() as ShadowRoot).host as Element | undefined;
      return `${host?.localName ?? 'page'} ${element.classList[0] ?? element.localName}`;
    });
    // Two ratios have areas with the same names
    const countOf = (index: number) => names.slice(0, index + 1).filter((name) => name === names[index]).length;
    return Object.fromEntries(
      areas.map(({ scrollTop }, index) => [
        countOf(index) === 1 ? names[index]! : `${names[index]!} (${countOf(index)})`,
        scrollTop,
      ]),
    );
  });
}

function isInside({ x, y }: Point, box: Box): boolean {
  return x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;
}

/** By how many px each area has moved, without those that haven't. */
function movesBetween(before: Scrolled, after: Scrolled): Scrolled {
  const moves = Object.keys({ ...before, ...after }).map((area) => [area, (after[area] ?? 0) - (before[area] ?? 0)]);
  return Object.fromEntries(moves.filter(([, by]) => by !== 0)) as Scrolled;
}

/** Opens a page in both apps. Without the one of `main` if the area is new: then there is nothing to compare. */
async function openPages(page: Page, area: Area, testInfo: TestInfo): Promise<Pages | [current: Page]> {
  const context = page.context();
  await storeState(context, FULL_STATE);
  const main = await context.newPage();
  if (await hasArea(main, area, MAIN_URL)) {
    return [page, main];
  }
  testInfo.annotations.push({ type: 'note', description: `${area.name}: new, not compared` });
  return [page];
}

async function compare(pages: Pages, state: string, testInfo: TestInfo, report: Report): Promise<void> {
  const file = testInfo.outputPath(`${state.replaceAll(' ', '-')}.png`);
  const look = async () => {
    const [current, main] = await both(pages, (page) => page.screenshot());
    return current.equals(main) ? undefined : compareImages(pages[0], main, current, file);
  };
  let difference = await look();
  if (difference !== undefined) {
    await both(pages, settled); // one of them may have been late
    difference = await look();
  }
  const [current, main] = await both(pages, scrollPositions);

  const [areas, areasInMain] = [Object.keys(current), Object.keys(main)];
  for (const area of areas.filter((area) => !areasInMain.includes(area))) {
    report(`${state}: "${area}" scrolls, but doesn't in main`);
  }
  for (const area of areasInMain.filter((area) => !areas.includes(area))) {
    report(`${state}: "${area}" doesn't scroll, but does in main`);
  }
  if (Object.keys(movesBetween(main, current)).length > 0) {
    report(`${state}: scrolled to ${JSON.stringify(current)}, in main to ${JSON.stringify(main)}`);
  }
  if (difference !== undefined) {
    report(`${state}: ${difference}, see ${relative('.', file)}`);
  }
}

/**
 * The controls that a scrolling area can cut off: in the sheet, or in the tab if none is open. With a target, it scrolls
 * until the edge of the area goes through the middle of this control, and also returns the point to tap, in the half that
 * is visible. There is no point if the area doesn't scroll that far.
 */
function controlsAtEdge(page: Page, target?: { name: string; edge: 'top' | 'bottom' }) {
  return page.locator('input, button').evaluateAll((controls, target) => {
    const parentOf = (node: Element): Element | null =>
      node.assignedSlot ?? node.parentElement ?? (node.getRootNode() as ShadowRoot).host ?? null;
    const parentsOf = (node: Element): Element[] => {
      const parent = parentOf(node);
      return parent === null ? [] : [parent, ...parentsOf(parent)];
    };
    const nameOf = (control: Element) => {
      const label = (control as HTMLInputElement).labels?.[0]?.textContent;
      return `${control.localName} ${(control.getAttribute('aria-label') ?? label ?? control.textContent).trim()}`;
    };
    const shown = controls.filter((control) => control.getClientRects().length > 0);
    const inSheet = shown.filter((control) => parentsOf(control).some((parent) => parent.matches('dialog[open]')));
    const inScrollers = (inSheet.length > 0 ? inSheet : shown).flatMap((control) => {
      const scroller = parentsOf(control).find(
        (parent) => getComputedStyle(parent).overflowY === 'auto' && parent.scrollHeight > parent.clientHeight + 1,
      );
      return scroller === undefined ? [] : [{ name: nameOf(control), control, scroller }];
    });

    // Two ratios have controls with the same names: "Numerator", "Numerator (2)"
    const numbered = inScrollers.map((one, index) => {
      const count = inScrollers.slice(0, index + 1).filter(({ name }) => name === one.name).length;
      return { ...one, name: count === 1 ? one.name : `${one.name} (${count})` };
    });
    const found = numbered.map(({ name, control }) => ({
      name,
      isRow: parentsOf(control).some((parent) => parent.localName === 'li'), // also around a component
    }));
    const targeted = numbered.find(({ name }) => name === target?.name);
    if (target === undefined || targeted === undefined) {
      return { controls: found };
    }
    const { control, scroller } = targeted;
    const { top } = scroller.getBoundingClientRect();
    const edge = target.edge === 'top' ? top : top + scroller.clientHeight;
    const before = control.getBoundingClientRect();
    scroller.scrollTop += before.top + before.height / 2 - edge;
    const { left, top: y, bottom, width, height } = control.getBoundingClientRect();
    const isCutOff = y < edge - 2 && bottom > edge + 2;
    const point = { x: left + Math.min(width / 2, 20), y: y + height * (target.edge === 'top' ? 0.75 : 0.25) };
    return isCutOff ? { controls: found, point } : { controls: found };
  }, target);
}

forEachScreen(({ height, textSize, colorScheme }) => {
  for (const area of AREAS) {
    const open = (page: Page, press: Parameters<typeof openArea>[3], url?: string) =>
      openArea(page, area, { textSize }, press, url);

    test(`${area.name}: looks as in main`, async ({ page, press, report }, testInfo) => {
      const pages = await openPages(page, area, testInfo);
      const each = (action: (page: Page, index: number) => Promise<unknown>) => Promise.all(pages.map(action));
      const check = async (state: string) => {
        if (pages.length === 2) {
          await compare(pages, state, testInfo, report);
        } else {
          await page.screenshot({ path: testInfo.outputPath(`${state.replaceAll(' ', '-')}.png`) });
        }
      };
      await each((page, index) => open(page, press, index === 0 ? undefined : MAIN_URL));

      await check('at rest');
      const [unreachable = [], inMain = []] = await Promise.all(pages.map(unreachableControls));
      for (const name of unreachable.filter((name) => !inMain.includes(name))) {
        report(`"${name}" is cut off, and nothing scrolls to it`);
      }

      // The rest is about layout, which doesn't depend on the theme
      for (const name of colorScheme === 'light' ? area.boxes : []) {
        const counts = await Promise.all(pages.map((page) => boxIn(page, name).count()));
        if (counts.includes(0)) {
          report(`"${name}" isn't in both, so it is not compared with the keyboard open`);
          continue;
        }
        await each(async (page) => {
          await press(boxIn(page, name));
          await openKeyboard(page, Math.round(height * 0.55));
          await settled(page);
        });
        await check(`keyboard open for ${name}`);
        await each(async (page) => {
          await closeKeyboard(page);
          await settled(page);
        });
        await check(`keyboard closed after ${name}`);
      }
    });

    if (colorScheme === 'light') {
      test(`${area.name}: a tap on what is partly visible scrolls as in main`, async ({
        page,
        hasTouch,
        press,
        report,
      }, testInfo) => {
        const pages = await openPages(page, area, testInfo);
        if (pages.length === 1) {
          return;
        }
        const openBoth = async () => {
          const [opener] = await Promise.all([open(pages[0], press), open(pages[1], press, MAIN_URL)]);
          return { opener, openedAt: performance.now() };
        };
        let { opener, openedAt } = await openBoth();
        const { controls } = await controlsAtEdge(pages[0]);

        for (const edge of ['top', 'bottom'] as const) {
          let rows = 0;
          for (const { name, isRow } of controls) {
            if (NOT_TAPPED.test(name) || (isRow && rows === MAX_ROWS)) {
              continue;
            }
            const [current, main] = await both(pages, (page) => controlsAtEdge(page, { name, edge }));
            if (current.point === undefined || main.point === undefined) {
              continue;
            }
            rows += Number(isRow);
            const points = new Map([
              [pages[0], current.point],
              [pages[1], main.point],
            ]);
            if (opener !== null && [...points.values()].some((point) => isInside(point, opener!))) {
              await setTimeout(openedAt + DOUBLE_CLICK - performance.now());
            }
            const before = await both(pages, scrollPositions);
            await both(pages, async (page) => {
              const { x, y } = points.get(page)!;
              await (hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
              await settled(page);
            });
            const after = await both(pages, scrollPositions);
            // In a layout that has changed, the same tap leads to the same place, or as far from another place
            const [moved, movedInMain] = [movesBetween(before[0], after[0]), movesBetween(before[1], after[1])];
            if (!isDeepStrictEqual(after[0], after[1]) && !isDeepStrictEqual(moved, movedInMain)) {
              const [by, byInMain] = [JSON.stringify(moved), JSON.stringify(movedInMain)];
              report(`${name}, tapped at the ${edge} edge: scrolls by ${by}, in main by ${byInMain}`);
            }
            ({ opener, openedAt } = await openBoth()); // the tap may have changed something
          }
        }
      });
    }
  }
});
