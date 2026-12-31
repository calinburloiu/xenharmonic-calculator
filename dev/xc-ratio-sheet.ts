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
import { parseRatioText } from '../src/core/input.ts';
import type { TabId } from '../src/core/state/app-state.ts';
import '../src/ui/xc-ratio-sheet.ts';
import type { ComponentState } from './component-state.ts';

const targets: readonly TabId[] = ['from', 'to', 'operations'];

/** A sheet covers the page, so each state is a button that opens it. */
const menu = (text: string, isReadOnly = false) => {
  const [numerator, denominator] = text.split('/') as [string, string];
  const value = { numerator, denominator };
  const parsed = parseRatioText(value);
  const show = (event: Event) => {
    const button = event.currentTarget as HTMLElement;
    (button.nextElementSibling as HTMLElementTagNameMap['xc-ratio-sheet']).show(button);
  };
  return html`
    <button type="button" @click=${show}>Open the menu</button>
    ${
      isReadOnly && parsed.ok
        ? html`<xc-ratio-sheet .ratio=${parsed.value} .targets=${targets}></xc-ratio-sheet>`
        : html`<xc-ratio-sheet .value=${value} .targets=${targets}></xc-ratio-sheet>`
    }
  `;
};

/** Each has its own clipboard, which is empty at first. */
const states: readonly ComponentState[] = [
  { title: '6/4', width: 160, template: menu('6/4') },
  { title: '3/2, already simple', width: 160, template: menu('3/2') },
  { title: 'Not valid', width: 160, template: menu('6/') },
  { title: 'Too high to play', width: 160, template: menu('100/1') },
  { title: '24 characters', width: 160, template: menu('123456789012/12345678901') },
  { title: '25 characters', width: 160, template: menu('123456789012/123456789013') },
  { title: 'Over 60 digits', width: 160, template: menu(`${'9'.repeat(61)}/4`) },
  { title: 'Read-only', width: 160, template: menu('15/8', true) },
];

export const ratioSheetStates = states.map((state) => ({ ...state, isOnGround: true }));
