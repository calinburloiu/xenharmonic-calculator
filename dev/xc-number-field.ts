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
import '../src/ui/xc-number-field.ts';
import type { ComponentState } from './component-state.ts';

const cents = (value: string) =>
  html`<xc-number-field label="Cents" mode="decimal" unit="¢" .value=${value}></xc-number-field>`;
const steps = (value: string, error?: string) =>
  html`<xc-number-field label="Steps" .value=${value} .error=${error}></xc-number-field>`;

const states: readonly ComponentState[] = [
  { title: 'Cents', width: 358, template: cents('400') },
  { title: 'Long', width: 264, template: cents('1200.12345') },
  { title: 'Too long, scrolls', width: 264, template: cents('1200.1234567890123456789') },
  { title: 'Without a unit', width: 130, template: steps('10') },
  { title: 'Invalid', width: 130, template: steps('311', 'Enter 0 to 310 steps.') },
  { title: 'On its side, with the keyboard', width: 321, lowHeight: 155, template: cents('400') },
];

export const numberFieldStates = states.map((state) => ({ ...state, isOnGround: true }));
