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

import { html } from 'lit';
import '../src/ui/xc-fraction.ts';
import type { ComponentState } from './component-state.ts';

const fraction = (numerator: string, denominator: string) =>
  html`<xc-fraction style="margin: 8px" .value=${{ numerator, denominator }}></xc-fraction>`;

export const fractionStates: readonly ComponentState[] = [
  { title: '1 digit', width: 114, template: fraction('5', '4') },
  { title: '2 and 3 digits', width: 114, template: fraction('125', '64') },
  { title: '5 digits', width: 114, template: fraction('59049', '32768') },
  { title: '6 digits', width: 114, template: fraction('531441', '524288') },
  { title: '10 digits', width: 114, template: fraction('3486784401', '2147483648') },
  {
    title: '39 digits',
    width: 114,
    template: fraction('147808829414345923316083210206383297601', '85070591730234615865843651857942052864'),
  },
  { title: 'Unfinished', width: 114, template: fraction('3', '') },
];
