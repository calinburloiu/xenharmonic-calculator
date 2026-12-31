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
import '../src/ui/xc-name-search-sheet.ts';
import type { XcNameSearchSheetChange } from '../src/ui/xc-name-search-sheet.ts';
import type { ComponentState } from './component-state.ts';

/** A sheet covers the page, so each state is a button that opens it. */
const search = (query: string) => {
  const show = (event: Event) => {
    const button = event.currentTarget as HTMLElement;
    (button.nextElementSibling as HTMLElementTagNameMap['xc-name-search-sheet']).show(button);
  };
  const onChange = (event: XcNameSearchSheetChange) => {
    (event.currentTarget as HTMLElementTagNameMap['xc-name-search-sheet']).query = event.detail.value;
  };
  return html`
    <button type="button" @click=${show}>Open the search</button>
    <xc-name-search-sheet .query=${query} @xc-change=${onChange}></xc-name-search-sheet>
  `;
};

/** The names are invented: see tests/support/contexts.ts. */
export const nameSearchSheetStates: readonly ComponentState[] = [
  { title: 'All', width: 160, isOnGround: true, template: search('') },
  { title: 'Some', width: 160, isOnGround: true, template: search('green') },
  { title: 'Some, in an EDO', width: 160, isOnGround: true, template: search('leap'), unit: { kind: 'edo', edo: 31 } },
  { title: 'An integer', width: 160, isOnGround: true, template: search('3') },
  { title: 'Another octave', width: 160, isOnGround: true, template: search('27/8') },
  { title: 'A ratio without a name', width: 160, isOnGround: true, template: search('41/35') },
  { title: 'None', width: 160, isOnGround: true, template: search('square') },
];
