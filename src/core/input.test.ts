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

import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  changeSign,
  parseDecimalInRange,
  parseInteger,
  parseIntegerInRange,
  parsePastedRatio,
  parseRatioText,
  stepInteger,
} from './input.ts';
import { formatRatio, ratio } from './ratio.ts';

const LONGEST = '9'.repeat(60);

describe('parseInteger (RAT-4)', () => {
  it.each([
    ['1', 1n],
    ['531441', 531441n],
    [' 5 ', 5n],
    ['05', 5n],
    [LONGEST, 10n ** 60n - 1n],
  ])('reads "%s"', (text, value) => {
    expect(parseInteger(text)).toEqual({ ok: true, value });
  });

  it.each([
    ['', 'empty'],
    ['  ', 'empty'],
    ['0', 'zero'],
    ['00', 'zero'],
    ['5a', 'notDigits'],
    ['-5', 'notDigits'],
    ['+5', 'notDigits'],
    ['1.5', 'notDigits'],
    ['1 000', 'notDigits'],
    ['0x10', 'notDigits'],
    ['٣', 'notDigits'],
    [`${LONGEST}a`, 'notDigits'],
    [`${LONGEST}9`, 'tooLong'],
  ])('rejects "%s": %s', (text, error) => {
    expect(parseInteger(text)).toEqual({ ok: false, error });
  });
});

describe('parseIntegerInRange (UNIT-3, TO-1, OPS-2)', () => {
  it.each([
    ['1', 1],
    [' 31 ', 31],
    ['0031', 31],
    ['9999', 9999],
  ])('reads "%s" from 1 to 9999', (text, value) => {
    expect(parseIntegerInRange(text, 1, 9999)).toEqual({ ok: true, value });
  });

  it.each([
    ['', 'empty'],
    ['  ', 'empty'],
    ['12a', 'notDigits'],
    ['12.5', 'notDigits'],
    ['1e3', 'notDigits'],
    ['-5', 'notDigits'],
    ['-', 'notDigits'],
    ['0', 'outOfRange'],
    ['10000', 'outOfRange'],
    ['9'.repeat(61), 'outOfRange'],
  ])('rejects "%s" from 1 to 9999: %s', (text, error) => {
    expect(parseIntegerInRange(text, 1, 9999)).toEqual({ ok: false, error });
  });

  it.each([
    ['-2', -2],
    ['\u22122', -2],
    [' -999 ', -999],
    ['999', 999],
    ['0', 0],
    ['-0', 0], // toEqual tells 0 from -0
  ])('reads "%s" from -999 to 999', (text, value) => {
    expect(parseIntegerInRange(text, -999, 999)).toEqual({ ok: true, value });
  });

  it.each([
    ['-', 'empty'],
    ['\u2212', 'empty'],
    ['--2', 'notDigits'],
    ['2-', 'notDigits'],
    ['- 2', 'notDigits'],
    ['1000', 'outOfRange'],
    ['-1000', 'outOfRange'],
  ])('rejects "%s" from -999 to 999: %s', (text, error) => {
    expect(parseIntegerInRange(text, -999, 999)).toEqual({ ok: false, error });
  });
});

describe('parseDecimalInRange (TO-1)', () => {
  it.each([
    ['400', 400],
    ['386.3', 386.3],
    ['386,3', 386.3],
    [' 386.3 ', 386.3],
    ['15.', 15],
    ['15,', 15],
    ['.5', 0.5],
    [',5', 0.5],
    ['0', 0],
    ['12000.0', 12000],
  ])('reads "%s" from 0 to 12000', (text, value) => {
    expect(parseDecimalInRange(text, 0, 12000)).toEqual({ ok: true, value });
  });

  it.each([
    ['', 'empty'],
    ['.', 'empty'],
    [',', 'empty'],
    ['1.2.3', 'notDigits'],
    ['1,200.5', 'notDigits'],
    ['1 200', 'notDigits'],
    ['1e3', 'notDigits'],
    ['Infinity', 'notDigits'],
    ['-5', 'notDigits'],
    ['12000.1', 'outOfRange'],
  ])('rejects "%s" from 0 to 12000: %s', (text, error) => {
    expect(parseDecimalInRange(text, 0, 12000)).toEqual({ ok: false, error });
  });

  it('includes both ends of the range', () => {
    expect(parseDecimalInRange('0.1', 0.1, 100)).toEqual({ ok: true, value: 0.1 });
    expect(parseDecimalInRange('100', 0.1, 100)).toEqual({ ok: true, value: 100 });
    expect(parseDecimalInRange('0.09', 0.1, 100)).toEqual({ ok: false, error: 'outOfRange' });
  });

  it.each([
    ['-1.5', -1.5],
    ['\u2212,5', -0.5],
    ['-0.0', 0],
  ])('reads "%s" where negative numbers are allowed', (text, value) => {
    expect(parseDecimalInRange(text, -10, 10)).toEqual({ ok: true, value });
  });
});

