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

import { createContext } from '@lit/context';
import type { NameIndex } from '../core/interval-names.ts';
import type { Settings } from '../core/state/app-state.ts';
import type { ClipboardPort, PlayerPort } from '../platform/ports.ts';

/** What components need from outside. `xc-app` provides it. */
export interface Services {
  readonly clipboard: ClipboardPort;
  readonly player: PlayerPort;
  /** `undefined` if the file with the names couldn't be loaded. */
  readonly names: NameIndex | undefined;
}

export const servicesContext = createContext<Services>('xc-services');
/** The interval size unit, the base note and the play mode. */
export const settingsContext = createContext<Settings>('xc-settings');
/** Whether the chord has as many ratios as it can: then none can be sent to it. */
export const chordFullContext = createContext<boolean>('xc-chord-full');
/** Whether the on-screen keyboard is open. */
export const keyboardContext = createContext<boolean>('xc-keyboard');
