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
import { provideContexts } from '../../tests/support/contexts.ts';
import { centsOf } from '../core/interval-size.ts';
import { ratio } from '../core/ratio.ts';
import type { XcRuler } from './xc-ruler.ts';
import './xc-ruler.ts';

afterEach(() => document.body.replaceChildren());

const CENTS_PER_PX = 4;

/** In cents, 300 px wide unless told otherwise. */
async function show(properties: Partial<XcRuler>, width = 1200 / CENTS_PER_PX) {
  const parent = document.createElement('div');
  parent.style.width = `${width}px`;
  const contexts = provideContexts(parent);
  const ruler = Object.assign(document.createElement('xc-ruler'), properties);
  document.body.append(parent);
  parent.append(ruler);
  await settle();
  return { ...contexts, parent, ruler };
}

/** The ruler learns its width before the next frame is painted. */
const settle = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));

/** The ruler is hidden from screen readers, so there are no roles to look for. All positions are in px. */
function partsOf(ruler: XcRuler) {
  const root = ruler.shadowRoot!;
  const { x: start, width } = ruler.getBoundingClientRect();
  const { x: min, width: range } = root.querySelector('svg')!.viewBox.baseVal;
  const marks = [...root.querySelectorAll('path')].flatMap((path) =>
    [...path.getAttribute('d')!.matchAll(/M(\S+) \S+V/g)].map(([, x]) => ((Number(x) - min) / range) * width),
  );
  const needle = root.querySelector('.needle');
  const box = needle?.getBoundingClientRect();
  return {
    marks: marks.sort((a, b) => a - b),
    needle: box && box.x + box.width / 2 - start,
    arrow: needle && arrowOf(needle),
  };
}

function arrowOf(needle: Element): 'left' | 'right' | 'none' {
  const { content, borderLeftColor } = getComputedStyle(needle, '::after');
  if (content === 'none') {
    return 'none';
  }
  return borderLeftColor === 'rgba(0, 0, 0, 0)' ? 'left' : 'right'; // a triangle points away from its coloured border
}

function expectClose(actual: readonly number[], expected: readonly number[]): void {
  expect(actual.map((x) => x.toFixed(1))).toEqual(expected.map((x) => x.toFixed(1)));
}

describe('xc-ruler (RAT-1)', () => {
  it.each([
    [1, 1, 0],
    [5, 4, 96.6],
    [3, 2, 175.5],
    [2, 1, 300],
  ])('has the needle of %i/%i on a log2 scale', async (numerator, denominator, position) => {
    const { ruler } = await show({ cents: centsOf(ratio(numerator, denominator)) });

    expect(partsOf(ruler).needle).toBeCloseTo(position, 0);
    expect(partsOf(ruler).arrow).toBe('none');
  });

  it.each([
    [3, 1, 300, 'right'],
    [4, 5, 0, 'left'],
  ])('keeps the needle of %i/%i at the end, with an arrowhead', async (numerator, denominator, position, arrow) => {
    const { ruler } = await show({ cents: centsOf(ratio(numerator, denominator)) });

    expect(partsOf(ruler).needle).toBeCloseTo(position, 0);
    expect(partsOf(ruler).arrow).toBe(arrow);
  });

  it('has no needle without a size', async () => {
    const { ruler } = await show({});

    expect(partsOf(ruler).needle).toBeUndefined();
    expect(partsOf(ruler).marks.length).toBeGreaterThan(2);
  });

  it('has marks at the harmonics 8 to 16 in cents', async () => {
    const { ruler } = await show({ cents: centsOf(ratio(5, 4)) });

    const { marks, needle } = partsOf(ruler);
    expectClose(marks, [0, 50.98, 96.58, 137.83, 175.49, 210.13, 242.21, 272.07, 300]);
    expect(needle).toBeCloseTo(marks[2]!, 0); // the 10th
  });

  it('has marks at the steps of an EDO, also after a change of the unit', async () => {
    const { ruler, chooseUnit } = await show({ cents: 400 });

    chooseUnit({ kind: 'edo', edo: 12 });
    await ruler.updateComplete;

    const { marks, needle } = partsOf(ruler);
    expectClose(
      marks,
      Array.from({ length: 13 }, (_, step) => step * 25),
    );
    expect(needle).toBeCloseTo(marks[4]!, 0);
  });

  it('has only its ends in an EDO whose steps would be less than 4 px apart, at every width', async () => {
    const { ruler, parent, chooseUnit } = await show({ cents: 400 }, 124);
    chooseUnit({ kind: 'edo', edo: 31 });
    await ruler.updateComplete;
    expect(partsOf(ruler).marks).toHaveLength(32);

    parent.style.width = '123px';
    await settle();
    expectClose(partsOf(ruler).marks, [0, 123]);

    parent.style.width = '200px';
    await settle();
    expect(partsOf(ruler).marks).toHaveLength(32);
  });

  it('has only its ends in 1-EDO', async () => {
    const { ruler, chooseUnit } = await show({ cents: 400 });
    chooseUnit({ kind: 'edo', edo: 1 });
    await ruler.updateComplete;

    expectClose(partsOf(ruler).marks, [0, 300]);
  });

  it('is hidden from screen readers', async () => {
    const { ruler } = await show({ cents: 400 });

    expect([...ruler.shadowRoot!.children].filter((child) => !child.matches('[aria-hidden="true"], style'))).toEqual(
      [],
    );
  });
});

describe('xc-ruler with a tolerance (TO-2)', () => {
  it.each([
    [-15, 0],
    [-13.7, 13],
    [0, 150],
    [15, 300],
    [15.0000000001, 300], // the search allows for rounding
  ])('shows an error of %f¢ between the two ends', async (error, position) => {
    const { ruler } = await show({ error, tolerance: 15 });

    expect(partsOf(ruler).needle).toBeCloseTo(position, 0);
    expect(partsOf(ruler).arrow).toBe('none');
  });

  it('has a mark only at the ends and at 0, in every unit', async () => {
    const { ruler, chooseUnit } = await show({ error: 2, tolerance: 15 });
    expectClose(partsOf(ruler).marks, [0, 150, 300]);

    chooseUnit({ kind: 'edo', edo: 12 });
    await ruler.updateComplete;

    expectClose(partsOf(ruler).marks, [0, 150, 300]);
  });
});
