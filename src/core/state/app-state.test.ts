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
import { ratio } from '../ratio.ts';
import { type AppState, INITIAL_STATE, sendTo, useEdo } from './app-state.ts';

const SENT = { numerator: '6', denominator: '4' };

// Written out, because the other tests compare with INITIAL_STATE itself.
describe('INITIAL_STATE', () => {
  it('has the first-launch values of the UX documents', () => {
    expect(INITIAL_STATE).toEqual({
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
        search: { tolerance: 16, primes: [2, 3, 5, 7, 11, 13], maximum: 128, sort: 'simplest' },
      },
      operations: {
        first: { numerator: '3', denominator: '2' },
        operation: 'multiply',
        second: { numerator: '5', denominator: '4' },
        exponent: '2',
        normalize: false,
      },
      chord: { ratios: [] },
    });
  });
});

describe('sendTo (RAT-7)', () => {
  it('replaces the ratio in From Ratio', () => {
    const state: AppState = { ...INITIAL_STATE, tab: 'chord', from: { ...INITIAL_STATE.from, nameSearch: 'third' } };

    expect(sendTo(state, 'from', ratio(6, 4))).toEqual({
      ...state,
      tab: 'from',
      from: { ratio: SENT, nameSearch: 'third' },
    });
  });

  it('switches To Ratio to a ratio, and keeps the other kinds of input', () => {
    expect(sendTo(INITIAL_STATE, 'to', ratio(6, 4))).toEqual({
      ...INITIAL_STATE,
      tab: 'to',
      to: { ...INITIAL_STATE.to, kind: 'ratio', ratio: SENT },
    });
  });

  it('replaces the first ratio in Operations, also when sent from there', () => {
    const state: AppState = { ...INITIAL_STATE, tab: 'operations' };

    expect(sendTo(state, 'operations', ratio(6, 4))).toEqual({
      ...state,
      operations: { ...state.operations, first: SENT },
    });
  });

  it('adds the ratio at the end of the chord', () => {
    const third = { numerator: '5', denominator: '4' };
    const state: AppState = { ...INITIAL_STATE, chord: { ratios: [third] } };

    expect(sendTo(state, 'chord', ratio(6, 4))).toEqual({ ...state, tab: 'chord', chord: { ratios: [third, SENT] } });
  });

  it('sends every digit of a long number', () => {
    const longest = '9'.repeat(60);

    expect(sendTo(INITIAL_STATE, 'from', ratio(BigInt(longest), 1)).from.ratio.numerator).toBe(longest);
  });

  it('fails if the ratio is too long to be an input (RAT-10)', () => {
    expect(() => sendTo(INITIAL_STATE, 'from', ratio(10n ** 60n, 1))).toThrow(RangeError);
  });

  it('fails if the chord has 32 ratios already (CHD-1)', () => {
    const chordOf = (count: number): AppState => ({
      ...INITIAL_STATE,
      chord: { ratios: Array.from({ length: count }, () => SENT) },
    });

    expect(sendTo(chordOf(31), 'chord', ratio(6, 4)).chord.ratios).toHaveLength(32);
    expect(() => sendTo(chordOf(32), 'chord', ratio(6, 4))).toThrow(RangeError);
    expect(sendTo(chordOf(32), 'from', ratio(6, 4)).tab).toBe('from');
  });
});

describe('useEdo (UNIT-3)', () => {
  const settingsWith = (recentEdos: readonly number[]) => ({ ...INITIAL_STATE.settings, recentEdos });

  it('makes the EDO the unit and the most recent one', () => {
    expect(useEdo(settingsWith([12, 31, 72]), 53)).toEqual({
      ...INITIAL_STATE.settings,
      unit: { kind: 'edo', edo: 53 },
      recentEdos: [53, 12, 31, 72],
    });
  });

  it('lists an EDO once', () => {
    expect(useEdo(settingsWith([12, 31, 72]), 72).recentEdos).toEqual([72, 12, 31]);
  });

  it('replaces the least recently used one by an eleventh', () => {
    const ten = settingsWith([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);

    expect(useEdo(ten, 11).recentEdos).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
    expect(useEdo(ten, 1).recentEdos).toEqual([1, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  });
});
