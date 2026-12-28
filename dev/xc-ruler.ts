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
import { centsOf } from '../src/core/interval-size.ts';
import { ratio } from '../src/core/ratio.ts';
import '../src/ui/xc-ruler.ts';
import type { ComponentState } from './component-state.ts';

const octave = (cents: number | undefined, style = 'margin: 0 14px') =>
  html`<xc-ruler style=${style} .cents=${cents}></xc-ruler>`;

const ROW = 'height: 14px; margin: 0 9px';
const candidate = (error: number) => html`<xc-ruler style=${ROW} .error=${error} .tolerance=${15}></xc-ruler>`;

const majorThird = centsOf(ratio(5, 4));
const fifth = centsOf(ratio(3, 2));

export const rulerStates: readonly ComponentState[] = [
  { title: '5/4', width: 390, template: octave(majorThird) },
  { title: '1/1', width: 390, template: octave(0) },
  { title: '2/1', width: 390, template: octave(1200) },
  { title: 'Above the octave: 3/1', width: 390, template: octave(centsOf(ratio(3, 1))) },
  { title: 'Below 1/1: 4/5', width: 390, template: octave(-majorThird) },
  { title: 'Invalid ratio', width: 390, template: octave(undefined) },
  { title: '3/2 in 31-EDO', width: 390, unit: { kind: 'edo', edo: 31 }, template: octave(fifth) },
  { title: '3/2 in 72-EDO', width: 390, unit: { kind: 'edo', edo: 72 }, template: octave(fifth) },
  { title: '3/2 in 311-EDO, no steps', width: 390, unit: { kind: 'edo', edo: 311 }, template: octave(fifth) },
  { title: 'Narrow', width: 149, template: octave(majorThird, 'height: 22px; margin: 0 10px') },
  {
    title: 'Narrow in 31-EDO, no steps',
    width: 114,
    unit: { kind: 'edo', edo: 31 },
    template: octave(majorThird, 'height: 22px; margin: 0 10px'),
  },
  { title: 'In a row', width: 172, template: octave(majorThird, ROW) },
  { title: 'In a short row', width: 66, template: octave(majorThird, ROW) },
  { title: 'Error −13.7¢ of ±15¢', width: 172, template: candidate(-13.7) },
  { title: 'Error 0¢', width: 172, template: candidate(0) },
  { title: 'Error +12.7¢', width: 172, template: candidate(12.7) },
];
