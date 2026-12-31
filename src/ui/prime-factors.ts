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

import { css, html, type TemplateResult } from 'lit';
import type { Factorization, PrimePower } from '../core/factorization.ts';
import { formatLongInteger, speakInteger } from '../core/format.ts';

/** For the powers of `renderFactors`. */
export const powerStyles = css`
  sup {
    margin-left: 1px;
    font-size: 0.68em;
    line-height: 0;
    vertical-align: 0.5em;
  }
`;

/** A line such as "45 = 3² · 5" or "7 is prime" for `n` and its factors, with `<mark>` around the prime factor `found`. */
export function renderFactors(
  n: bigint,
  factorization: Factorization,
  found?: bigint,
): readonly (TemplateResult | string)[] {
  return partsOf(n, factorization, formatLongInteger, ({ prime, exponent }) => {
    const base = prime === found ? html`<mark>${formatLongInteger(prime)}</mark>` : formatLongInteger(prime);
    return exponent === 1 ? html`${base}` : html`${base}<sup>${exponent}</sup>`;
  });
}

/** The same for screen readers: "45 = 3 to the power of 2 · 5". */
export function speakFactors(n: bigint, factorization: Factorization): string {
  if (n === factorization.rest?.number) {
    return `${speakInteger(n)} (not factored)`; // not "60-digit number = 60-digit number"
  }
  return partsOf(n, factorization, speakInteger, ({ prime, exponent }) =>
    exponent === 1 ? speakInteger(prime) : `${speakInteger(prime)} to the power of ${exponent}`,
  ).join('');
}

function partsOf<T>(
  n: bigint,
  { factors, rest }: Factorization,
  format: (n: bigint) => string,
  formatFactor: (power: PrimePower) => T, // also of what could not be factored
): readonly (T | string)[] {
  const number = format(n);
  if (n === 1n) {
    return [`${number} has no prime factors`];
  }
  if (n === factors[0]?.prime) {
    return [`${number} is prime`];
  }
  const parts: (readonly (T | string)[])[] = factors.map((factor) => [formatFactor(factor)]);
  if (rest !== undefined) {
    parts.push([formatFactor({ prime: rest.number, exponent: rest.exponent }), ' (not factored)']);
  }
  return [`${number} = `, ...parts.flatMap((part, i) => (i === 0 ? part : [' · ', ...part]))];
}
