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

import { html, type TemplateResult } from 'lit';
import { ref } from 'lit/directives/ref.js';
import '../src/ui/xc-icon.ts';
import '../src/ui/xc-ratio.ts';
import type { XcRatio } from '../src/ui/xc-ratio.ts';
import type { ComponentState } from './component-state.ts';

const ratio = (text: string, lead?: TemplateResult) => {
  const [numerator, denominator] = text.split('/') as [string, string];
  return html`<xc-ratio .value=${{ numerator, denominator }}>${lead}</xc-ratio>`;
};

const bin = html`
  <button
    slot="lead"
    aria-label="Remove from chord"
    style="display: grid; place-items: center; width: 44px; height: 44px"
  >
    <xc-icon name="bin"></xc-icon>
  </button>
`;

async function play(element: Element | undefined): Promise<void> {
  const ratio = element as XcRatio | undefined;
  await ratio?.updateComplete;
  ratio?.shadowRoot!.querySelector('xc-size-button')!.play('together');
}

const DIGITS_16 = '5559060566555523/4503599627370496';
const DIGITS_39 = '147808829414345923316083210206383297601/85070591730234615865843651857942052864';

const states: readonly ComponentState[] = [
  { title: 'Editable', width: 390, template: ratio('5/4') },
  {
    title: 'Playing',
    width: 390,
    template: html`<xc-ratio
      .value=${{ numerator: '5', denominator: '4' }}
      ${ref((ratio) => void play(ratio))}
    ></xc-ratio>`,
  },
  { title: 'In 31-EDO', width: 390, unit: { kind: 'edo', edo: 31 }, template: ratio('3/2') },
  { title: 'With a button of its parent', width: 342, template: ratio('7/4', bin) },
  { title: 'Empty denominator', width: 390, template: ratio('5/') },
  { title: 'Zero', width: 390, template: ratio('0/4') },
  { title: 'Other characters', width: 390, template: ratio('5a/4') },
  { title: 'Over 60 digits', width: 390, template: ratio(`${'9'.repeat(61)}/4`) },
  { title: 'Both wrong', width: 390, template: ratio('0/x') },
  { title: 'Above the octave', width: 390, template: ratio('3/1') },
  { title: 'Below 1/1', width: 390, template: ratio('4/5') },
  { title: 'Too high to play', width: 390, template: ratio('100/1') },
  { title: 'Too low to play', width: 390, template: ratio('1/100') },
  { title: '16 digits', width: 390, template: ratio(DIGITS_16) },
  { title: '39 digits, scrolls inside the box', width: 390, template: ratio(DIGITS_39) },
  { title: '260 px, in 9999-EDO', width: 260, unit: { kind: 'edo', edo: 9999 }, template: ratio('7/2') },
  { title: '259 px', width: 259, template: ratio('531441/524288') },
  { title: '149 px', width: 149, template: ratio('531441/524288') },
  { title: '114 px, in 31-EDO', width: 114, unit: { kind: 'edo', edo: 31 }, template: ratio('5/4') },
  { title: '114 px, long size', width: 114, template: ratio('1000/2027') },
  { title: '114 px, in 2000-EDO', width: 114, unit: { kind: 'edo', edo: 2000 }, template: ratio('3/2') },
  { title: '149 px, wrong', width: 149, template: ratio('0/4') },
  { title: '114 px, wrong', width: 114, template: ratio('5a/4') },
  { title: '149 px, too high to play', width: 149, template: ratio('100/1') },
  { title: '114 px, too high to play', width: 114, unit: { kind: 'edo', edo: 31 }, template: ratio('100/1') },
  { title: 'Phone on its side, keyboard open', width: 321, lowHeight: 155, template: ratio('7/4') },
  { title: 'There in Safari', width: 321, lowHeight: 90, template: ratio('7/4') },
  { title: 'Under 88 px', width: 321, lowHeight: 56, template: ratio('7/4') },
];

export const ratioStates = states.map((state) => ({ ...state, isOnGround: true }));
