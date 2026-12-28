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

import { describe, expect, it } from 'vitest';
import { isKeyboardInUse } from './last-input.ts';

const input = (type: string) => document.body.dispatchEvent(new Event(type, { bubbles: true }));

describe('isKeyboardInUse', () => {
  it('tells whether a key was pressed after the last tap', () => {
    input('keydown');
    expect(isKeyboardInUse()).toBe(true);

    input('pointerdown');
    expect(isKeyboardInUse()).toBe(false);

    input('keydown');
    expect(isKeyboardInUse()).toBe(true);
  });

  it('notices also what a component keeps for itself', () => {
    input('pointerdown');
    document.body.addEventListener('keydown', (event) => event.stopPropagation(), { once: true });

    input('keydown');

    expect(isKeyboardInUse()).toBe(true);
  });
});
