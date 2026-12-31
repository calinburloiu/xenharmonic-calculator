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

import { formatRelation, formatShortInteger, formatShortRatio, quote, speakInteger, speakRatio } from './format.ts';
import type { SearchResult } from './interval-names.ts';
import { MAX_INPUT_DIGITS } from './limits.ts';
import { hasSameNumbers, type Ratio } from './ratio.ts';

/** What the search says above its results, or instead of them. */
export function formatSearchStatus(result: SearchResult): string {
  return statusText(result, formatShortInteger, formatShortRatio);
}

/** The same for screen readers. */
export function speakSearchStatus(result: SearchResult): string {
  return statusText(result, speakInteger, speakRatio);
}

function statusText(result: SearchResult, format: (n: bigint) => string, formatRatio: (r: Ratio) => string): string {
  switch (result.kind) {
    case 'tooLong':
      return `This ${result.typed === 'integer' ? 'number' : 'ratio'} is too long: over ${MAX_INPUT_DIGITS} digits.`;
    case 'text':
      return result.intervals.length === 0 ? nothingFor(result.text) : countText(result.intervals.length);
    case 'integer': {
      const count = result.groups.reduce((sum, { intervals }) => sum + intervals.length, 0);
      return count === 0
        ? `No named interval has ${format(result.integer)} as a number, as a prime factor or in a name.`
        : countText(count);
    }
    case 'ratio': {
      const { ratio, match } = result;
      if (match === undefined) {
        return `${formatRatio(ratio)} has no name in the Xenharmonic Wiki’s gallery.`;
      }
      if (hasSameNumbers(ratio, match.interval.ratio)) {
        return countText(1);
      }
      const relation = formatRelation(match, formatRatio) ?? `the same as ${formatRatio(match.interval.ratio)}`;
      return `${formatRatio(ratio)} is ${relation}.`;
    }
  }
}

function nothingFor(text: string): string {
  const isMeantAsNumber = /\d/.test(text) && !/\p{L}/u.test(text);
  return isMeantAsNumber
    ? `${quote(text)} is not a ratio or a whole number. Type something like 3/2 or 7.`
    : `No interval is named ${quote(text)}. Try a shorter word.`;
}

function countText(count: number): string {
  return count === 1 ? '1 interval' : `${count} intervals`;
}
