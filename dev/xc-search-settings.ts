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
import { DEFAULT_SEARCH, type SearchSettings } from '../src/core/approximation.ts';
import '../src/ui/xc-search-settings.ts';
import type { ComponentState } from './component-state.ts';

const settings = (changed: Partial<SearchSettings> = {}) =>
  html`<xc-search-settings .value=${{ ...DEFAULT_SEARCH, ...changed }}></xc-search-settings>`;

const states: readonly ComponentState[] = [
  { title: 'Defaults', width: 358, template: settings() },
  { title: 'Narrow, one prime', width: 288, template: settings({ primes: [3], maximum: 10000, sort: 'closest' }) },
  { title: 'Wide', width: 572, template: settings() },
];

export const searchSettingsStates = states.map((state) => ({ ...state, isOnGround: true }));
