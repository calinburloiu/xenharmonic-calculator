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

import { readFileSync } from 'node:fs';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { matchFinder, NameIndex, type SearchResult } from './interval-names.ts';
import { formatRatio, invert, isSameInterval, multiply, power, ratio, type Ratio } from './ratio.ts';

// The names in these tests are invented: the real ones have another license than the code

const INDEX = NameIndex.parse({
  license: 'not read here',
  intervals: [
    ['1/1', true, ['zero']],
    ['5/4', true, ['Red step', 'narrow  green step']],
    ['51/41', true, []],
    ['3/2', false, ['wide green step']],
    ['27/16', true, ['Zoë’s leap']],
    ['2/1', true, ['circle']],
    ['5/1', true, ['long red step']],
  ],
});

function parse(text: string): Ratio {
  const [numerator = '', denominator = ''] = text.split('/');
  return ratio(BigInt(numerator), BigInt(denominator));
}

/** For example "27/16 +1 down". */
function lookUp(index: NameIndex, text: string): string | undefined {
  const match = index.lookUp(parse(text));
  return match && `${formatRatio(match.interval.ratio)} +${match.octaves}${match.descending ? ' down' : ''}`;
}

/** The ratios that were found, in their groups: "5/4", or "number: 5/4, 5/1". */
function found(index: NameIndex, query: string): readonly string[] {
  const result = index.search(query);
  if (result.kind === 'integer') {
    return result.groups.map(({ reason, intervals }) => `${reason}: ${intervals.map(textOf).join(', ')}`);
  }
  return result.kind === 'text' ? result.intervals.map(textOf) : [];
}

const textOf = ({ ratio }: { readonly ratio: Ratio }): string => formatRatio(ratio);

describe('parsing the names file', () => {
  it('gives an interval its names and its page (NAME-2)', () => {
    expect(INDEX.lookUp(ratio(5, 4))?.interval).toEqual({
      ratio: ratio(5, 4),
      names: ['Red step', 'narrow  green step'],
      pageUrl: 'https://en.xen.wiki/w/5/4',
    });
  });

  it('gives no page if the wiki has none', () => {
    expect(INDEX.lookUp(ratio(3, 2))?.interval).toEqual({ ratio: ratio(3, 2), names: ['wide green step'] });
  });

  it.each([
    undefined,
    null,
    'text',
    {},
    { intervals: {} },
    { intervals: ['3/2'] },
    { intervals: [['3/2', true]] },
    { intervals: [['3:2', true, []]] },
    { intervals: [['3/0', true, []]] },
    { intervals: [[1.5, true, []]] },
    { intervals: [['3/2', 'yes', []]] },
    { intervals: [['3/2', true, 'red']] },
    { intervals: [['3/2', true, [1]]] },
  ])('throws for %j', (json) => {
    expect(() => NameIndex.parse(json)).toThrow();
  });
});

describe('looking up the names of a ratio', () => {
  it.each([
    ['3/2', '3/2 +0'],
    ['6/4', '3/2 +0'], // reduced first
    ['1/1', '1/1 +0'],
    ['7/7', '1/1 +0'],
    ['10/2', '5/1 +0'], // and not 5/4, two octaves lower
  ])('finds %s (NAME-3)', (text, expected) => {
    expect(lookUp(INDEX, text)).toBe(expected);
  });

  it.each([
    ['5/1', '5/1 +0'], // is listed itself, and not only as 5/4
    ['5/2', '5/4 +1'],
    ['27/8', '27/16 +1'],
    ['27/4', '27/16 +2'],
    ['108/32', '27/16 +1'],
    ['4/5', '5/4 +0 down'],
    ['8/27', '27/16 +1 down'],
    ['4/27', '27/16 +2 down'],
    ['1/2', '2/1 +0 down'],
    ['8/1', '1/1 +3'],
  ])('finds %s in another octave or direction (NAME-6)', (text, expected) => {
    expect(lookUp(INDEX, text)).toBe(expected);
  });

  it('finds a listed interval without names, but not from another octave (NAME-6)', () => {
    expect(lookUp(INDEX, '51/41')).toBe('51/41 +0');
    expect(lookUp(INDEX, '41/51')).toBe('51/41 +0 down');
    expect(lookUp(INDEX, '102/41')).toBeUndefined();
  });

  it('finds nothing for an interval that is not listed', () => {
    expect(lookUp(INDEX, '7/4')).toBeUndefined();
    expect(lookUp(INDEX, `${10n ** 59n + 1n}/7`)).toBeUndefined();
  });

  it('finds a ratio of long numbers that are not reduced (NAME-3)', () => {
    const factor = 3n ** 100n; // the numbers of the first one are over every number in the list
    expect(lookUp(INDEX, '1594323/1062882')).toBe('3/2 +0');
    expect(lookUp(INDEX, `${3n * factor}/${2n * factor}`)).toBe('3/2 +0');
  });

  it('finds a power of 2 of any length (NAME-6)', () => {
    expect(INDEX.lookUp(power(ratio(2, 1), 999))).toMatchObject({ octaves: 999, descending: false });
    expect(INDEX.lookUp(power(ratio(2, 1), -999))).toMatchObject({ octaves: 999, descending: true });
  });

  it('needs no time to find nothing for the largest results (OPS-3)', () => {
    const result = power(ratio(10n ** 60n - 161n, 10n ** 60n - 3n), 999);
    const start = performance.now();

    expect(INDEX.lookUp(result)).toBeUndefined();
    expect(performance.now() - start).toBeLessThan(500);
  });

  it('gives a match that leads back to the ratio (NAME-6)', async () => {
    const listed = fc.constantFrom(ratio(1, 1), ratio(5, 4), ratio(3, 2), ratio(27, 16));
    await fc.assert(
      fc.property(listed, fc.integer({ min: 0, max: 190 }), fc.boolean(), (interval, octaves, isInverted) => {
        const moved = multiply(interval, power(ratio(2, 1), octaves));
        const query = isInverted ? invert(moved) : moved;

        const match = INDEX.lookUp(query)!;

        const found = multiply(match.interval.ratio, power(ratio(2, 1), match.octaves));
        expect(match.octaves).toBeGreaterThanOrEqual(0);
        expect(isSameInterval(match.descending ? invert(found) : found, query)).toBe(true);
      }),
    );
  });
});

