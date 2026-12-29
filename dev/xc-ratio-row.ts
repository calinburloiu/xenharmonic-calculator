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
import '../src/ui/xc-ratio-row.ts';
import type { ComponentState } from './component-state.ts';

const candidate = (numerator: string, denominator: string, error: number, tolerance = 15) => html`
  <xc-ratio-row .value=${{ numerator, denominator }} .error=${error} .tolerance=${tolerance}></xc-ratio-row>
`;

const inChord = (numerator: string, denominator: string) => html`
  <xc-ratio-row .value=${{ numerator, denominator }}></xc-ratio-row>
`;

const LONG = '9'.repeat(60);

const states: readonly ComponentState[] = [
  { title: '5/4 for 400¢', width: 358, template: candidate('5', '4', -13.7) },
  { title: '125/99 for 400¢', width: 288, template: candidate('125', '99', 3.7) },
  { title: 'In 31-EDO', width: 358, unit: { kind: 'edo', edo: 31 }, template: candidate('5', '4', -13.7) },
  { title: 'In 31-EDO, wide', width: 437, unit: { kind: 'edo', edo: 31 }, template: candidate('5', '4', -13.7) },
  { title: 'Too high to play', width: 358, template: candidate('975', '1', 15) },
  {
    title: 'The widest, in 9999-EDO',
    width: 288,
    unit: { kind: 'edo', edo: 9999 },
    template: candidate('10000', '9999', -100, 100),
  },
  { title: 'In a chord', width: 358, template: inChord('7', '4') },
  { title: 'In a chord, unfinished', width: 358, template: inChord('3', '') },
  { title: 'In a chord, 60 digits', width: 288, template: inChord(LONG, `8${LONG.slice(1)}`) },
  { title: 'In a chord, 60 digits, too high to play', width: 288, template: inChord(LONG, '1') },
];

export const ratioRowStates = states.map((state) => ({ ...state, isOnGround: true }));
