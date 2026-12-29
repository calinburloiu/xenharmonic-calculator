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

import { afterEach, describe, expect, it, vi } from 'vitest';
import { DoubleClickGuard } from './double-click.ts';

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('DoubleClickGuard', () => {
  it.each([
    ['ignores a click in the place soon after the first one', 499, 15, 1, 0],
    ['lets one through outside the place', 499, 31, 1, 1],
    ['lets a later one through', 500, 15, 1, 1],
    ['lets a click by the keyboard through, wherever that is', 499, 15, 0, 1],
  ])('%s', (_, delay, x, detail, count) => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
    const guard = new DoubleClickGuard();
    const button = document.createElement('button');
    const onClick = vi.fn();
    button.addEventListener('click', onClick);
    document.body.append(button);
    document.body.addEventListener('click', guard, { capture: true });

    guard.start(new DOMRect(10, 10, 20, 20));
    now.mockReturnValue(1000 + delay);
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail, clientX: x, clientY: 15 }));
    document.body.removeEventListener('click', guard, { capture: true });

    expect(onClick).toHaveBeenCalledTimes(count);
  });

  it('also keeps a link from opening, and a radio button from being chosen', () => {
    const guard = new DoubleClickGuard();
    const radio = Object.assign(document.createElement('input'), { type: 'radio' });
    document.body.append(radio);
    document.body.addEventListener('click', guard, { capture: true });

    guard.start(new DOMRect(10, 10, 20, 20));
    const click = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: 15, clientY: 15 });
    radio.dispatchEvent(click);
    document.body.removeEventListener('click', guard, { capture: true });

    expect(click.defaultPrevented).toBe(true);
    expect(radio.checked).toBe(false);
  });

  it('ignores nothing before the first click', () => {
    const event = new MouseEvent('click', { detail: 1 });
    const stop = vi.spyOn(event, 'stopPropagation');

    new DoubleClickGuard().handleEvent(event);

    expect(stop).not.toHaveBeenCalled();
  });
});
