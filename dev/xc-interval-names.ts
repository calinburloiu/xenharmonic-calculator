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
import { ratio } from '../src/core/ratio.ts';
import '../src/ui/xc-interval-names.ts';
import type { ComponentState } from './component-state.ts';

const names = (numerator: number, denominator: number) =>
  html`<xc-interval-names .ratio=${ratio(numerator, denominator)}></xc-interval-names>`;

/** The names are invented: see tests/support/contexts.ts. */
export const intervalNamesStates: readonly ComponentState[] = [
  { title: 'Several names', width: 358, isOnGround: true, template: names(5, 4) },
  { title: 'Without a page', width: 358, isOnGround: true, template: names(4, 3) },
  { title: 'An octave higher, long name', width: 288, isOnGround: true, template: names(27, 8) },
  { title: 'Going down', width: 358, isOnGround: true, template: names(4, 27) },
  { title: 'Without a name', width: 358, isOnGround: true, template: names(7, 4) },
  { title: 'Without a name, with a page', width: 358, isOnGround: true, template: names(51, 41) },
];
