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

import { DEFAULT_SEARCH, type SearchSettings } from '../approximation.ts';
import type { RatioText } from '../input.ts';
import { canBeInput, MAX_CHORD_RATIOS, MAX_RECENT_EDOS } from '../limits.ts';
import type { BaseNote } from '../notes.ts';
import type { Ratio } from '../ratio.ts';

export type TabId = 'from' | 'to' | 'operations' | 'chord';
export type SizeUnit = { readonly kind: 'cents' } | { readonly kind: 'edo'; readonly edo: number };

export interface Settings {
  readonly unit: SizeUnit;
  /** The most recent one first. An EDO that is the unit is always the first. */
  readonly recentEdos: readonly number[];
  readonly baseNote: BaseNote;
  readonly playMode: 'together' | 'oneAtATime';
}

/** What is kept between launches, as JSON. What the user types stays text, because invalid input stays visible. */
export interface AppState {
  readonly version: 2;
  readonly tab: TabId;
  readonly settings: Settings;
  readonly from: { readonly ratio: RatioText; readonly nameSearch: string };
  readonly to: {
    /** The kind of input in use. The others keep their content. */
    readonly kind: 'cents' | 'edo' | 'ratio';
    readonly cents: string;
    readonly steps: string;
    readonly edo: string;
    readonly ratio: RatioText;
    /** Always valid. */
    readonly search: SearchSettings;
  };
  readonly operations: {
    readonly first: RatioText;
    readonly operation: 'multiply' | 'divide' | 'power';
    readonly second: RatioText;
    readonly exponent: string;
    /** Whether the result is brought inside an octave. */
    readonly normalize: boolean;
  };
  readonly chord: { readonly ratios: readonly RatioText[] };
}

/** On first launch. */
export const INITIAL_STATE: AppState = {
  version: 2,
  tab: 'from',
  settings: {
    unit: { kind: 'cents' },
    recentEdos: [12, 31, 72],
    baseNote: { kind: 'note', note: 'C', octave: 4, a4: 440, frequency: 261.63 },
    playMode: 'oneAtATime',
  },
  from: { ratio: { numerator: '3', denominator: '2' }, nameSearch: '' },
  to: {
    kind: 'cents',
    cents: '400',
    steps: '10',
    edo: '31',
    ratio: { numerator: '729', denominator: '512' },
    search: DEFAULT_SEARCH,
  },
  operations: {
    first: { numerator: '3', denominator: '2' },
    operation: 'multiply',
    second: { numerator: '5', denominator: '4' },
    exponent: '2',
    normalize: false,
  },
  chord: { ratios: [] },
};

/** Puts the ratio into the tab and opens it. The ratio must pass `canBeInput`, and a chord takes at most 32. */
export function sendTo(state: AppState, target: TabId, ratio: Ratio): AppState {
  if (!canBeInput(ratio)) {
    throw new RangeError('The ratio is too long to be sent to a tab');
  }
  const text: RatioText = { numerator: `${ratio.numerator}`, denominator: `${ratio.denominator}` };
  switch (target) {
    case 'from':
      return { ...state, tab: target, from: { ...state.from, ratio: text } };
    case 'to':
      return { ...state, tab: target, to: { ...state.to, kind: 'ratio', ratio: text } };
    case 'operations':
      return { ...state, tab: target, operations: { ...state.operations, first: text } };
    case 'chord':
      if (state.chord.ratios.length >= MAX_CHORD_RATIOS) {
        throw new RangeError(`The chord already has ${MAX_CHORD_RATIOS} ratios`);
      }
      return { ...state, tab: target, chord: { ratios: [...state.chord.ratios, text] } };
  }
}

/** Makes the EDO the interval size unit, and the most recent one. */
export function useEdo(settings: Settings, edo: number): Settings {
  const others = settings.recentEdos.filter((recent) => recent !== edo);
  return { ...settings, unit: { kind: 'edo', edo }, recentEdos: [edo, ...others].slice(0, MAX_RECENT_EDOS) };
}
