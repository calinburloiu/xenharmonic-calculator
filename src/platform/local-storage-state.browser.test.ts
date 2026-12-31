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

import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocalStorageState } from './local-storage-state.ts';

const KEY = 'xenharmonic-calculator/state';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('LocalStorageState (SET-1)', () => {
  it('loads what was saved', async () => {
    await new LocalStorageState().save('{"version":1}');

    expect(await new LocalStorageState().load()).toBe('{"version":1}');
    expect(localStorage.getItem(KEY)).toBe('{"version":1}');
  });

  it('loads nothing on first launch', async () => {
    expect(await new LocalStorageState().load()).toBeNull();
  });

  it('saves before it returns, because a page that closes waits for nothing', () => {
    void new LocalStorageState().save('{}');

    expect(localStorage.getItem(KEY)).toBe('{}');
  });

  it('keeps nothing if the browser refuses access', async () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Refused', 'SecurityError');
    });
    const port = new LocalStorageState();

    await expect(port.save('{}')).resolves.toBeUndefined();
    await expect(port.load()).resolves.toBeNull();
  });

  it('goes on if there is no space left', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });

    await expect(new LocalStorageState().save('{}')).resolves.toBeUndefined();
  });
});
