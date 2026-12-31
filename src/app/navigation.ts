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

import type { Ratio } from '../core/ratio.ts';
import { sendTo, type TabId } from '../core/state/app-state.ts';
import { TABS, tabById } from '../ui/tabs.ts';
import type { Store } from './store.ts';

/** What `xc-sheet` offers. */
interface Sheet {
  close(): void;
}

/** Keeps the tab in the state and the one in the address the same, and lets Back close a sheet. */
export class Navigation {
  readonly #store: Store;
  /** The one that is open, as long as its history entry is there. */
  #sheet: Sheet | undefined;
  /** While one sheet closes and another opens in its history entry. */
  #isReplacing = false;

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
    const onPopState = (): void => {
      const sheet = this.#sheet;
      this.#sheet = undefined; // before closing, so that `sheetClosed` doesn't go back once more
      sheet?.close();
    };
    this.#followAddress();
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('popstate', onPopState);
    };
  }

  /** Opens the tab in a new history entry. */
  open(tab: TabId): void {
    if (this.#setTab(tab)) {
      history.pushState(null, '', tabById(tab).href);
    }
  }

  /**
   * Puts the ratio into the tab, opens it and closes the sheet that this was chosen in. The tab takes over the history
   * entry of the sheet, so Back returns to where the ratio came from. Returns whether the tab has changed.
   */
  send(ratio: Ratio, target: TabId): boolean {
    const isOtherTab = target !== this.#store.state.tab;
    const sheet = this.#sheet;
    this.#store.update((state) => sendTo(state, target, ratio));
    if (isOtherTab) {
      this.#sheet = undefined; // before closing, so that `sheetClosed` doesn't go back
      history.replaceState(null, '', tabById(target).href);
    }
    sheet?.close();
    return isOtherTab;
  }

  /** Adds a history entry with the same address, so that Back closes the sheet. Only one sheet is open at a time. */
  sheetOpened(sheet: Sheet): void {
    this.#sheet = sheet;
    if (!this.#isReplacing) {
      history.pushState(null, '');
    }
  }

  /** Closes the open sheet. The one that `show` opens takes over its history entry. */
  replaceSheet(show: () => void): void {
    this.#isReplacing = true;
    this.#sheet?.close();
    show();
    this.#isReplacing = false;
  }

  /** Call it however the sheet was closed. */
  sheetClosed(): void {
    if (this.#sheet !== undefined && !this.#isReplacing) {
      this.#sheet = undefined;
      history.back();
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
