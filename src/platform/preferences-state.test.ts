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

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PreferencesState } from './preferences-state.ts';

const KEY = 'xenharmonic-calculator/state';

const { stored, Preferences } = vi.hoisted(() => {
  const stored = new Map<string, string>();
  const Preferences = {
    get: vi.fn(({ key }: { key: string }) => Promise.resolve({ value: stored.get(key) ?? null })),
    set: vi.fn(({ key, value }: { key: string; value: string }) => {
      stored.set(key, value);
      return Promise.resolve();
    }),
  };
  return { stored, Preferences };
});
vi.mock('@capacitor/preferences', () => ({ Preferences }));

beforeEach(() => {
  stored.clear();
});

describe('PreferencesState (SET-1)', () => {
  it('loads what was saved', async () => {
    await new PreferencesState().save('{"version":1}');

    expect(await new PreferencesState().load()).toBe('{"version":1}');
    expect(stored).toEqual(new Map([[KEY, '{"version":1}']]));
  });

  it('loads nothing on first launch', async () => {
    expect(await new PreferencesState().load()).toBeNull();
  });

  it('calls the plugin before it returns, because an app that goes to the background may be ended', () => {
    void new PreferencesState().save('{}');

    expect(stored.get(KEY)).toBe('{}');
  });

  it('keeps nothing if the plugin fails', async () => {
    Preferences.get.mockRejectedValueOnce(new Error('Failed'));
    Preferences.set.mockRejectedValueOnce(new Error('Failed'));
    const port = new PreferencesState();

    await expect(port.save('{}')).resolves.toBeUndefined();
    await expect(port.load()).resolves.toBeNull();
  });
});
