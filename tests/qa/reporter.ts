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

import { stripVTControlCharacters } from 'node:util';
import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase,
  TestError,
  TestResult,
} from '@playwright/test/reporter';

/** Without colours, empty lines and the line `expect(received).toBe(expected)`. */
function textOf({ message, value }: TestError): string {
  const lines = stripVTControlCharacters(message ?? value ?? '').split('\n');
  return lines.filter((line) => line.trim() !== '' && !line.startsWith('expect(')).join('\n');
}

/**
 * Says at once what a test has found, and how far the run is, in few lines: an agent reads them. A test that fails, for
 * example because the browser crashed, hasn't checked everything, so it is told apart from one with findings.
 */
export default class QaReporter implements Reporter {
  #total = 0;
  #done = 0;
  #withFindings = 0;
  #broken = 0;
  #repeated = 0;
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

  onTestEnd(test: TestCase, { status, errors, annotations, retry }: TestResult): void {
    const isBroken = status !== 'passed' && status !== 'skipped';
    const describe = (wanted: string) =>
      annotations.filter(({ type }) => type === wanted).map(({ description = '' }) => description);
    const findings = describe('finding');
    const [, browser, , ...titles] = test.titlePath();
    const print = (mark: string, failure: string) => {
      const lines = [...findings, ...(isBroken ? [failure, ...errors.map(textOf)] : [])];
      console.log(`${mark} [${browser}] ${titles.join(' ')}\n${lines.join('\n').replace(/^/gm, '    ')}`);
    };
    if (isBroken && retry < test.retries) {
      this.#repeated++;
      print('↻', 'FAILED, so it runs again:');
      return;
    }
    for (const note of describe('note').filter((note) => !this.#notes.has(note))) {
      this.#notes.add(note);
      console.log(note);
    }
    this.#done++;
    this.#withFindings += Number(findings.length > 0);
    this.#broken += Number(isBroken);
    if (isBroken || findings.length > 0) {
      print('✘', 'FAILED, so it has not checked everything:');
    }
    if (this.#done % Math.ceil(this.#total / 10) === 0 || this.#done === this.#total) {
      const seconds = Math.round((performance.now() - this.#startedAt) / 1000);
      const counts = `${this.#withFindings} with findings, ${this.#broken} failed, ${this.#repeated} run again`;
      console.log(`${this.#done} of ${this.#total} done after ${seconds} s, ${counts}`);
    }
  }

  onError(error: TestError): void {
    const text = textOf(error);
    console.log(
      text.includes('is already used') ? 'Another `npm run qa` is running on this computer: wait for its end.' : text,
    );
  }

  onEnd({ status }: FullResult) {
    return Promise.resolve({ status: status === 'passed' && this.#withFindings > 0 ? ('failed' as const) : status });
  }
}
