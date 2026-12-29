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

import { defineConfig } from '@playwright/test';

// Neither the ports of the end-to-end tests nor those of a server that a QA agent has started
const PORT = 4176;
const MAIN_PORT = 4177;
const urlAt = (port: number) => `http://localhost:${port}/xenharmonic-calculator/`;

export const MAIN_URL = urlAt(MAIN_PORT);

/** The tools of the `qa` skill, which describes them. Not a part of `npm run check`. */
export default defineConfig({
  testDir: '.',
  outputDir: '../../test-results/qa',
  fullyParallel: true, // in half as many workers as the computer has cores
  retries: 1, // for a browser that crashes: findings don't make a test fail, only the run
  reporter: './reporter.ts',
  use: {
    baseURL: urlAt(PORT),
    actionTimeout: 5000,
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
  ],
  webServer: [
    { command: `tests/qa/serve.sh current ${PORT}`, cwd: '../..', url: urlAt(PORT), stdout: 'pipe' },
    { command: `tests/qa/serve.sh main ${MAIN_PORT}`, cwd: '../..', url: MAIN_URL, stdout: 'pipe' },
  ],
});
