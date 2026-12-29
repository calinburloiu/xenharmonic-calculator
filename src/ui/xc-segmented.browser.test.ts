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

import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import './xc-segmented.ts';
import type { XcSegmentedChange } from './xc-segmented.ts';

afterEach(() => document.body.replaceChildren());

const OPTIONS = [
  { value: 'a', label: 'First', content: '1' },
  { value: 'b', label: 'Second', content: '2' },
  { value: 'c', label: 'Third', content: '3' },
];

/** Its parent accepts every change. */
async function show(value: string) {
  const segmented = Object.assign(document.createElement('xc-segmented'), { options: OPTIONS, value, label: 'Rank' });
  const values: string[] = [];
  segmented.addEventListener('xc-change', (event) => {
    segmented.value = (event as XcSegmentedChange).detail.value;
    values.push(segmented.value);
  });
  document.body.append(segmented);
  await segmented.updateComplete;
  return { segmented, values };
}

const radio = (name: string) => page.getByRole('radio', { name, exact: true });

describe('xc-segmented', () => {
  it('is a radio group with one option checked', async () => {
    await show('b');

    await expect.element(page.getByRole('radiogroup', { name: 'Rank' })).toBeVisible();
    await expect.element(radio('First')).not.toBeChecked();
    await expect.element(radio('Second')).toBeChecked();
    await expect.element(radio('Third')).not.toBeChecked();
  });

  it('asks for the option that is tapped', async () => {
    const { values } = await show('b');

    (radio('Third').element() as HTMLElement).click();

    expect(values).toEqual(['c']);
    await expect.element(radio('Third')).toBeChecked();
    await expect.element(radio('Second')).not.toBeChecked();
  });

  it('follows its value', async () => {
    const { segmented, values } = await show('b');

    segmented.value = 'a';

    await expect.element(radio('First')).toBeChecked();
    expect(values).toEqual([]);
  });

  it('chooses with the arrow keys, and scrolls to the whole button with its focus ring (GEN-1)', async () => {
    const { segmented, values } = await show('a');
    const scroller = document.createElement('div');
    scroller.style.cssText = 'height: 70px; overflow: auto; padding: 10px'; // the second button is partly visible
    document.body.append(scroller);
    scroller.append(segmented);
    (radio('First').element() as HTMLElement).focus();

    await userEvent.keyboard('{ArrowDown}');

    expect(values).toEqual(['b']);
    const lowerEdge = scroller.getBoundingClientRect().bottom;
    await expect
      .poll(() => radio('Second').element().getBoundingClientRect().bottom + 5)
      .toBeLessThanOrEqual(lowerEdge);
  });
});
