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

import { stripVTControlCharacters } from 'node:util';
import type { FullConfig, Reporter, Suite, TestCase, TestError, TestResult } from '@playwright/test/reporter';

/** Without colours, empty lines and the line `expect(received).toBe(expected)`. */
function textOf({ message, value }: TestError): string {
  const lines = stripVTControlCharacters(message ?? value ?? '').split('\n');
  return lines.filter((line) => line.trim() !== '' && !line.startsWith('expect(')).join('\n');
}

/** Says at once what a test has found, and how far the run is, in few lines: an agent reads them. */
export default class QaReporter implements Reporter {
  #total = 0;
  #done = 0;
  #failed = 0;
  #startedAt = 0;
  readonly #notes = new Set<string>();

  onBegin({ workers }: FullConfig, suite: Suite): void {
    this.#total = suite.allTests().length;
    this.#startedAt = performance.now();
    console.log(`${this.#total} tests in ${workers} workers`);
  }

  onStdOut(chunk: string | Buffer): void {
    process.stdout.write(chunk);
  }

  onStdErr(chunk: string | Buffer): void {
    process.stderr.write(chunk);
  }

  onTestEnd(test: TestCase, { errors, annotations }: TestResult): void {
    this.#done++;
    for (const { type, description = '' } of annotations) {
      if (type === 'note' && !this.#notes.has(description)) {
        this.#notes.add(description);
        console.log(description);
      }
    }
    if (errors.length > 0) {
      this.#failed++;
      const [, browser, , ...titles] = test.titlePath();
      console.log(`✘ [${browser}] ${titles.join(' ')}`);
      errors.forEach((error) => console.log(textOf(error).replace(/^/gm, '    ')));
    }
    if (this.#done % Math.ceil(this.#total / 10) === 0 || this.#done === this.#total) {
      const seconds = Math.round((performance.now() - this.#startedAt) / 1000);
      console.log(`${this.#done} of ${this.#total} done after ${seconds} s, ${this.#failed} with findings`);
    }
  }

  onError(error: TestError): void {
    console.log(textOf(error));
  }

  onEnd(): void {
    if (this.#failed > 0) {
      console.log('Images are in test-results/qa/, the whole report in playwright-report/qa/');
    }
  }
}
