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

import { pathToFileURL } from 'node:url';
import { AREAS, FULL_STATE, openArea, SIZES, storeState, test } from './screens.ts';

// One image per area and size: the sketch, then the app in both text sizes and themes
for (const [width, height] of SIZES) {
  test.describe(`${width}x${height}`, () => {
    test.use({ viewport: { width, height } });

    for (const area of AREAS) {
      test(`${area.name}: overview`, async ({ page, press }, testInfo) => {
        await storeState(page, FULL_STATE);
        const images: [title: string, png: Buffer][] = [];
        const take = async (title: string) => images.push([title, await page.screenshot()]);
        await page.goto(pathToFileURL(`docs/ux/sketches/${area.sketch}`).href);
        await take('sketch');
        for (const colorScheme of ['light', 'dark'] as const) {
          await page.emulateMedia({ colorScheme });
          for (const textSize of ['100%', '135%'] as const) {
            await openArea(page, area, { textSize }, press);
            await take(`${colorScheme}, text ${textSize}`);
          }
        }

        // Up to five phones in a row, or two wide screens
        await page.setViewportSize({ width: width < 600 ? 5 * (width + 12) : 1720, height });
        const shownWidth = Math.min(width, 846);
        const figures = images.map(
          ([title, png]) =>
            `<figure>${title}<br><img decoding="sync" width="${shownWidth}" src="data:image/png;base64,${png.toString('base64')}"></figure>`,
        );
        await page.setContent(
          `<!doctype html><style>
            body { display: flex; flex-wrap: wrap; gap: 12px; margin: 0; background: #888; font: 16px sans-serif }
            figure { margin: 0 }
          </style>${figures.join('')}`,
        );
        await page
          .locator('img')
          .evaluateAll((images) => Promise.all(images.map((image) => (image as HTMLImageElement).decode())));
        await page.screenshot({ path: testInfo.outputPath('overview.png'), fullPage: true, scale: 'css' });
      });
    }
  });
}
