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
import { moveIntoOctave, power, ratio, type Ratio } from '../src/core/ratio.ts';
import type { TabId } from '../src/core/state/app-state.ts';
import '../src/ui/xc-result-ratio.ts';
import type { ComponentState } from './component-state.ts';

const targets: readonly TabId[] = ['from', 'to', 'operations'];
const result = (ratio: Ratio | undefined) => html`
  <xc-result-ratio .ratio=${ratio} missing="Complete the first ratio." .targets=${targets}></xc-result-ratio>
`;

const movedResult = (from: Ratio) => {
  const { ratio, octaves } = moveIntoOctave(from);
  return html`<xc-result-ratio .ratio=${ratio} .moved=${{ from, octaves }} .targets=${targets}></xc-result-ratio>`;
};

const PYTHAGOREAN = power(ratio(531441, 524288), -7);
const DIGITS_96 = power(ratio(3, 2), 200);

const states: readonly ComponentState[] = [
  { title: 'A result', width: 358, template: result(ratio(15, 8)) },
  { title: 'Above the octave', width: 358, template: result(ratio(531441, 262144)) },
  { title: 'Long', width: 358, template: result(PYTHAGOREAN) },
  { title: 'Long, 288 px', width: 288, template: result(PYTHAGOREAN) },
  { title: 'Over 60 digits', width: 288, template: result(DIGITS_96) },
  { title: 'Long, 760 px', width: 760, template: result(PYTHAGOREAN) },
  { title: 'None', width: 358, template: result(undefined) },
  { title: 'Phone on its side, keyboard open', width: 844, lowHeight: 155, template: result(DIGITS_96) },
  { title: 'None there', width: 844, lowHeight: 155, template: result(undefined) },
  {
    title: 'There at 320 px, in 31-EDO',
    width: 320,
    lowHeight: 155,
    unit: { kind: 'edo', edo: 31 },
    template: result(DIGITS_96),
  },
  { title: 'Moved into the octave, there', width: 844, lowHeight: 155, template: movedResult(ratio(9, 4)) },
  {
    title: 'Moved, there at 320 px, in 31-EDO',
    width: 320,
    lowHeight: 155,
    unit: { kind: 'edo', edo: 31 },
    template: movedResult(DIGITS_96),
  },
];

export const resultRatioStates = states.map((state) => ({ ...state, isOnGround: true }));
