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
import { ratio } from '../core/ratio.ts';
import { loadNames } from './load-names.ts';

const urlOf = (content: string): string => `data:application/json,${encodeURIComponent(content)}`;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('loading the names file', () => {
  it('gives the index of the names', async () => {
    const names = await loadNames(urlOf('{"intervals":[["3/2",true,["invented"]]]}'));

    expect(names?.lookUp(ratio(3, 2))?.interval.names).toEqual(['invented']);
  });

  it.each([
    ['cannot be fetched', 'data:'],
    ['is not JSON', urlOf('<!doctype html>')],
    ['has another shape', urlOf('{}')],
  ])('gives nothing if the file %s', async (_, url) => {
    expect(await loadNames(url)).toBeUndefined();
  });

  it('gives up after 5 seconds, because the app waits for the names', async () => {
    const timeout = new AbortController();
    const timeoutOf = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout.signal);
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      (_, init) =>
        new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('Too late')))),
    );

    const names = loadNames('names.json');
    timeout.abort();

    expect(await names).toBeUndefined();
    expect(timeoutOf).toHaveBeenCalledWith(5000);
  });
});
