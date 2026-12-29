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
import { ratio } from './ratio.ts';
import { targetOf } from './search-target.ts';
import { INITIAL_STATE, type AppState } from './state/app-state.ts';

type Input = AppState['to'];

const target = (changed: Partial<Input>) => targetOf({ ...INITIAL_STATE.to, ...changed });

describe('targetOf (TO-1)', () => {
  it.each([
    ['0', 0],
    ['400', 400],
    [' 400,5 ', 400.5],
    ['12000', 12000],
  ])('reads cents: "%s"', (cents, value) => {
    expect(target({ kind: 'cents', cents })).toEqual({ ok: true, value: { cents: value } });
  });

  it.each([
    ['0', '31', 0],
    ['12', '12', 1200],
    ['310', '31', 12000],
    ['99990', '9999', 12000],
  ])('reads steps of an EDO: %s\\%s', (steps, edo, value) => {
    expect(target({ kind: 'edo', steps, edo })).toEqual({ ok: true, value: { cents: value } });
  });

  it('reads a ratio, and leaves it as typed', () => {
    const value = { ratio: ratio(6, 4) };
    expect(target({ kind: 'ratio', ratio: { numerator: '6', denominator: '4' } })).toEqual({ ok: true, value });
  });

  it.each([
    [{ kind: 'cents', cents: '' }, { box: 'cents' }],
    [{ kind: 'cents', cents: '-1' }, { box: 'cents' }],
    [{ kind: 'cents', cents: '12000.1' }, { box: 'cents' }],
    [
      { kind: 'edo', steps: '311' },
      { box: 'steps', max: 310 },
    ],
    [
      { kind: 'edo', steps: '1.5', edo: '12' },
      { box: 'steps', max: 120 },
    ],
    [{ kind: 'edo', edo: '0' }, { box: 'edo' }],
    [{ kind: 'edo', edo: '10000' }, { box: 'edo' }],
    [{ kind: 'ratio', ratio: { numerator: '5', denominator: '' } }, { box: 'ratio' }],
  ] as const)('names the box that is wrong: %o', (changed, error) => {
    expect(target(changed)).toEqual({ ok: false, error });
  });

  it('names the EDO if the steps are wrong, too, because their limit depends on it', () => {
    expect(target({ kind: 'edo', steps: 'x', edo: '' })).toEqual({ ok: false, error: { box: 'edo' } });
  });

  it('ignores the inputs that are not in use', () => {
    const wrong = { cents: '', steps: '', edo: '', ratio: { numerator: '', denominator: '' } };
    expect(target({ ...wrong, kind: 'cents', cents: '1' }).ok).toBe(true);
    expect(target({ ...wrong, kind: 'edo', steps: '1', edo: '5' }).ok).toBe(true);
    expect(target({ ...wrong, kind: 'ratio', ratio: { numerator: '2', denominator: '1' } }).ok).toBe(true);
  });
});
