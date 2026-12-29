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

import type { AppState } from '../core/state/app-state.ts';
import { parseState } from '../core/state/parse-state.ts';
import type { StatePort } from '../platform/ports.ts';
import type { Store } from './store.ts';

/** What isn't in the state, and so is lost on a reload. A component that keeps such a thing sets `data-unsaved`. */
const UNSAVED = 'dialog[open], [data-unsaved]';

/** Resolves when the service worker of a new version takes over this page. The first worker of all isn't one. */
export function newVersion(workers: ServiceWorkerContainer): Promise<void> {
  let hasWorker = workers.controller !== null;
  return new Promise((resolve) => {
    workers.addEventListener('controllerchange', () => {
      if (hasWorker) {
        resolve();
      }
      hasWorker = true;
    });
  });
}

/**
 * Reloads the page while it is hidden, now or later, and only if it comes back with all that the user has typed. If that
 * is never so, the new version comes with the next launch.
 */
export function reloadWhenHidden(app: HTMLElement, store: Store, port: StatePort, reload: () => void): void {
  const tryNow = async (): Promise<void> => {
    if (isHidden() && !holdsUnsaved(app) && (await isSaved(store, port)) && isHidden()) {
      reload();
    }
  };
  document.addEventListener('visibilitychange', () => void tryNow());
  void tryNow();
}

const isHidden = (): boolean => document.visibilityState === 'hidden';

/** Whether the page would open with the state that it has now. Not so if storage is refused, or if another window saves. */
async function isSaved({ state }: Store, port: StatePort): Promise<boolean> {
  return contentOf(parseState(await port.load())) === contentOf(parseState(JSON.stringify(state)));
}

/** Without the tab, which comes from the address. */
const contentOf = (state: AppState): string => JSON.stringify({ ...state, tab: undefined });

function holdsUnsaved(root: Element | ShadowRoot): boolean {
  return (
    root.querySelector(UNSAVED) !== null ||
    [root, ...root.querySelectorAll('*')].some(
      (node) => node instanceof Element && node.shadowRoot !== null && holdsUnsaved(node.shadowRoot),
    )
  );
}
