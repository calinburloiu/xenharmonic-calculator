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

import { expect, it } from 'vitest';
import { page } from 'vitest/browser';
import './xc-app.ts';

it('shows the name of the app', async () => {
  document.body.append(document.createElement('xc-app'));

  await expect.element(page.getByRole('heading', { name: 'Xenharmonic Calculator' })).toBeVisible();
});
