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

import { build } from 'vite';
import { expect, it, vi } from 'vitest';
import config from '../vite.config.ts';

vi.mock(import('./licenses.ts'), async (original) => ({
  ...(await original()),
  LIBRARIES: [{ name: 'without-text' }],
}));

it('a build that fails for a missing license text says so, and not that the library is no longer shipped', async () => {
  // All plugins, because Vite tells the one for the licenses about the error if it is alone
  const { plugins = [] } = config({ command: 'build', mode: 'native' });

  await expect(
    build({
      configFile: false,
      logLevel: 'silent',
      plugins,
      build: { write: false, rolldownOptions: { input: 'virtual:licenses' } },
    }),
  ).rejects.toThrow('No license text for without-text');
});
