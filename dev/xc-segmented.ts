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
import '../src/ui/xc-segmented.ts';
import type { ComponentState } from './component-state.ts';

const options = [
  { value: 'multiply', label: 'Multiply', content: '×' },
  { value: 'divide', label: 'Divide', content: '÷' },
  { value: 'power', label: 'Power', content: html`x<sup>n</sup>` },
];
const segmented = (value: string) =>
  html`<xc-segmented label="Operation" .options=${options} .value=${value}></xc-segmented>`;

const kinds = ['Cents', 'EDO steps', 'Ratio'].map((name) => ({ value: name, label: name, content: name }));
const horizontal = html`<xc-segmented horizontal label="Input" .options=${kinds} value="Cents"></xc-segmented>`;

export const segmentedStates: readonly ComponentState[] = [
  { title: 'The first', width: 48, template: segmented('multiply'), isOnGround: true },
  { title: 'The last', width: 48, template: segmented('power'), isOnGround: true },
  { title: 'Horizontal', width: 358, template: horizontal, isOnGround: true },
  { title: 'Horizontal, narrow', width: 264, template: horizontal, isOnGround: true },
];
