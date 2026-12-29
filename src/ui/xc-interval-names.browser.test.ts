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
import { page } from 'vitest/browser';
import { provideContexts } from '../../tests/support/contexts.ts';
import { ratio } from '../core/ratio.ts';
import type { Services } from './contexts.ts';
import './xc-interval-names.ts';

// The names in these tests are invented: the real ones have another license than the code

afterEach(() => document.body.replaceChildren());

async function show(text: string, services: Partial<Services> = {}) {
  const [numerator, denominator] = text.split('/').map(BigInt) as [bigint, bigint];
  const parent = document.createElement('div');
  provideContexts(parent, services);
  const element = Object.assign(document.createElement('xc-interval-names'), { ratio: ratio(numerator, denominator) });
  parent.append(element);
  document.body.append(parent);
  await element.updateComplete;
  const textsOf = (selector: string) =>
    [...element.shadowRoot!.querySelectorAll(selector)].map((it) => it.textContent.trim());
  return { names: textsOf('li'), lines: textsOf('p'), links: textsOf('a') };
}

const NO_NAME = 'No name in the Xenharmonic Wiki’s gallery.';

describe('xc-interval-names (FROM-3)', () => {
  it('shows all names in the order of the wiki, under a heading (NAME-2)', async () => {
    const { names, lines } = await show('5/4');

    await expect.element(page.getByRole('heading', { name: 'Names', level: 2 })).toBeInTheDocument();
    expect(names).toEqual(['red step', 'narrow green step', 'first leap of the cat']);
    expect(lines).toEqual([]);
  });

  it('shows the names of the reduced ratio (NAME-3)', async () => {
    const { names, lines, links } = await show('6/4');

    expect(names).toEqual(['wide green step', 'blue leap']);
    expect(lines).toEqual([]);
    expect(links).toEqual(['3/2 on the Xenharmonic Wiki']);
  });

  it('links to the page of the interval, outside of the app (NAME-4)', async () => {
    await show('10/8');

    const link = page.getByRole('link', { name: '5/4 on the Xenharmonic Wiki', exact: true });
    await expect.element(link).toHaveAttribute('href', 'https://en.xen.wiki/w/5/4');
    await expect.element(link).toHaveAttribute('target', '_blank');
    await expect.element(link).toHaveAttribute('rel', 'noreferrer');
  });

  it('has no link if the wiki has no page (NAME-4)', async () => {
    const { names, links } = await show('4/3');

    expect(names).toEqual(['blue step']);
    expect(links).toEqual([]);
  });

  it.each([
    ['27/8', 'An octave above 27/16:', '27/16'],
    ['27/4', '2 octaves above 27/16:', '27/16'],
    ['4/5', '5/4, going down:', '5/4'],
    ['8/27', '27/16 and an octave, going down:', '27/16'],
    ['4/27', '27/16 and 2 octaves, going down:', '27/16'],
  ])('says that the names of %s are of another octave or direction: "%s" (NAME-6)', async (text, line, interval) => {
    const { names, lines, links } = await show(text);

    expect(lines).toEqual([line]);
    expect(names).toEqual((await show(interval)).names);
    expect(links).toEqual([`${interval} on the Xenharmonic Wiki`]);
  });

  it.each([
    ['7/4', []],
    ['102/41', []], // an octave above 51/41, which has no names
    ['51/41', ['51/41 on the Xenharmonic Wiki']],
    ['41/51', ['51/41 on the Xenharmonic Wiki']],
  ])('says that %s has no name, and still links to a page', async (text, expected) => {
    const { names, lines, links } = await show(text);

    await expect.element(page.getByRole('heading', { name: 'Names' })).toBeInTheDocument();
    expect(names).toEqual([]);
    expect(page.getByRole('list').elements()).toEqual([]);
    expect(lines).toEqual([NO_NAME]);
    expect(links).toEqual(expected);
  });

  it('says that the names could not be loaded', async () => {
    const { names, lines, links } = await show('5/4', { names: undefined });

    await expect.element(page.getByRole('heading', { name: 'Names' })).toBeInTheDocument();
    expect(names).toEqual([]);
    expect(lines).toEqual(['The interval names could not be loaded. Open the app again to retry.']);
    expect(links).toEqual([]);
  });
});
