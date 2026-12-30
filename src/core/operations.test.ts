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

import { describe, expect, it } from 'vitest';
import { factorizeRatio } from './factorization.ts';
import { calculate, factorizeResult } from './operations.ts';
import { ratio } from './ratio.ts';
import { INITIAL_STATE, type AppState } from './state/app-state.ts';

type Operations = AppState['operations'];

const result = (changed: Partial<Operations>) => calculate({ ...INITIAL_STATE.operations, ...changed });
const MISSING = { numerator: '', denominator: '4' };

describe('calculate (OPS-2)', () => {
  it.each([
    ['multiply', ratio(15, 8)],
    ['divide', ratio(6, 5)],
    ['power', ratio(9, 4)],
  ] as const)('%s', (operation, value) => {
    expect(result({ operation })).toEqual({ ok: true, value: { ratio: value } });
  });

  it.each([
    ['0', ratio(1, 1)],
    ['-2', ratio(4, 9)],
    ['\u22123', ratio(8, 27)],
  ])('raises to the power of %s', (exponent, value) => {
    expect(result({ operation: 'power', exponent })).toEqual({ ok: true, value: { ratio: value } });
  });

  it.each([
    [{ first: MISSING }, 'first'],
    [{ first: MISSING, second: MISSING }, 'first'],
    [{ first: MISSING, operation: 'power', exponent: '' }, 'first'],
    [{ second: MISSING }, 'second'],
    [{ second: MISSING, operation: 'divide' }, 'second'],
    [{ operation: 'power', exponent: '1000' }, 'exponent'],
  ] as const)('names the first operand that is not valid: %o', (changed, error) => {
    expect(result(changed)).toEqual({ ok: false, error });
  });

  it('ignores the operand that is not in use', () => {
    expect(result({ exponent: '' }).ok).toBe(true);
    expect(result({ operation: 'power', second: MISSING }).ok).toBe(true);
  });
});

describe('calculate with a normalized result (OPS-5)', () => {
  const THREE_HALVES = { numerator: '3', denominator: '2' };
  const FIVE_FOURTHS = { numerator: '5', denominator: '4' };

  it.each([
    [{ second: THREE_HALVES }, ratio(9, 8), { from: ratio(9, 4), octaves: -1 }],
    [
      { first: FIVE_FOURTHS, operation: 'divide', second: THREE_HALVES },
      ratio(5, 3),
      { from: ratio(5, 6), octaves: 1 },
    ],
    [{ operation: 'power', exponent: '12' }, ratio(531441, 524288), { from: ratio(531441, 4096), octaves: -7 }],
  ] as const)('brings it inside the octave, and gives the true one: %o', (changed, inside, moved) => {
    expect(result({ ...changed, normalize: true })).toEqual({ ok: true, value: { ratio: inside, moved } });
    expect(result(changed)).toEqual({ ok: true, value: { ratio: moved.from } });
  });

  it('says nothing if the result is inside the octave already', () => {
    expect(result({ normalize: true })).toEqual({ ok: true, value: { ratio: ratio(15, 8) } });
  });

  it('names an operand that is not valid', () => {
    expect(result({ first: MISSING, normalize: true })).toEqual({ ok: false, error: 'first' });
  });
});

describe('factorizeResult (OPS-3)', () => {
  it.each([
    [{}],
    [{ operation: 'divide' }],
    [{ operation: 'power', exponent: '5' }],
    [{ operation: 'power', exponent: '-5', normalize: true }],
    [{ operation: 'multiply', second: { numerator: '3', denominator: '2' }, normalize: true }],
  ] as const)('gives the factors of the ratio that is shown: %o', (changed) => {
    const operations = { ...INITIAL_STATE.operations, ...changed };
    const calculated = calculate(operations);
    const shown = calculated.ok ? calculated.value.ratio : undefined;

    expect(factorizeResult(operations, shown!)).toEqual(factorizeRatio(shown!));
  });

  it('takes the factors of a power from its operand, which is fast', () => {
    const operations = {
      ...INITIAL_STATE.operations,
      first: { numerator: `${10n ** 60n - 161n}`, denominator: '1' }, // a prime
      operation: 'power',
      exponent: '999',
    } as const;
    const calculated = calculate(operations);

    expect(factorizeResult(operations, calculated.ok ? calculated.value.ratio : ratio(1, 1))).toEqual({
      numerator: { factors: [{ prime: 10n ** 60n - 161n, exponent: 999 }] },
      denominator: { factors: [] },
    });
  });
});
