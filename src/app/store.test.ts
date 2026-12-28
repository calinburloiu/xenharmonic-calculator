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

import { describe, expect, it, vi } from 'vitest';
import { type AppState, INITIAL_STATE, type TabId } from '../core/state/app-state.ts';
import { Store } from './store.ts';

const open =
  (tab: TabId) =>
  (state: AppState): AppState => ({ ...state, tab });

describe('Store', () => {
  it('starts with the given state', () => {
    expect(new Store(INITIAL_STATE).state).toBe(INITIAL_STATE);
  });

  it('changes the state and passes it to every listener', () => {
    const store = new Store(INITIAL_STATE);
    const listeners = [vi.fn(), vi.fn()];
    listeners.forEach((listener) => store.subscribe(listener));

    store.update(open('chord'));

    expect(store.state).toEqual({ ...INITIAL_STATE, tab: 'chord' });
    for (const listener of listeners) {
      expect(listener.mock.calls).toEqual([[store.state]]);
    }
  });

  it('notifies nobody if the state is the same object', () => {
    const store = new Store(INITIAL_STATE);
    const listener = vi.fn();
    store.subscribe(listener);

    store.update((state) => state);

    expect(listener).not.toHaveBeenCalled();
  });

  it('no longer notifies a listener that has unsubscribed', () => {
    const store = new Store(INITIAL_STATE);
    const [first, second] = [vi.fn(), vi.fn()];
    const unsubscribe = store.subscribe(first);
    store.subscribe(second);

    unsubscribe();
    store.update(open('to'));

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledOnce();
  });

  it('gives every listener the newest state last, also if one of them changes it', () => {
    const store = new Store(INITIAL_STATE);
    const seen: TabId[] = [];
    store.subscribe(({ tab }) => {
      if (tab === 'to') {
        store.update(open('chord'));
      }
    });
    store.subscribe(({ tab }) => seen.push(tab));

    store.update(open('to'));

    expect(seen.at(-1)).toBe('chord');
  });
});
