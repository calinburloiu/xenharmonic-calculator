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

// `npm run names`: generates data/xen-wiki/interval-names.json. See docs/architecture/interval-names.md

import { readFileSync, writeFileSync } from 'node:fs';
import { compareRatios, formatRatio, ratio, reduce, type Ratio } from '../src/core/ratio.ts';

/** Update the revision together with the table. The names keep the license of the wiki. */
const CREDITS = {
  source: 'https://en.xen.wiki/w/Gallery_of_just_intervals',
  revision: 237678,
  attribution: 'Contributors of the Xenharmonic Wiki',
  license: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
  changes:
    'Only ratios and names were kept. Monzos and footnote marks were removed. ' +
    'Whether the wiki has a page for the interval was added.',
};

const COLUMNS = 'ratio\thas_page\tnames';
const MONZO_AT_END = /\s*\(?\[[-\d,\s]+⟩\)?\s*$/;

/** Turns the table of the Xenharmonic Wiki into the text of `interval-names.json`, with one interval on each line. */
export function convert(tsv: string): string {
  const [header, ...rows] = tsv.replace(/\n$/, '').split('\n');
  if (header !== COLUMNS) {
    throw new Error(`Unexpected columns: ${header}`);
  }
  let previous: Ratio | undefined;
  const intervals = rows.map((row) => {
    const [ratioText = '', hasPage, names, ...others] = row.split('\t');
    if ((hasPage !== 'yes' && hasPage !== 'no') || names === undefined || others.length > 0) {
      throw new Error(`Unexpected cells: ${row}`);
    }
    const current = parseRatio(ratioText);
    if (previous !== undefined && compareRatios(previous, current) >= 0) {
      throw new Error(`Listed twice or out of order: ${ratioText}`);
    }
    previous = current;
    return JSON.stringify([ratioText, hasPage === 'yes', parseNames(names)]);
  });
  const credits = JSON.stringify(CREDITS, null, 2).replace(/\n\}$/, '');
  return `${credits},\n  "intervals": [\n    ${intervals.join(',\n    ')}\n  ]\n}\n`;
}

function parseRatio(text: string): Ratio {
  const [numerator = '', denominator = ''] = text.split('/');
  const parsed = ratio(BigInt(numerator), BigInt(denominator));
  if (formatRatio(reduce(parsed)) !== text) {
    throw new Error(`Not a reduced ratio: ${text}`);
  }
  return parsed;
}

function parseNames(cell: string): readonly string[] {
  const text = cell.replace(MONZO_AT_END, '').trim();
  if (text === '') {
    return [];
  }
  const names = splitOutsideBrackets(text).map((name) => name.trim());
  if (names.some((name) => name === '' || /[[⟩]/.test(name))) {
    throw new Error(`Unexpected names: ${cell}`);
  }
  return names;
}

function splitOutsideBrackets(text: string): readonly string[] {
  const parts = [''];
  let depth = 0;
  for (const char of text) {
    if (char === ',' && depth === 0) {
      parts.push('');
      continue;
    }
    if (char === '(') {
      depth++;
    } else if (char === ')') {
      depth--;
    }
    parts[parts.length - 1] += char;
  }
  return parts;
}

if (import.meta.main) {
  const folder = new URL('../data/xen-wiki/', import.meta.url);
  const tsv = readFileSync(new URL('gallery-of-just-intervals.tsv', folder), 'utf8');
  writeFileSync(new URL('interval-names.json', folder), convert(tsv));
}
