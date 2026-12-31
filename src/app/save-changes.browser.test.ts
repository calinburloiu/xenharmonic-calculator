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

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_STATE, type TabId } from '../core/state/app-state.ts';
import type { StatePort } from '../platform/ports.ts';
import { saveChanges } from './save-changes.ts';
import { Store } from './store.ts';

function setUp() {
  const store = new Store(INITIAL_STATE);
  const save = vi.fn<StatePort['save']>(() => Promise.resolve());
  saveChanges(store, { load: () => Promise.resolve(null), save });
  return {
    save,
    open: (tab: TabId) => store.update((state) => ({ ...state, tab })),
    savedTabs: () => save.mock.calls.map(([json]) => (JSON.parse(json) as { tab: TabId }).tab),
  };
}

function setVisibility(visibility: DocumentVisibilityState): void {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(visibility);
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('saveChanges (SET-1)', () => {
  it('saves the whole state 300 ms after the last change, once', () => {
    const { save, open } = setUp();

    open('to');
    vi.advanceTimersByTime(299);
    open('chord');
    vi.advanceTimersByTime(299);
    expect(save).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(save.mock.calls).toEqual([[JSON.stringify({ ...INITIAL_STATE, tab: 'chord' })]]);
  });

  it('saves again after another change', () => {
    const { open, savedTabs } = setUp();

    open('to');
    vi.advanceTimersByTime(300);
    open('chord');
    vi.advanceTimersByTime(300);

    expect(savedTabs()).toEqual(['to', 'chord']);
  });

  it.each([
    ['is hidden', () => setVisibility('hidden')],
    ['is closed', () => window.dispatchEvent(new PageTransitionEvent('pagehide'))],
  ])('saves a change at once when the page %s, and not again', (_, leave) => {
    const { open, savedTabs } = setUp();

    open('to');
    leave();
    expect(savedTabs()).toEqual(['to']);

    leave();
    vi.advanceTimersByTime(300);
    expect(savedTabs()).toEqual(['to']);
  });

  it('saves nothing without a change', () => {
    const { save } = setUp();

    setVisibility('hidden');
    vi.advanceTimersByTime(300);

    expect(save).not.toHaveBeenCalled();
  });

  it('waits as usual when the page is shown again', () => {
    const { save, open } = setUp();

    open('to');
    setVisibility('visible');

    expect(save).not.toHaveBeenCalled();
  });
});
