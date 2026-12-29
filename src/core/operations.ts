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

import { parseIntegerInRange, parseRatioText, type Parsed } from './input.ts';
import { MAX_EXPONENT } from './limits.ts';
import { divide, multiply, power, type Ratio } from './ratio.ts';
import type { AppState } from './state/app-state.ts';

export type Operand = 'first' | 'second' | 'exponent';

/** The result, reduced, or the first operand in use that isn't valid. */
export function calculate({ first, operation, second, exponent }: AppState['operations']): Parsed<Ratio, Operand> {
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
