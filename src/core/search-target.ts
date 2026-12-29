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

import type { SearchTarget } from './approximation.ts';
import { parseDecimalInRange, parseIntegerInRange, parseRatioText, type Parsed } from './input.ts';
import { CENTS_PER_OCTAVE, centsOfSteps } from './interval-size.ts';
import { MAX_EDO, MAX_SIZE_OCTAVES } from './limits.ts';
import type { AppState } from './state/app-state.ts';

/** The box that isn't valid. For the steps, also how many there can be in the EDO. */
export type TargetError = { readonly box: 'cents' | 'edo' | 'ratio' } | { readonly box: 'steps'; readonly max: number };

/** What the input in use asks to search for. If the steps and the EDO are both wrong, the error is about the EDO. */
export function targetOf({ kind, cents, steps, edo, ratio }: AppState['to']): Parsed<SearchTarget, TargetError> {
  switch (kind) {
    case 'cents': {
      const parsed = parseDecimalInRange(cents, 0, MAX_SIZE_OCTAVES * CENTS_PER_OCTAVE);
      return parsed.ok ? found({ cents: parsed.value }) : wrong({ box: 'cents' });
    }
    case 'edo': {
      const parsedEdo = parseIntegerInRange(edo, 1, MAX_EDO);
      if (!parsedEdo.ok) {
        return wrong({ box: 'edo' });
      }
      const max = MAX_SIZE_OCTAVES * parsedEdo.value;
      const parsed = parseIntegerInRange(steps, 0, max);
      return parsed.ok ? found({ cents: centsOfSteps(parsed.value, parsedEdo.value) }) : wrong({ box: 'steps', max });
    }
    case 'ratio': {
      const parsed = parseRatioText(ratio);
      return parsed.ok ? found({ ratio: parsed.value }) : wrong({ box: 'ratio' });
    }
  }
}

function found(value: SearchTarget): Parsed<SearchTarget, never> {
  return { ok: true, value };
}

function wrong(error: TargetError): Parsed<never, TargetError> {
  return { ok: false, error };
}
