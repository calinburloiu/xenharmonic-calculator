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

// Takes the screenshots for the App Store, in simulators of its own: `npm run ios:screenshots`, which builds the app
// first. See docs/publishing/ios.md.

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium, type Page } from '@playwright/test';
import config from '../capacitor.config.ts';
import { INITIAL_STATE, type AppState } from '../src/core/state/app-state.ts';

const OUTPUT = join(import.meta.dirname, '../docs/publishing/screenshots');
const DEVICES = [
  { name: 'iphone', type: 'iPhone 17', width: 1206, height: 2622 },
  { name: 'ipad', type: 'iPad Pro 13-inch (M5)', width: 2064, height: 2752 },
] as const;

const chord: AppState = {
  ...INITIAL_STATE,
  tab: 'chord',
  chord: { ratios: ['5/4', '3/2', '7/4'].map(ratio) },
};
/** `open` is the label of the line to tap, so that the picture shows its details. The app doesn't save which is open. */
const SCREENS: readonly { name: string; theme: 'light' | 'dark'; state: AppState; open?: string }[] = [
  {
    name: '1-from-ratio',
    theme: 'light',
    state: { ...INITIAL_STATE, tab: 'from', from: { ratio: ratio('7/4'), nameSearch: '' } },
  },
  { name: '2-to-ratio', theme: 'light', state: { ...INITIAL_STATE, tab: 'to' }, open: '33/26, error .*' },
  { name: '3-operations', theme: 'light', state: { ...INITIAL_STATE, tab: 'operations' } },
  { name: '4-chord', theme: 'light', state: chord, open: '3/2' },
  { name: '5-chord-dark', theme: 'dark', state: chord, open: '3/2' },
];

function ratio(text: string) {
  const [numerator = '', denominator = ''] = text.split('/');
  return { numerator, denominator };
}

function simctl(...args: readonly string[]): string {
  return execFileSync('xcrun', ['simctl', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

/** Taps what has this label, a regular expression, with Maestro. */
function tap(device: string, label: string, folder: string): void {
  const flow = join(folder, 'tap.yaml');
  writeFileSync(flow, `appId: ${config.appId}\n---\n- tapOn: ${JSON.stringify(label)}\n`);
  const maestro = join(import.meta.dirname, 'maestro.sh');
  execFileSync(maestro, ['--device', device, 'test', '--test-output-dir', folder, flow], { stdio: 'inherit' });
}

/** The screen once it no longer changes: the app is launched and drawn. */
async function screenshot(device: string, file: string): Promise<Buffer> {
  await sleep(5000); // the launch screen doesn't change, either
  let last: Buffer | undefined;
  for (let i = 0; i < 20; i++) {
    simctl('io', device, 'screenshot', '--mask=ignored', file);
    const next = readFileSync(file);
    if (last?.equals(next)) {
      return next;
    }
    last = next;
    await sleep(1000);
  }
  throw new Error('The screen keeps changing');
}

/**
 * Draws the image again in a browser, because its screenshots have no alpha channel, which Apple refuses. The simulator
 * of the iPhone 17 shows a black square of 4 px, with its soft edge, in the top left corner, also in other apps. The
 * pixels to the right of it cover it: the masks of `simctl` would cut off all four corners instead.
 */
async function saveOpaque(page: Page, image: Buffer, width: number, height: number, path: string): Promise<void> {
  await page.setViewportSize({ width, height });
  const url = `data:image/png;base64,${image.toString('base64')}`;
  await page.setContent(
    `<style>
      body { margin: 0 }
      img { display: block }
      div { position: absolute; inset: 0 auto auto 0; width: 4px; height: 4px; background: url(${url}) -4px 0 }
    </style><img src="${url}"><div></div>`,
  );
  const size = await page
    .locator('img')
    .evaluate((img: HTMLImageElement) => img.decode().then(() => [img.naturalWidth, img.naturalHeight]));
  if (size[0] !== width || size[1] !== height) {
    throw new Error(`The screen has ${size.join(' × ')} px instead of ${width} × ${height}`);
  }
  await page.screenshot({ path });
}

const [app] = process.argv.slice(2);
if (app === undefined) {
  throw new Error('Usage: node scripts/store-screenshots.ts <App.app>');
}
mkdirSync(OUTPUT, { recursive: true });
const temporary = mkdtempSync(join(tmpdir(), 'xc-screenshots-'));
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const { name, type, width, height } of DEVICES) {
    const device = simctl('create', `xc-screenshots-${name}`, type);
    try {
      simctl('bootstatus', device, '-b');
      if (name === 'ipad') {
        // Full Screen Apps, in the settings of the iPad: otherwise, each app has a handle in a corner to resize its window
        simctl(
          'spawn',
          device,
          'defaults',
          'write',
          'com.apple.springboard',
          'SBMedusaMultitaskingEnabled',
          '-bool',
          'NO',
        );
        simctl('shutdown', device); // it is read at the start
        simctl('bootstatus', device, '-b');
      }
      simctl(
        'status_bar',
        device,
        'override',
        '--time',
        '9:41',
        '--batteryState',
        'discharging',
        '--batteryLevel',
        '100',
      );
      simctl('status_bar', device, 'override', '--wifiBars', '3', '--cellularMode', 'active', '--cellularBars', '4');
      simctl('install', device, app);
      for (const { name: screen, theme, state, open } of SCREENS) {
        simctl('ui', device, 'appearance', theme);
        // Where @capacitor/preferences keeps what `PreferencesState` saves
        const key = 'CapacitorStorage.xenharmonic-calculator/state';
        simctl('spawn', device, 'defaults', 'write', config.appId, key, '-string', JSON.stringify(state));
        simctl('launch', '--terminate-running-process', device, config.appId);
        if (open !== undefined) {
          tap(device, open, temporary);
        }
        const image = await screenshot(device, join(temporary, 'screen.png'));
        await saveOpaque(page, image, width, height, join(OUTPUT, `${name}-${screen}.png`));
        console.log(`${name}-${screen}.png`);
      }
    } finally {
      simctl('delete', device);
    }
  }
} finally {
  await browser.close();
  rmSync(temporary, { recursive: true });
}