describe('searching a text in the names (FROM-4)', () => {
  it('finds all intervals with a name that contains the text, by ascending size', () => {
    expect(found(INDEX, 'step')).toEqual(['5/4', '3/2', '5/1']);
    expect(found(INDEX, 'wide')).toEqual(['3/2']);
    expect(found(INDEX, 'blue')).toEqual([]);
  });

  it('looks in each name on its own', () => {
    expect(found(INDEX, 'step narrow')).toEqual([]);
  });

  it.each(['', '  '])('lists all intervals that have a name for "%s"', (query) => {
    expect(found(INDEX, query)).toEqual(['1/1', '5/4', '3/2', '27/16', '2/1', '5/1']);
  });

  it.each(['7t', '2/3-', '3/2/', '3//2', '4:5:6', '1.5', '3/0', '0/5', '-7', '/2', '7 5'])(
    'takes "%s" for a text',
    (query) => {
      expect(INDEX.search(query)).toEqual({ kind: 'text', text: query, intervals: [] });
    },
  );
});

describe('searching an integer (FROM-4)', () => {
  const NUMBERS = NameIndex.parse({
    intervals: [
      ['1/1', true, ['zero']],
      ['15/14', true, ['step 7']],
      ['7/6', true, ['green', 'the 7 cats']],
      ['49/41', true, []], // has no name, so it isn't found
      ['5/4', true, ['17 cats']],
      ['9/7', true, ['red']],
      ['3/2', true, ['blue']],
      ['49/32', true, ['wide']],
      ['12/7', true, ['long']],
      ['35/16', true, ['odd']],
      ['17/1', true, ['0 cats']],
    ],
  });

  it('finds it as a number, then as a prime factor, then in a name, each interval once', () => {
    expect(found(NUMBERS, '7')).toEqual(['number: 7/6, 9/7, 12/7', 'prime: 15/14, 49/32, 35/16', 'name: 5/4']);
  });

  it('has no group for the prime factor if it is not prime, and none that is empty', () => {
    expect(found(NUMBERS, '6')).toEqual(['number: 7/6']);
    expect(found(NUMBERS, '1')).toEqual(['number: 1/1, 17/1', 'name: 5/4']);
    expect(found(NUMBERS, '8')).toEqual([]);
    expect(found(NUMBERS, '11')).toEqual([]);
    expect(found(NUMBERS, `${10n ** 59n}`)).toEqual([]);
  });

  it('finds zero only in names', () => {
    expect(found(NUMBERS, '0')).toEqual(['name: 17/1']);
  });

  it.each(['7/', '7:', ' 7 ', '7 /', ' 7 : ', '007'])('takes "%s" for a 7', (query) => {
    expect(NUMBERS.search(query)).toEqual(NUMBERS.search('7'));
  });

  it('gives the integer', () => {
    expect(NUMBERS.search('8/')).toEqual({ kind: 'integer', integer: 8n, groups: [] });
  });
});

