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

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { convert } from './build-interval-names.ts';

// The names in these tests are invented: the real ones have another license than the code

const HEADER = 'ratio\thas_page\tnames\n';

function intervalsOf(rows: string): unknown {
  return (JSON.parse(convert(HEADER + rows)) as { intervals: unknown }).intervals;
}

function namesOf(cell: string): unknown {
  return (intervalsOf(`3/2\tyes\t${cell}\n`) as [string, boolean, string[]][])[0]?.[2];
}

function read(file: string): string {
  return readFileSync(new URL(`../data/xen-wiki/${file}`, import.meta.url), 'utf8');
}

describe('interval-names.json', () => {
  it('is up to date: run "npm run names" if this fails (NAME-1)', () => {
    // Not `toBe`, which would print the names
    expect(convert(read('gallery-of-just-intervals.tsv')) === read('interval-names.json')).toBe(true);
  });

  it('has the same revision as the README', () => {
    const { revision } = JSON.parse(read('interval-names.json')) as { revision: number };

    expect(read('README.md')).toContain(`revision ${revision}`);
  });

  it('says where the names come from, their license, and what was changed (NAME-5)', () => {
    expect(JSON.parse(convert(HEADER))).toMatchObject({
      source: 'https://en.xen.wiki/w/Gallery_of_just_intervals',
      attribution: 'Contributors of the Xenharmonic Wiki',
      license: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
      changes: expect.stringMatching(/\w/) as unknown,
    });
  });
});

describe('the conversion of the table', () => {
  it('keeps the ratio, whether there is a page, and all names in their order (NAME-2)', () => {
    expect(intervalsOf('1/1\tyes\tzeta, Alpha\n3/2\tno\tbeta\n')).toEqual([
      ['1/1', true, ['zeta', 'Alpha']],
      ['3/2', false, ['beta']],
    ]);
  });

  it('accepts an interval without names', () => {
    expect(namesOf('')).toEqual([]);
  });

  it.each(['alpha, beta ([-15, 8, 1⟩)', 'alpha, beta ([-5 2 1⟩)', 'alpha, beta [2, 3⟩ '])(
    'removes the monzo at the end of "%s"',
    (cell) => {
      expect(namesOf(cell)).toEqual(['alpha', 'beta']);
    },
  );

  it('splits only at commas outside brackets', () => {
    expect(namesOf('alpha (one, (two, three)), beta')).toEqual(['alpha (one, (two, three))', 'beta']);
  });

  it('keeps other brackets and quotes', () => {
    expect(namesOf('(alpha 3rd), "beta"-esque (GAMMA)')).toEqual(['(alpha 3rd)', '"beta"-esque (GAMMA)']);
  });

  it.each([
    ['a ratio that is not reduced', '6/4\tyes\talpha\n'],
    ['a ratio that is listed twice', '3/2\tyes\talpha\n3/2\tyes\tbeta\n'],
    ['a ratio out of order', '3/2\tyes\talpha\n5/4\tyes\tbeta\n'],
    ['what is not a ratio', '3:2\tyes\talpha\n'],
    ['an unknown value of has_page', '3/2\tmaybe\talpha\n'],
    ['a missing column', '3/2\tyes\n'],
    ['the rest of a monzo', '3/2\tyes\talpha [1, 2⟩ beta\n'],
    ['an empty name', '3/2\tyes\talpha, , beta\n'],
  ])('fails for %s', (_, rows) => {
    expect(() => convert(HEADER + rows)).toThrow();
  });

  it('fails if the columns are others', () => {
    expect(() => convert('ratio\tcents\tnames\n3/2\tyes\talpha\n')).toThrow();
  });
});
