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
import { findMatch, NameIndex, type NamedInterval } from './interval-names.ts';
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

const textOf = (intervals: readonly NamedInterval[]): readonly string[] =>
  intervals.map((interval) => formatRatio(interval.ratio));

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

describe('searching by name (FROM-4)', () => {
  it('finds all intervals with a name that contains the text, by ascending size', () => {
    expect(textOf(INDEX.search('step'))).toEqual(['5/4', '3/2', '5/1']);
    expect(textOf(INDEX.search('wide'))).toEqual(['3/2']);
    expect(textOf(INDEX.search('blue'))).toEqual([]);
  });

  it('looks in each name on its own', () => {
    expect(textOf(INDEX.search('step narrow'))).toEqual([]);
  });

  it.each(['', '  '])('lists all intervals that have a name for "%s"', (query) => {
    expect(textOf(INDEX.search(query))).toEqual(['1/1', '5/4', '3/2', '27/16', '2/1', '5/1']);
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
    const match = findMatch(name, query);

    expect(match && name.slice(match.start, match.end)).toBe(expected);
  });

  it.each(['blue', '', ' '])('is missing for "%s"', (query) => {
    expect(findMatch('wide green step', query)).toBeUndefined();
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
    expect(index.search('')).toHaveLength(426);
  });
});
