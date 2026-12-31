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

import { describe, expect, it } from 'vitest';
import { NameIndex } from './interval-names.ts';
import { formatSearchStatus, speakSearchStatus } from './search-status.ts';

// The names in these tests are invented: the real ones have another license than the code

const INDEX = NameIndex.parse({
  intervals: [
    ['1/1', true, ['zero']],
    ['51/41', true, []],
    ['5/4', true, ['red step']],
    ['262144/177147', true, ['crooked leap']],
    ['3/2', true, ['green step']],
    ['27/16', true, ['leap 3']],
  ],
});

const LONGEST = '9'.repeat(60);

describe('what the search says (FROM-4)', () => {
  it.each([
    ['', '5 intervals'],
    ['step', '2 intervals'],
    ['zero', '1 interval'],
    ['3', '3 intervals'], // in two groups
    ['5', '1 interval'],
    ['3/2', '1 interval'],
    ['3:2', '1 interval'],
    ['03/2', '1 interval'],
    ['6/4', '6/4 is the same as 3/2.'],
    ['27/8', '27/8 is an octave above 27/16.'],
    ['54/16', '54/16 is an octave above 27/16.'],
    ['27/4', '27/4 is 2 octaves above 27/16.'],
    ['4/5', '4/5 is 5/4, going down.'],
    ['8/10', '8/10 is 5/4, going down.'],
    ['8/27', '8/27 is 27/16 and an octave, going down.'],
    ['4/27', '4/27 is 27/16 and 2 octaves, going down.'],
    ['41/35', '41/35 has no name in the Xenharmonic Wiki’s gallery.'],
    ['51/41', '51/41 has no name in the Xenharmonic Wiki’s gallery.'],
    ['1001', 'No named interval has 1001 as a number, as a prime factor or in a name.'],
    [`${LONGEST}9`, 'This number is too long: over 60 digits.'],
    [`${LONGEST}9/2`, 'This ratio is too long: over 60 digits.'],
    [' blue ', 'No interval is named “blue”. Try a shorter word.'],
    ['7t', 'No interval is named “7t”. Try a shorter word.'],
    ['2/3-é', 'No interval is named “2/3-é”. Try a shorter word.'],
    ['?', 'No interval is named “?”. Try a shorter word.'],
    ['4:5:6', '“4:5:6” is not a ratio or a whole number. Type something like 3/2 or 7.'],
    ['1.5', '“1.5” is not a ratio or a whole number. Type something like 3/2 or 7.'],
    ['3/0', '“3/0” is not a ratio or a whole number. Type something like 3/2 or 7.'],
  ])('for "%s": %s', (query, expected) => {
    const result = INDEX.search(query);

    expect(formatSearchStatus(result)).toBe(expected);
    expect(speakSearchStatus(result)).toBe(expected);
  });

  it.each([
    ['1234567890', 'has 1\u2009234…890 as', 'has 1234567890 as'],
    [LONGEST, 'has 999\u2009999…999 as', 'has 60-digit number as'],
    [`${LONGEST}/7`, '999\u2009999…999/7 has no', '60-digit number/7 has no'],
    [
      '524288/354294',
      '524\u2009288/354\u2009294 is the same as 262\u2009144/177\u2009147.',
      '524288/354294 is the same',
    ],
  ])('shortens the numbers of %s, and reads long ones by their length', (query, shown, spoken) => {
    const result = INDEX.search(query);

    expect(formatSearchStatus(result)).toContain(shown);
    expect(speakSearchStatus(result)).toContain(spoken);
  });
});