describe('searching a ratio (FROM-4)', () => {
  /** For example "27/8: 27/16 +1". */
  const describeRatio = (result: SearchResult): string | undefined =>
    result.kind === 'ratio'
      ? `${formatRatio(result.ratio)}: ${result.match && `${textOf(result.match.interval)} +${result.match.octaves}`}`
      : undefined;

  it.each([
    ['3/2', '3/2: 3/2 +0'],
    ['3:2', '3/2: 3/2 +0'],
    [' 3 / 2 ', '3/2: 3/2 +0'],
    ['03/2', '3/2: 3/2 +0'],
    ['6/4', '6/4: 3/2 +0'],
    ['2/3', '2/3: 3/2 +0'],
    ['27/8', '27/8: 27/16 +1'],
    ['41/35', '41/35: undefined'],
    ['51/41', '51/41: undefined'], // is listed, but has no name
  ])('finds for "%s" the interval whose names the tab shows (NAME-6)', (query, expected) => {
    expect(describeRatio(INDEX.search(query))).toBe(expected);
  });
});

describe('searching a number over 60 digits (FROM-4)', () => {
  const longest = '9'.repeat(60);

  it('says that it is too long', () => {
    expect(INDEX.search(`${longest}9`)).toEqual({ kind: 'tooLong', typed: 'integer' });
    expect(INDEX.search(`${longest}9/`)).toEqual({ kind: 'tooLong', typed: 'integer' });
    expect(INDEX.search(`3/${longest}9`)).toEqual({ kind: 'tooLong', typed: 'ratio' });
    expect(INDEX.search(longest).kind).toBe('integer');
    expect(INDEX.search(`${longest}/${longest}`).kind).toBe('ratio');
  });
});

describe('the part of a name that matches (FROM-4)', () => {
  it.each([
    ['wide green step', 'green', 'green'],
    ['wide green step', 'E', 'e'], // the first one
    ['Red step', 'rED', 'Red'],
    ['Zoë’s leap', "zoe's", 'Zoë’s'],
    ["Zoe's leap", 'Zoë’s', "Zoe's"],
    ['the "odd" leap', '“odd” l', '"odd" l'], // the keyboard of an iPhone types curly quotes
    ['the “odd” leap', '"odd" l', '“odd” l'],
    ['the „odd‟ leap', '“odd”', '„odd‟'],
    ["the 'odd' leap", '‘odd’ l', "'odd' l"],
    ['the ‘odd’ leap', "'odd' l", '‘odd’ l'],
    ['the ‚odd‛ leap', '‘odd’', '‚odd‛'],
    ['Zoe\u0308 leaps', 'zoe', 'Zoe\u0308'], // with a combining character
    ['Zoe\u0308 leaps', 'leaps', 'leaps'],
    ['narrow  green step', 'narrow green', 'narrow  green'],
    ['wide green step', 'wide   green', 'wide green'],
    ['wide green step', ' green ', 'green'], // the keyboard of a phone adds a space after a word
    ['𝄞 key', 'key', 'key'],
    ['a (b)*', '(B)*', '(b)*'],
  ])('in "%s", for "%s", is "%s"', (name, query, expected) => {
    const match = matchFinder(query)(name);

    expect(match && name.slice(match.start, match.end)).toBe(expected);
  });

  it.each(['blue', '', ' '])('is missing for "%s"', (query) => {
    expect(matchFinder(query)('wide green step')).toBeUndefined();
  });
});

describe('the names of the wiki (NAME-1)', () => {
  const index = NameIndex.parse(
    JSON.parse(readFileSync(new URL('../../data/xen-wiki/interval-names.json', import.meta.url), 'utf8')),
  );

  it.each([
    ['6/4', '3/2 +0'],
    ['5/1', '5/1 +0'],
    ['27/8', '27/16 +1'],
    ['4/5', '5/4 +0 down'],
    ['8/27', '27/16 +1 down'],
    ['49/1', '49/1 +0'],
    ['51/41', '51/41 +0'],
  ])('has %s as %s', (text, expected) => {
    expect(lookUp(index, text)).toBe(expected);
  });

  it('has a name for 426 of the 427 intervals', () => {
    expect(found(index, '')).toHaveLength(426);
  });

  it.each([
    ['7', [23, 113, 8]],
    ['6', [9, 7]],
    ['2', [9, 325, 5]],
  ])('has a number, a prime factor or a name with %s in %j intervals (FROM-4)', (query, counts) => {
    const result = index.search(query);
    expect(result.kind === 'integer' && result.groups.map(({ intervals }) => intervals.length)).toEqual(counts);
  });
});
