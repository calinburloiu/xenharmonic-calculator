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
import type { RatioText } from '../src/core/input.ts';
import '../src/ui/xc-chord-ratio.ts';
import type { ComponentState } from './component-state.ts';

const chord = (...ratios: readonly string[]) => {
  const value: readonly RatioText[] = ratios.map((ratio) => {
    const [numerator = '', denominator = ''] = ratio.split('/');
    return { numerator, denominator };
  });
  return html`<xc-chord-ratio .ratios=${value}></xc-chord-ratio>`;
};

const HARMONICS = Array.from({ length: 32 }, (_, i) => `${i + 33}/32`);
const LONG = [
  '5/4',
  '531441/524288',
  '3486784401/2147483648',
  '147808829414345923316083210206383297601/85070591730234615865843651857942052864',
];

const states: readonly ComponentState[] = [
  { title: 'A chord', width: 390, template: chord('5/4', '3/2') },
  { title: '1/1 is not the first', width: 390, template: chord('5/6', '5/4', '3/2') },
  { title: '18 characters or more', width: 390, template: chord(...HARMONICS.slice(0, 7)) },
  { title: 'Over three lines', width: 320, template: chord(...HARMONICS) },
  { title: 'Long numbers', width: 390, template: chord(...LONG) },
  { title: 'Over 60 digits', width: 390, template: chord(`${'9'.repeat(60)}/17`, '8/11') },
  { title: 'Too high', width: 390, template: chord('999/1') },
  { title: 'Unfinished', width: 390, template: chord('5/4', '3/') },
  { title: 'Empty', width: 390, template: chord() },
  { title: 'Phone on its side, keyboard open', width: 844, lowHeight: 155, template: chord('5/4', '3/2', '7/4') },
  { title: 'Long there', width: 568, lowHeight: 155, template: chord(...HARMONICS) },
  { title: 'Unfinished there', width: 568, lowHeight: 155, template: chord('5/4', '3/') },
];

export const chordRatioStates = states.map((state) => ({ ...state, isOnGround: true }));
