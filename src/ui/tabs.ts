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

import type { TabId } from '../core/state/app-state.ts';

export interface Tab {
  readonly id: TabId;
  readonly name: string;
  /** Relative to the page. `src/app/navigation.ts` reads it back from the address. */
  readonly href: string;
}

export const TABS: readonly Tab[] = [
  { id: 'from', name: 'From Ratio', href: '#/from' },
  { id: 'to', name: 'To Ratio', href: '#/to' },
  { id: 'operations', name: 'Operations', href: '#/operations' },
  { id: 'chord', name: 'Chord', href: '#/chord' },
];

export function tabById(id: TabId): Tab {
  return TABS.find((tab) => tab.id === id)!;
}

/** The tabs that a ratio can be sent to, in the order of the menu. A tab joins them as soon as it takes a ratio. */
export const SEND_TARGETS: readonly TabId[] = ['from', 'to', 'operations'];

/** What the menu of a ratio in this tab offers: the others. */
export function targetsFrom(tab: TabId): readonly TabId[] {
  return SEND_TARGETS.filter((target) => target !== tab);
}
