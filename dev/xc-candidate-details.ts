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

import { html } from 'lit';
import { ratio } from '../src/core/ratio.ts';
import '../src/ui/xc-candidate-details.ts';
import '../src/ui/xc-ratio-row.ts';
import type { ComponentState } from './component-state.ts';

/** In its row, which gives it the colour. */
const open = (numerator: number, denominator: number, error: number) => html`
  <xc-ratio-row
    open
    .value=${{ numerator: `${numerator}`, denominator: `${denominator}` }}
    .error=${error}
    .tolerance=${16}
  >
    <xc-candidate-details
      .ratio=${ratio(numerator, denominator)}
      .targets=${['from', 'operations']}
    ></xc-candidate-details>
  </xc-ratio-row>
`;

/** The names are invented: see tests/support/contexts.ts. */
export const candidateDetailsStates: readonly ComponentState[] = [
  { title: '5/4 for 400¢', width: 358, isOnGround: true, template: open(5, 4, -13.7) },
  { title: 'Long name', width: 288, isOnGround: true, template: open(27, 16, 5.9) },
  { title: 'Long factors, without a name', width: 288, isOnGround: true, template: open(9240, 8191, 8.6) },
];
