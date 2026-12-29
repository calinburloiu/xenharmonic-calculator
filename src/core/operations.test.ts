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
import { calculate } from './operations.ts';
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
    expect(result({ operation })).toEqual({ ok: true, value });
  });

  it.each([
    ['0', ratio(1, 1)],
    ['-2', ratio(4, 9)],
    ['\u22123', ratio(8, 27)],
  ])('raises to the power of %s', (exponent, value) => {
    expect(result({ operation: 'power', exponent })).toEqual({ ok: true, value });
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
