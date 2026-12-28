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

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_STATE, type TabId } from '../core/state/app-state.ts';
import { Navigation } from './navigation.ts';
import { Store } from './store.ts';

let stop: (() => void) | undefined;

function start(hash: string, storedTab: TabId) {
  history.replaceState(null, '', hash === '' ? location.pathname + location.search : hash);
  const store = new Store({ ...INITIAL_STATE, tab: storedTab });
  const navigation = new Navigation(store);
  const onTabChange = vi.fn();
  stop = navigation.start(onTabChange);
  return { store, navigation, onTabChange };
}

/**
 * Like a new address or Back. A real `history.back()` would leave the page of the test runner if the entry is missing,
 * so only the end-to-end tests use it.
 */
async function browserOpens(hash: string): Promise<void> {
  const changed = new Promise((resolve) => window.addEventListener('hashchange', resolve, { once: true }));
  location.hash = hash;
  await changed;
}

let address: string;

beforeEach(() => {
  address = location.href;
});

afterEach(() => {
  stop?.();
  stop = undefined;
  vi.restoreAllMocks();
  history.replaceState(null, '', address);
});

describe('the tab at the start', () => {
  it('is the one in the address', () => {
    const { store, onTabChange } = start('#/operations', 'chord');

    expect(store.state).toEqual({ ...INITIAL_STATE, tab: 'operations' });
    expect(onTabChange).not.toHaveBeenCalled();
  });

  it.each(['', '#', '#/', '#/nothing', '#/chords', '#chord'])('is the stored one if the address has "%s"', (hash) => {
    const entries = history.length;

    const { store } = start(hash, 'to');

    expect(store.state.tab).toBe('to');
    expect(location.hash).toBe('#/to');
    expect(history.length).toBe(entries);
  });
});

describe('open', () => {
  it('opens the tab in a new history entry, and does not report it', () => {
    const { store, navigation, onTabChange } = start('#/from', 'from');
    const pushState = vi.spyOn(history, 'pushState');

    navigation.open('chord');

    expect(store.state.tab).toBe('chord');
    expect(location.hash).toBe('#/chord');
    expect(pushState).toHaveBeenCalledTimes(1);
    expect(onTabChange).not.toHaveBeenCalled();
  });

  it('adds no history entry for the current tab', () => {
    const { navigation } = start('#/from', 'from');
    const pushState = vi.spyOn(history, 'pushState');

    navigation.open('from');

    expect(pushState).not.toHaveBeenCalled();
  });
});

describe('a change by the browser', () => {
  it('opens the tab and reports it', async () => {
    const { store, onTabChange } = start('#/from', 'from');

    await browserOpens('#/to');

    expect(store.state.tab).toBe('to');
    expect(onTabChange).toHaveBeenCalledTimes(1);
  });

  it('replaces an unknown address by the one of the current tab', async () => {
    const { store, onTabChange } = start('#/operations', 'from');

    await browserOpens('#/nothing');

    expect(store.state.tab).toBe('operations');
    expect(location.hash).toBe('#/operations');
    expect(onTabChange).not.toHaveBeenCalled();
  });

  it('is ignored after stopping', async () => {
    const { store } = start('#/from', 'from');
    stop?.();

    await browserOpens('#/to');

    expect(store.state.tab).toBe('from');
  });
});
