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
import type { XcFraction } from './xc-fraction.ts';
import './xc-fraction.ts';

afterEach(() => document.body.replaceChildren());

async function show(numerator: string, denominator: string) {
  const fraction = Object.assign(document.createElement('xc-fraction'), { value: { numerator, denominator } });
  document.body.append(fraction);
  await fraction.updateComplete;
  return fraction;
}

/** What is seen, without the text for screen readers. */
const numbersOf = (fraction: XcFraction): (string | null)[] =>
  [...fraction.shadowRoot!.querySelectorAll('[aria-hidden="true"]')].map((number) => number.textContent);

const spokenBy = (fraction: XcFraction): string =>
  [...fraction.shadowRoot!.querySelectorAll('span:not([aria-hidden="true"])')].map((it) => it.textContent).join('');

describe('xc-fraction (RAT-1)', () => {
  it.each([
    ['5', '4', ['5', '4'], '5/4'],
    [' 06 ', '4', ['6', '4'], '6/4'],
    ['531441', '524288', ['531\u2009441', '524\u2009288'], '531441/524288'],
    // 3^39 is cut in the middle, and read by its length
    ['4052555153018976267', '1', ['4\u2009052…267', '1'], '19-digit number/1'],
  ])('shows %s/%s with the numbers of a small fraction', async (numerator, denominator, shown, spoken) => {
    const fraction = await show(numerator, denominator);

    expect(numbersOf(fraction)).toEqual(shown);
    expect(spokenBy(fraction)).toBe(spoken);
  });

  it('cuts a computed number that is longer than what can be typed', async () => {
    const fraction = await show('1'.repeat(1000), '7');

    expect(numbersOf(fraction)).toEqual(['1\u2009111…111', '7']);
    expect(spokenBy(fraction)).toBe('1000-digit number/7');
  });

  it.each([
    ['3', '', ['3', '?'], '3/?'],
    ['0', '5a', ['?', '?'], '?/?'],
  ])(
    'shows ? for a number that is missing or wrong: "%s"/"%s" (RAT-4)',
    async (numerator, denominator, shown, spoken) => {
      const fraction = await show(numerator, denominator);

      expect(numbersOf(fraction)).toEqual(shown);
      expect(spokenBy(fraction)).toBe(spoken);
    },
  );

  it('can stress one of the numbers', async () => {
    const fraction = await show('28', '27');
    const weights = () =>
      [...fraction.shadowRoot!.querySelectorAll('[aria-hidden="true"]')].map((it) => getComputedStyle(it).fontWeight);
    expect(weights()).toEqual(['600', '600']);

    fraction.stressed = 27n;
    await fraction.updateComplete;

    expect(weights()).toEqual(['400', '700']);
  });

  it.each([
    ['12345', '4', '100%'],
    ['123456', '4', '75%'],
    ['4', '123456', '75%'],
  ])('makes both numbers of %s/%s as wide as the longer one allows', async (numerator, denominator, stretch) => {
    const fraction = await show(numerator, denominator);

    const numbers = [...fraction.shadowRoot!.querySelectorAll('[aria-hidden="true"]')];
    expect(numbers.map((number) => getComputedStyle(number).fontStretch)).toEqual([stretch, stretch]);
  });
});
