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

import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { factorizePower, type RatioFactorization } from '../core/factorization.ts';
import { power, ratio } from '../core/ratio.ts';
import './xc-factorization.ts';

afterEach(() => document.body.replaceChildren());

async function show(numerator: bigint | number, denominator: bigint | number, factors?: RatioFactorization) {
  const factorization = Object.assign(document.createElement('xc-factorization'), {
    ratio: ratio(numerator, denominator),
    factors,
  });
  document.body.append(factorization);
  await factorization.updateComplete;
  const lines = [...factorization.shadowRoot!.querySelectorAll('p')];
  const textsOf = (selector: string) =>
    lines.map((line) => [...line.querySelectorAll(selector)].map((it) => it.textContent).join(''));
  return {
    /** With `^` before a power. */
    shown: lines.map((line) => {
      const visible = line.querySelector('[aria-hidden="true"]')!.cloneNode(true) as Element;
      visible.querySelectorAll('sup').forEach((power) => power.prepend('^'));
      return visible.textContent;
    }),
    spoken: textsOf('span:not([aria-hidden="true"], [aria-hidden="true"] *)'),
  };
}

const COMPOSITE = 1_000_003n * 1_000_033n;

describe('xc-factorization (FROM-2)', () => {
  it('has a heading', async () => {
    await show(3, 2);

    await expect.element(page.getByRole('heading', { name: 'Prime factors', level: 2 })).toBeInTheDocument();
  });

  it.each([
    [45, 7, ['45 = 3^2 · 5', '7 is prime'], ['45 = 3 to the power of 2 · 5', '7 is prime']],
    [6, 4, ['6 = 2 · 3', '4 = 2^2'], ['6 = 2 · 3', '4 = 2 to the power of 2']],
    [1, 1, ['1 has no prime factors', '1 has no prime factors'], ['1 has no prime factors', '1 has no prime factors']],
    [
      3n ** 20n,
      531441,
      ['3_486_784_401 = 3^20', '531_441 = 3^12'],
      ['3486784401 = 3 to the power of 20', '531441 = 3 to the power of 12'],
    ],
    [
      56n * COMPOSITE,
      2n ** 61n - 1n,
      ['56_002_016_005_544 = 2^3 · 7 · 1_000_036_000_099 (not factored)', '2_305_843_009_213_693_951 is prime'],
      ['14-digit number = 2 to the power of 3 · 7 · 13-digit number (not factored)', '19-digit number is prime'],
    ],
    [
      COMPOSITE,
      1,
      ['1_000_036_000_099 = 1_000_036_000_099 (not factored)', '1 has no prime factors'],
      ['13-digit number (not factored)', '1 has no prime factors'],
    ],
  ])('shows the prime factors of %s and %s as they are, also for screen readers', async (n, d, shown, spoken) => {
    const lines = await show(n, d);

    expect(lines.shown).toEqual(shown.map((line) => line.replaceAll('_', '\u2009')));
    expect(lines.spoken).toEqual(spoken);
  });

  it('takes the factors of a power that it is given, and shortens numbers over 60 digits (OPS-3)', async () => {
    const base = ratio(COMPOSITE ** 5n, 3n ** 20n); // 61 digits
    const result = power(base, 999);
    const start = performance.now();

    const { shown, spoken } = await show(result.numerator, result.denominator, factorizePower(base, 999, result));

    expect(performance.now() - start).toBeLessThan(1000);
    const number = `${COMPOSITE ** 5n}`;
    const digits = number.length;
    expect(shown[0]).toMatch(/^[\d\u2009]+ … [\d\u2009]+ \(\d+\u00a0digits\) = /);
    expect(shown[0]).toContain(`${number.slice(0, 1)}\u2009`);
    expect(shown[0]).toMatch(new RegExp(`\\(${digits}\u00a0digits\\)\\^999 \\(not factored\\)$`));
    expect(shown[1]).toMatch(/\(9533\u00a0digits\) = 3\^19980$/);
    expect(spoken[0]).toMatch(
      new RegExp(`^\\d+-digit number = ${digits}-digit number to the power of 999 \\(not factored\\)$`),
    );
    expect(spoken[1]).toBe('9533-digit number = 3 to the power of 19980');
  });

  it('breaks long lines, so that nothing is wider than its place', async () => {
    document.body.style.width = '288px';
    await show(10n ** 60n - 161n, (10n ** 18n + 3n) * (10n ** 41n + 109n)); // a prime, and one that is all rest

    const factorization = document.querySelector('xc-factorization')!;
    expect(factorization.scrollWidth).toBeLessThanOrEqual(288);
    document.body.style.width = '';
  });
});
