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

import { NameIndex } from '../core/interval-names.ts';

/** In ms. The app starts only when the names are there, or when it is clear that they aren't coming. */
const LONGEST_WAIT = 5000;

/** `undefined` if the file can't be loaded: the app also works without names. */
export async function loadNames(url: string): Promise<NameIndex | undefined> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(LONGEST_WAIT) });
    return NameIndex.parse(await response.json());
  } catch {
    return undefined;
  }
}
