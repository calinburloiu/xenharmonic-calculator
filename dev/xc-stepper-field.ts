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
import '../src/ui/xc-stepper-field.ts';
import type { ComponentState } from './component-state.ts';

const numerator = (value: string, error?: string) =>
  html`<xc-stepper-field label="Numerator" .value=${value} .error=${error}></xc-stepper-field>`;

const exponent = (value: string, height: number, error?: string) => html`
  <xc-stepper-field
    label="Exponent"
    min="-999"
    max="999"
    signed
    style="height: ${height}px"
    .value=${value}
    .error=${error}
  ></xc-stepper-field>
`;

export const stepperFieldStates: readonly ComponentState[] = [
  { title: 'Editable', width: 390, template: numerator('5') },
  { title: 'At 1', width: 390, template: numerator('1') },
  { title: 'Empty', width: 390, template: numerator('', 'Enter a number.') },
  { title: 'Zero', width: 390, template: numerator('0', 'Must be above 0.') },
  { title: 'Other characters', width: 390, template: numerator('5a', 'Use digits only.') },
  { title: '16 digits', width: 390, template: numerator('5559060566555523') },
  {
    title: '39 digits, scrolls inside the box',
    width: 390,
    template: numerator('147808829414345923316083210206383297601'),
  },
  { title: 'Over 60 digits', width: 390, template: numerator('9'.repeat(61), 'At most 60 digits.') },
  { title: '260 px', width: 260, template: numerator('531441') },
  { title: '259 px', width: 259, template: numerator('531441') },
  { title: '149 px', width: 149, template: numerator('531441') },
  { title: '114 px', width: 114, template: numerator('531441') },
  {
    title: '114 px, 39 digits',
    width: 114,
    template: numerator('147808829414345923316083210206383297601'),
  },
  {
    title: 'Steppers below',
    width: 149,
    template: html`<xc-stepper-field label="Denominator" value="4" steppers-below></xc-stepper-field>`,
  },
  { title: 'Exponent, narrow', width: 149, template: exponent('6', 198) },
  { title: 'Exponent, 114 px', width: 114, template: exponent('−999', 198) },
  { title: 'Exponent, wrong', width: 149, template: exponent('1000', 198, 'Use −999 to 999.') },
  { title: 'Exponent, wide', width: 356, template: exponent('−2', 146) },
  { title: 'Phone on its side, keyboard open', width: 390, lowHeight: 60, template: numerator('5') },
  { title: 'Exponent there', width: 356, lowHeight: 60, template: exponent('2', 44) },
];
