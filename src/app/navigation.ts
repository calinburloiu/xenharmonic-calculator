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
import { TABS, tabById } from '../ui/tabs.ts';
import type { Store } from './store.ts';

/** Keeps the tab in the state and the one in the address the same. */
export class Navigation {
  readonly #store: Store;

  constructor(store: Store) {
    this.#store = store;
  }

  /**
   * Opens the tab of the address, now and whenever the browser changes it, for example with Back. `onTabChange` is
   * called for the later changes, and not for `open`. Returns the function that stops this.
   */
  start(onTabChange: () => void): () => void {
    const onHashChange = (): void => {
      if (this.#followAddress()) {
        onTabChange();
      }
    };
    this.#followAddress();
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }

  /** Opens the tab in a new history entry. */
  open(tab: TabId): void {
    if (this.#setTab(tab)) {
      history.pushState(null, '', tabById(tab).href);
    }
  }

  /** Returns whether the tab has changed. */
  #followAddress(): boolean {
    const tab = TABS.find(({ href }) => href === location.hash);
    if (tab === undefined) {
      history.replaceState(null, '', tabById(this.#store.state.tab).href);
      return false;
    }
    return this.#setTab(tab.id);
  }

  /** Returns whether the tab has changed. */
  #setTab(tab: TabId): boolean {
    if (tab === this.#store.state.tab) {
      return false;
    }
    this.#store.update((state) => ({ ...state, tab }));
    return true;
  }
}
