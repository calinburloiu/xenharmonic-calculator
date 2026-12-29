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

import { bitLength, divide, formatRatio, invert, normalize, ratio, reduce, type Ratio } from './ratio.ts';

const WIKI_PAGES = 'https://en.xen.wiki/w/';

export interface NamedInterval {
  /** Reduced, from 1/1 up. */
  readonly ratio: Ratio;
  /** In the order of the wiki. May be empty. */
  readonly names: readonly string[];
  /** The page of the interval, if the wiki has one. */
  readonly pageUrl?: string;
}

/** The ratio that was looked up is `interval` plus `octaves` octaves, then turned downward if `descending`. */
export interface NameMatch {
  readonly interval: NamedInterval;
  /** 0 if the interval itself is listed. */
  readonly octaves: number;
  readonly descending: boolean;
}

/** The interval names of the Xenharmonic Wiki. See docs/architecture/interval-names.md */
export class NameIndex {
  /** By their ratios, such as "5/4", ascending. */
  readonly #intervals: ReadonlyMap<string, NamedInterval>;

  private constructor(intervals: readonly NamedInterval[]) {
    this.#intervals = new Map(intervals.map((interval) => [formatRatio(interval.ratio), interval]));
  }

  /** `json` is the parsed content of `interval-names.json`. Throws if its shape is wrong. */
  static parse(json: unknown): NameIndex {
    const intervals = (json as { intervals?: unknown } | null | undefined)?.intervals;
    if (!Array.isArray(intervals)) {
      throw new TypeError('The file has no list of intervals');
    }
    return new NameIndex(intervals.map(parseInterval));
  }

  /** Also finds the interval in another octave or direction, but then only if it has a name. */
  lookUp(ratio: Ratio): NameMatch | undefined {
    const descending = ratio.numerator < ratio.denominator;
    const upward = reduce(descending ? invert(ratio) : ratio);
    const listed = this.#intervals.get(formatRatio(upward));
    if (listed !== undefined) {
      return { interval: listed, octaves: 0, descending };
    }
    const normalized = normalize(upward);
    const interval = this.#intervals.get(formatRatio(normalized));
    if (interval === undefined || interval.names.length === 0) {
      return undefined;
    }
    const octaves = bitLength(divide(upward, normalized).numerator) - 1; // the quotient is a power of 2
    return { interval, octaves, descending };
  }

  /** The intervals with a name that contains the query, by ascending size. For a blank query, all that have a name. */
  search(query: string): readonly NamedInterval[] {
    const isBlank = query.trim() === '';
    return [...this.#intervals.values()].filter(({ names }) =>
      names.some((name) => isBlank || findMatch(name, query) !== undefined),
    );
  }
}

function parseInterval(json: unknown): NamedInterval {
  const [text, hasPage, names] = Array.isArray(json) ? (json as unknown[]) : [];
  const numbers = typeof text === 'string' ? /^(\d+)\/(\d+)$/.exec(text) : null;
  if (numbers === null || typeof hasPage !== 'boolean' || !isTextList(names)) {
    throw new TypeError(`Not a named interval: ${JSON.stringify(json)}`);
  }
  const interval = { ratio: ratio(BigInt(numbers[1]!), BigInt(numbers[2]!)), names };
  return hasPage ? { ...interval, pageUrl: `${WIKI_PAGES}${text as string}` } : interval;
}

function isTextList(json: unknown): json is readonly string[] {
  return Array.isArray(json) && json.every((item) => typeof item === 'string');
}

/**
 * The first part of the name that matches the query, for `name.slice(start, end)`. Case, diacritics, the form of
 * quotes and apostrophes, and the number of spaces make no difference.
 */
export function findMatch(name: string, query: string): { readonly start: number; readonly end: number } | undefined {
  const searched = fold(query).text.trim();
  const { text, positions } = fold(name);
  const index = text.indexOf(searched);
  if (searched === '' || index < 0) {
    return undefined;
  }
  return { start: positions[index]!, end: positions[index + searched.length] ?? name.length };
}

/** The text in the form that is compared, and for each of its characters the position in the original. */
function fold(original: string): { readonly text: string; readonly positions: readonly number[] } {
  let text = '';
  const positions: number[] = [];
  let position = 0;
  for (const character of original) {
    const folded = character
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[‘’‚‛]/, "'")
      .replace(/[“”„‟]/, '"')
      .replace(/\s/, ' ');
    if (folded !== ' ' || !text.endsWith(' ')) {
      text += folded;
      positions.push(...Array.from({ length: folded.length }, () => position));
    }
    position += character.length;
  }
  return { text, positions };
}
