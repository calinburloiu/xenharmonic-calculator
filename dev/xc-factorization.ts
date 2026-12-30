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

import { html } from 'lit';
import { factorizePower } from '../src/core/factorization.ts';
import { power, ratio, type Ratio } from '../src/core/ratio.ts';
import '../src/ui/xc-factorization.ts';
import type { ComponentState } from './component-state.ts';

const factorization = (numerator: bigint | number, denominator: bigint | number) =>
  html`<xc-factorization .ratio=${ratio(numerator, denominator)}></xc-factorization>`;

/** As Operations shows it. */
function factorizationOfPower(base: Ratio, exponent: number) {
  const result = power(base, exponent);
  return html`<xc-factorization
    .ratio=${result}
    .factors=${factorizePower(base, exponent, result)}
  ></xc-factorization>`;
}

export const factorizationStates: readonly ComponentState[] = [
  { title: 'Prime and a power', width: 358, isOnGround: true, template: factorization(7, 4) },
  { title: '1, and not reduced', width: 358, isOnGround: true, template: factorization(1, 360) },
  { title: 'Large powers', width: 358, isOnGround: true, template: factorization(3n ** 20n, 2n ** 31n) },
  {
    title: 'Not factored: a part, and all',
    width: 288,
    isOnGround: true,
    template: factorization(56n * (10n ** 18n + 3n) * (10n ** 40n + 121n), 1_000_003n * 1_000_033n),
  },
  {
    title: 'Not factored at all, 60 digits',
    width: 288,
    isOnGround: true,
    template: factorization((10n ** 18n + 3n) * (10n ** 41n + 109n), 1),
  },
  { title: 'Prime of 60 digits', width: 288, isOnGround: true, template: factorization(10n ** 60n - 161n, 1) },
  {
    title: 'Powers over 60 digits',
    width: 288,
    isOnGround: true,
    template: factorizationOfPower(ratio(1_000_003n * 1_000_033n, 45), 99),
  },
  {
    title: 'The largest power',
    width: 288,
    isOnGround: true,
    template: factorizationOfPower(ratio((10n ** 18n + 3n) * (10n ** 41n + 109n), 10n ** 60n - 161n), 999),
  },
];
