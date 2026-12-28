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

import type { StatePort } from './ports.ts';

/** With a prefix, because all sites of calinburloiu.github.io share one storage. */
const KEY = 'xenharmonic-calculator/state';

export class LocalStorageState implements StatePort {
  load(): Promise<string | null> {
    let json: string | null = null;
    try {
      json = localStorage.getItem(KEY);
    } catch {
      // Refused, for example in a private window: the app starts as on first launch
    }
    return Promise.resolve(json);
  }

  save(json: string): Promise<void> {
    try {
      localStorage.setItem(KEY, json);
    } catch {
      // Refused or full: the app works without saving
    }
    return Promise.resolve();
  }
}
