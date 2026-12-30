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

import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { ratio } from '../core/ratio.ts';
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

const address = location.href;

afterEach(() => {
  stop?.();
  stop = undefined;
  vi.restoreAllMocks();
});

/** Not after each test: WebKit allows 100 changes of the history in 10 s, for all test files together. */
afterAll(() => history.replaceState(null, '', address));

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

describe('a sheet', () => {
  /** Like `history.back()`, which these tests can't call, on the entry of a sheet. */
  const goBack = () => window.dispatchEvent(new PopStateEvent('popstate'));

  function openSheet() {
    const back = vi.spyOn(history, 'back').mockReturnValue();
    const started = start('#/from', 'from');
    // Closing reports it, however it was closed
    const sheet = { close: vi.fn(() => started.navigation.sheetClosed()) };
    started.navigation.sheetOpened(sheet);
    return { ...started, sheet, back };
  }

  it('is a history entry with the same address', () => {
    const pushState = vi.spyOn(history, 'pushState');

    const { store, onTabChange } = openSheet();

    expect(pushState).toHaveBeenCalledTimes(1);
    expect(location.hash).toBe('#/from');
    expect(store.state.tab).toBe('from');
    expect(onTabChange).not.toHaveBeenCalled();
  });

  it('is closed by Back, which has already left its entry', () => {
    const { sheet, back } = openSheet();

    goBack();

    expect(sheet.close).toHaveBeenCalledTimes(1);
    expect(back).not.toHaveBeenCalled();
  });

  it('leaves no entry when it is closed in another way', () => {
    const { sheet, back } = openSheet();

    sheet.close();
    goBack(); // what `history.back()` causes

    expect(back).toHaveBeenCalledTimes(1);
    expect(sheet.close).toHaveBeenCalledTimes(1);
  });

  it('makes way for the tab that a ratio is sent to: Back returns to the source tab (RAT-7)', () => {
    const { store, navigation, sheet, back, onTabChange } = openSheet();
    const pushState = vi.spyOn(history, 'pushState');
    pushState.mockClear();
    const entries = history.length;

    expect(navigation.send(ratio(6, 4), 'operations')).toBe(true);

    expect(store.state.tab).toBe('operations');
    expect(store.state.operations.first).toEqual({ numerator: '6', denominator: '4' });
    expect(location.hash).toBe('#/operations');
    expect(history.length).toBe(entries);
    expect(pushState).not.toHaveBeenCalled();
    expect(sheet.close).toHaveBeenCalledTimes(1);
    expect(back).not.toHaveBeenCalled();
    expect(onTabChange).not.toHaveBeenCalled();
  });

  it('gives its history entry to the sheet that takes its place, and Back closes that one', () => {
    const { navigation, sheet, back } = openSheet();
    const pushState = vi.spyOn(history, 'pushState');
    pushState.mockClear();
    const next = { close: vi.fn(() => navigation.sheetClosed()) };

    navigation.replaceSheet(() => navigation.sheetOpened(next));

    expect(sheet.close).toHaveBeenCalledTimes(1);
    expect(pushState).not.toHaveBeenCalled();
    expect(back).not.toHaveBeenCalled();

    goBack();

    expect(next.close).toHaveBeenCalledTimes(1);
    expect(sheet.close).toHaveBeenCalledTimes(1);
    expect(back).not.toHaveBeenCalled();
  });

  it('leaves no entry when it has replaced another one, and the next one has its own', () => {
    const { navigation, back } = openSheet();
    const next = { close: vi.fn(() => navigation.sheetClosed()) };
    navigation.replaceSheet(() => navigation.sheetOpened(next));

    next.close();

    expect(back).toHaveBeenCalledTimes(1);
    const pushState = vi.spyOn(history, 'pushState');
    pushState.mockClear();
    navigation.sheetOpened(next);
    expect(pushState).toHaveBeenCalledTimes(1);
  });

  it('is only closed when a ratio is sent to its own tab', () => {
    const { store, navigation, sheet, back } = openSheet();

    expect(navigation.send(ratio(6, 4), 'from')).toBe(false);

    expect(store.state.from.ratio).toEqual({ numerator: '6', denominator: '4' });
    expect(location.hash).toBe('#/from');
    expect(sheet.close).toHaveBeenCalledTimes(1);
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('is forgotten after stopping', () => {
    const { sheet } = openSheet();
    stop?.();

    goBack();

    expect(sheet.close).not.toHaveBeenCalled();
  });
});