describe('parseRatioText (RAT-4)', () => {
  it('reads both numbers and does not reduce them (RAT-6)', () => {
    expect(parseRatioText({ numerator: '6', denominator: ' 4 ' })).toEqual({ ok: true, value: ratio(6, 4) });
  });

  it.each([
    ['', '4', 'numerator', 'empty'],
    ['5', '0', 'denominator', 'zero'],
    ['5', '4a', 'denominator', 'notDigits'],
    [`${LONGEST}9`, '4', 'numerator', 'tooLong'],
    ['0', '', 'numerator', 'zero'],
  ])('rejects "%s" over "%s": the %s is %s', (numerator, denominator, field, error) => {
    expect(parseRatioText({ numerator, denominator })).toEqual({ ok: false, error: { field, error } });
  });
});

describe('parsePastedRatio (RAT-7)', () => {
  it.each([
    ['5/4', '5', '4'],
    [' 5 : 4 ', '5', '4'],
    ['5:4\n', '5', '4'],
    ['6/4', '6', '4'],
    [`${LONGEST}/1`, LONGEST, '1'],
  ])('accepts "%s"', (text, numerator, denominator) => {
    expect(parsePastedRatio(text)).toEqual({ ok: true, value: { numerator, denominator } });
  });

  it.each(['', 'hello', '5', '5/', '/4', '5/4/3', '4:5:6', '5 4', '5\\31', '-5/4', '1.5/2', '0/4', '5/0', 'x 5/4'])(
    'rejects "%s", which is not a ratio of two positive integers',
    (text) => {
      expect(parsePastedRatio(text)).toEqual({ ok: false, error: 'notARatio' });
    },
  );

  it.each([`${LONGEST}9/4`, `5 : ${LONGEST}9`])('rejects "%s", which is too long', (text) => {
    expect(parsePastedRatio(text)).toEqual({ ok: false, error: 'tooLong' });
  });

  it('does not call a long text that is not a ratio too long', () => {
    expect(parsePastedRatio(`${LONGEST}9`)).toEqual({ ok: false, error: 'notARatio' });
  });

  it('reads back every ratio that was copied', async () => {
    const anyInput = fc.bigInt({ min: 1n, max: 10n ** 60n - 1n });
    await fc.assert(
      fc.property(anyInput, anyInput, (numerator, denominator) => {
        const copied = ratio(numerator, denominator);
        const pasted = parsePastedRatio(formatRatio(copied));
        expect(pasted.ok && parseRatioText(pasted.value)).toEqual({ ok: true, value: copied });
      }),
    );
  });
});

describe('stepInteger, without a maximum (RAT-3)', () => {
  it.each([
    ['5', '6'],
    [' 05 ', '6'],
    ['999', '1000'],
    ['9'.repeat(59), `1${'0'.repeat(59)}`],
    ['0', '1'],
    ['', '1'],
    ['  ', '1'],
  ])('adds 1 to "%s"', (text, next) => {
    expect(stepInteger(text, 1, 1)).toBe(next);
  });

  it.each([
    ['5', '4'],
    ['2', '1'],
    ['1000', '999'],
    [LONGEST, `${'9'.repeat(59)}8`],
  ])('subtracts 1 from "%s"', (text, next) => {
    expect(stepInteger(text, -1, 1)).toBe(next);
  });

  it.each([['1'], ['0'], [''], ['5a'], ['-5'], [`${LONGEST}9`]])('has nothing to subtract from "%s"', (text) => {
    expect(stepInteger(text, -1, 1)).toBeUndefined();
  });

  it.each([['5a'], ['-5'], [LONGEST], [`1${'0'.repeat(59)}`], [`${LONGEST}9`]])('adds nothing to "%s"', (text) => {
    expect(stepInteger(text, 1, 1)).toBeUndefined();
  });
});

describe('stepInteger, in a range (OPS-2)', () => {
  it.each([
    ['1', -1, '0'],
    ['0', -1, '\u22121'],
    ['-1', 1, '0'],
    ['\u22125', 1, '\u22124'],
    ['-998', -1, '\u2212999'],
    ['998', 1, '999'],
    ['', 1, '1'],
  ] as const)('steps "%s" by %i to "%s"', (text, by, next) => {
    expect(stepInteger(text, by, -999, 999)).toBe(next);
  });

  it.each([
    ['999', 1],
    ['-999', -1],
    ['1000', -1],
    ['5a', 1],
    ['', -1],
  ] as const)('leaves "%s" as it is, by %i', (text, by) => {
    expect(stepInteger(text, by, -999, 999)).toBeUndefined();
  });
});

describe('changeSign (OPS-2)', () => {
  it.each([
    ['5', '\u22125'],
    ['-5', '5'],
    ['\u22125', '5'],
    [' 5', '\u22125'],
    ['', '\u2212'],
    ['\u2212', ''],
    ['5a', '\u22125a'],
  ])('turns "%s" into "%s"', (text, changed) => {
    expect(changeSign(text)).toBe(changed);
  });
});
