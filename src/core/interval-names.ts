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

import { factorize } from './factorization.ts';
import { parsePastedRatio } from './input.ts';
import { canBeInput, MAX_INPUT_DIGITS } from './limits.ts';
import { bitLength, divide, formatRatio, invert, normalize, ratio, reduce, twosIn, type Ratio } from './ratio.ts';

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

/** Intervals that an integer finds, and why: it is one of the two numbers, a prime factor of one, or in a name. */
export interface SearchGroup {
  readonly reason: 'number' | 'prime' | 'name';
  /** By ascending size. Never empty. */
  readonly intervals: readonly NamedInterval[];
}

/** What is typed decides what is searched. See docs/ux/from-ratio.md */
export type SearchResult =
  /** Any text, in the names. A blank one finds all intervals that have a name. By ascending size. */
  | { readonly kind: 'text'; readonly text: string; readonly intervals: readonly NamedInterval[] }
  /** An interval is only in the first group that fits. */
  | { readonly kind: 'integer'; readonly integer: bigint; readonly groups: readonly SearchGroup[] }
  /** The ratio as it was typed, and the interval whose names it has, if any. */
  | { readonly kind: 'ratio'; readonly ratio: Ratio; readonly match: NameMatch | undefined }
  | { readonly kind: 'tooLong'; readonly typed: 'integer' | 'ratio' };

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
    if (!canBeInput(withoutTwos(ratio))) {
      return undefined; // a long result, which is always reduced: no listed number is so long, and looking takes seconds
    }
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

  search(query: string): SearchResult {
    const integer = /^\s*(\d+)\s*[/:]?\s*$/.exec(query)?.[1]; // "3/" is on the way to "3/2"
    if (integer !== undefined) {
      return this.#searchInteger(integer);
    }
    const typed = parsePastedRatio(query);
    if (typed.ok) {
      const ratio = { numerator: BigInt(typed.value.numerator), denominator: BigInt(typed.value.denominator) };
      const match = this.lookUp(ratio);
      return { kind: 'ratio', ratio, match: match?.interval.names.length === 0 ? undefined : match };
    }
    if (typed.error === 'tooLong') {
      return { kind: 'tooLong', typed: 'ratio' };
    }
    const isBlank = query.trim() === '';
    const find = matchFinder(query);
    const intervals = this.#named().filter((interval) => isBlank || hasInName(interval, find));
    return { kind: 'text', text: query, intervals };
  }

  #searchInteger(digits: string): SearchResult {
    if (digits.length > MAX_INPUT_DIGITS) {
      return { kind: 'tooLong', typed: 'integer' };
    }
    const integer = BigInt(digits);
    const find = matchFinder(`${integer}`);
    const groups: Record<SearchGroup['reason'], NamedInterval[]> = { number: [], prime: [], name: [] };
    for (const interval of this.#named()) {
      const { numerator, denominator } = interval.ratio;
      if (numerator === integer || denominator === integer) {
        groups.number.push(interval);
      } else if (numberWithPrime(interval.ratio, integer) !== undefined) {
        groups.prime.push(interval);
      } else if (hasInName(interval, find)) {
        groups.name.push(interval);
      }
    }
    const reasons = ['number', 'prime', 'name'] as const;
    return {
      kind: 'integer',
      integer,
      groups: reasons
        .map((reason) => ({ reason, intervals: groups[reason] }))
        .filter(({ intervals }) => intervals.length > 0),
    };
  }

  #named(): readonly NamedInterval[] {
    return [...this.#intervals.values()].filter(({ names }) => names.length > 0);
  }
}

/** The numerator or the denominator, whichever has the integer as a prime factor. In a reduced ratio, only one can. */
export function numberWithPrime({ numerator, denominator }: Ratio, integer: bigint): bigint | undefined {
  if (integer < 2n) {
    return undefined;
  }
  const multiple = [numerator, denominator].find((n) => n % integer === 0n);
  // Only now, because it is slow for a large integer, and no listed number is large
  return multiple !== undefined && factorize(integer).factors[0]?.prime === integer ? multiple : undefined;
}

/** Octaves make no difference for whether an interval has a name. */
function withoutTwos({ numerator, denominator }: Ratio): Ratio {
  return {
    numerator: numerator >> BigInt(twosIn(numerator)),
    denominator: denominator >> BigInt(twosIn(denominator)),
  };
}

function hasInName({ names }: NamedInterval, find: MatchFinder): boolean {
  return names.some((name) => find(name) !== undefined);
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

/** Gives the first part of a name that matches, for `name.slice(start, end)`. */
export type MatchFinder = (name: string) => { readonly start: number; readonly end: number } | undefined;

/**
 * Case, diacritics, the form of quotes and apostrophes, and the number of spaces make no difference. Make one finder
 * for all names: it prepares the query only once, which is slow for a long one.
 */
export function matchFinder(query: string): MatchFinder {
  const searched = fold(query).text.trim();
  return (name) => {
    const { text, positions } = fold(name);
    const index = text.indexOf(searched);
    if (searched === '' || index < 0) {
      return undefined;
    }
    return { start: positions[index]!, end: positions[index + searched.length] ?? name.length };
  };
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
