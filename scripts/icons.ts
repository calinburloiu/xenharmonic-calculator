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

// Draws the icons from the drawings in docs/ux/: `npm run icons`. See docs/ux/app-icon.md.

import { copyFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const ROOT = join(import.meta.dirname, '..');
const DRAWINGS = join(ROOT, 'docs/ux');
const PUBLIC = join(ROOT, 'public');
const IOS = join(ROOT, 'ios/App/App/Assets.xcassets/AppIcon.appiconset');

const ICONS = [
  [180, join(PUBLIC, 'apple-touch-icon.png')],
  [192, join(PUBLIC, 'icon-192.png')],
  [512, join(PUBLIC, 'icon-512.png')],
  [1024, join(IOS, 'AppIcon.png')],
] as const;

const drawing = await readFile(join(DRAWINGS, 'app-icon.svg'), 'utf8');
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(`<style>body { margin: 0 } svg { display: block; width: 100vw }</style>${drawing}`);
for (const [size, path] of ICONS) {
  await page.setViewportSize({ width: size, height: size });
  await page.screenshot({ path }); // without an alpha channel, as Apple asks
}
await browser.close();
await copyFile(join(DRAWINGS, 'favicon.svg'), join(PUBLIC, 'favicon.svg'));
