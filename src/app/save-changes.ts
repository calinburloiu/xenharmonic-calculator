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

import type { StatePort } from '../platform/ports.ts';
import type { Store } from './store.ts';

const DELAY_MS = 300;

/** Saves the state shortly after the last change, and at once when the page is hidden: it may never come back. */
export function saveChanges(store: Store, port: StatePort): void {
  let timer: ReturnType<typeof setTimeout> | undefined; // undefined if everything is saved

  const save = (): void => {
    clearTimeout(timer);
    timer = undefined;
    void port.save(JSON.stringify(store.state));
  };
  const saveNow = (): void => {
    if (timer !== undefined) {
      save();
    }
  };

  store.subscribe(() => {
    clearTimeout(timer);
    timer = setTimeout(save, DELAY_MS);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      saveNow();
    }
  });
  window.addEventListener('pagehide', saveNow);
}
