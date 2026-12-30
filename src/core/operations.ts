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

import { factorizePower, factorizeRatio, type RatioFactorization } from './factorization.ts';
import { parseIntegerInRange, parseRatioText, type Parsed } from './input.ts';
import { MAX_EXPONENT } from './limits.ts';
import { divide, moveIntoOctave, multiply, power, type Ratio } from './ratio.ts';
import type { AppState } from './state/app-state.ts';

export type Operand = 'first' | 'second' | 'exponent';

/** How a ratio was brought inside an octave. */
export interface Move {
  /** The ratio before. */
  readonly from: Ratio;
  /** Positive if it was moved up. Never 0. */
  readonly octaves: number;
}

export interface Result {
  /** Reduced. */
  readonly ratio: Ratio;
  /** Only if normalizing has changed the result. */
  readonly moved: Move | undefined;
}

/** The result, normalized if that is chosen, or the first operand in use that isn't valid. */
export function calculate(operations: AppState['operations']): Parsed<Result, Operand> {
  const result = trueResult(operations);
  if (!result.ok) {
    return result;
  }
  const from = result.value;
  const { ratio, octaves } = operations.normalize ? moveIntoOctave(from) : { ratio: from, octaves: 0 };
  return { ok: true, value: { ratio, moved: octaves === 0 ? undefined : { from, octaves } } };
}

/** The prime factors of the ratio that `calculate` has given for these operations. Fast, also for the largest powers. */
export function factorizeResult(
  { first, operation, exponent }: AppState['operations'],
  ratio: Ratio,
): RatioFactorization {
  if (operation === 'power') {
    const base = parseRatioText(first);
    const n = parseIntegerInRange(exponent, -MAX_EXPONENT, MAX_EXPONENT);
    if (base.ok && n.ok) {
      return factorizePower(base.value, n.value, ratio);
    }
  }
  return factorizeRatio(ratio);
}

/** Reduced. */
function trueResult({ first, operation, second, exponent }: AppState['operations']): Parsed<Ratio, Operand> {
  const a = parseRatioText(first);
  if (!a.ok) {
    return { ok: false, error: 'first' };
  }
  if (operation === 'power') {
    const n = parseIntegerInRange(exponent, -MAX_EXPONENT, MAX_EXPONENT);
    return n.ok ? { ok: true, value: power(a.value, n.value) } : { ok: false, error: 'exponent' };
  }
  const b = parseRatioText(second);
  if (!b.ok) {
    return { ok: false, error: 'second' };
  }
  return { ok: true, value: operation === 'multiply' ? multiply(a.value, b.value) : divide(a.value, b.value) };
}
