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

import { Preferences } from '@capacitor/preferences';
import type { StatePort } from './ports.ts';

const KEY = 'xenharmonic-calculator/state';

/** For the iPhone app: iOS may delete the `localStorage` of a web view when space is low. */
export class PreferencesState implements StatePort {
  async load(): Promise<string | null> {
    try {
      return (await Preferences.get({ key: KEY })).value;
    } catch {
      return null; // the app starts as on first launch
    }
  }

  async save(json: string): Promise<void> {
    try {
      await Preferences.set({ key: KEY, value: json });
    } catch {
      // The app works without saving
    }
  }
}
