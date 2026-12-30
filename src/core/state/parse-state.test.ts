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

import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { type AppState, INITIAL_STATE } from './app-state.ts';
import { parseState } from './parse-state.ts';

/** Differs from the initial state in every field. */
const STORED: AppState = {
  version: 2,
  tab: 'chord',
  settings: {
    unit: { kind: 'edo', edo: 53 },
    recentEdos: [53, 9999, 1],
    baseNote: { kind: 'frequency', note: 'B♭', octave: 0, a4: 432.5, frequency: 20 },
    playMode: 'together',
  },
  from: { ratio: { numerator: '', denominator: '0' }, nameSearch: 'third' },
  to: {
    kind: 'edo',
    cents: '15.',
    steps: '7',
    edo: 'x',
    ratio: { numerator: '45', denominator: '32' },
    search: { tolerance: 0.1, primes: [3, 37], maximum: 10000, sort: 'closest' },
  },
  operations: {
    first: { numerator: '6', denominator: '5' },
    operation: 'power',
    second: { numerator: '7', denominator: '6' },
    exponent: '−',
    normalize: true,
  },
  chord: {
    ratios: [
      { numerator: '5', denominator: '4' },
      { numerator: '3', denominator: '' },
    ],
  },
};

/** As the app saved it in version 1, before the play mode could be chosen. */
const VERSION_1 =
  '{"version":1,"tab":"chord","settings":{"unit":{"kind":"edo","edo":53},"recentEdos":[53,9999,1],' +
  '"baseNote":{"kind":"note","note":"C","octave":4,"a4":440,"frequency":261.63},"playMode":"together"},' +
  '"from":{"ratio":{"numerator":"","denominator":"0"},"nameSearch":"third"},' +
  '"to":{"kind":"edo","cents":"15.","steps":"7","edo":"x","ratio":{"numerator":"45","denominator":"32"},' +
  '"search":{"tolerance":0.1,"primes":[3,37],"maximum":10000,"sort":"closest"}},' +
  '"operations":{"first":{"numerator":"6","denominator":"5"},"operation":"power",' +
  '"second":{"numerator":"7","denominator":"6"},"exponent":"−"},' +
  '"chord":{"ratios":[{"numerator":"5","denominator":"4"},{"numerator":"3","denominator":""}]}}';

type Fields = Record<string, unknown>;

function valueAt(value: unknown, path: string): unknown {
  return path.split('.').reduce((parent, key) => (parent as Fields)[key], value);
}

/** A copy with another value at the path. Without a value, the field is missing. */
function withValue(state: AppState, path: string, value: unknown): AppState {
  const copy = structuredClone(state);
  const keys = path.split('.');
  const last = keys.pop()!;
  const parent = keys.reduce<unknown>((fields, key) => (fields as Fields)[key], copy) as Fields;
  if (value === undefined) {
    delete parent[last];
  } else {
    parent[last] = value;
  }
  return copy;
}

describe('parseState (SET-1)', () => {
  it('reads a stored state, also with invalid text in it', () => {
    expect(parseState(JSON.stringify(STORED))).toEqual(STORED);
    expect(parseState(JSON.stringify(INITIAL_STATE))).toEqual(INITIAL_STATE);
  });

  it.each([[null], [''], ['{"version":1,'], ['null'], ['5'], ['"text"'], ['[]'], ['{}']])(
    'starts with the initial state for %s',
    (json) => {
      expect(parseState(json)).toEqual(INITIAL_STATE);
    },
  );

  it.each([
    ['tab', 'settings'],
    ['settings', []],
    ['settings.baseNote', 440],
    ['settings.baseNote.kind', 'hz'],
    ['settings.baseNote.note', 'H'],
    ['settings.baseNote.octave', 9],
    ['settings.baseNote.octave', -1],
    ['settings.baseNote.octave', 3.5],
    ['settings.baseNote.a4', 199.9],
    ['settings.baseNote.a4', 1000.1],
    ['settings.baseNote.a4', '440'],
    ['settings.baseNote.frequency', 19.9],
    ['settings.baseNote.frequency', 5000.1],
    ['settings.playMode', true],
    ['from', null],
    ['from.ratio', '3/2'],
    ['from.ratio.numerator', 3],
    ['from.ratio.denominator', null],
    ['from.nameSearch', ['third']],
    ['to', 400],
    ['to.kind', 'steps'],
    ['to.cents', 400],
    ['to.steps', 10],
    ['to.edo', 31],
    ['to.ratio.numerator', {}],
    ['to.search', null],
    ['to.search.tolerance', 0],
    ['to.search.tolerance', 100.1],
    ['to.search.primes', []],
    ['to.search.primes', [4, 41, '2']],
    ['to.search.primes', 5],
    ['to.search.maximum', 1],
    ['to.search.maximum', 10001],
    ['to.search.maximum', 99.5],
    ['to.search.sort', 'size'],
    ['operations', 'power'],
    ['operations.first.denominator', 2],
    ['operations.operation', '+'],
    ['operations.second', []],
    ['operations.exponent', 2],
    ['operations.normalize', 'true'],
    ['operations.normalize', 1],
    ['chord', []],
    ['chord.ratios', { length: 1 }],
  ])('gives %s its initial value instead of %j, and keeps the rest', (path, damaged) => {
    const expected = withValue(STORED, path, valueAt(INITIAL_STATE, path));

    expect(parseState(JSON.stringify(withValue(STORED, path, damaged)))).toEqual(expected);
    expect(parseState(JSON.stringify(withValue(STORED, path, undefined)))).toEqual(expected);
  });

  it.each([[null], ['edo'], [{ kind: 'steps' }], [{ kind: 'edo' }], [{ kind: 'edo', edo: 0 }]])(
    'uses cents if the unit is %j',
    (unit) => {
      const { settings } = parseState(JSON.stringify(withValue(STORED, 'settings.unit', unit)));

      expect(settings).toEqual({ ...STORED.settings, unit: { kind: 'cents' } });
    },
  );

  it.each([
    ['only the valid ones, once', [31, 0, '12', 31, 10000, 5.5, 72, null], [31, 72]],
    ['at most 10', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
    ['the initial ones if none is valid', [0], [12, 31, 72]],
    ['the initial ones if it is not a list', '12', [12, 31, 72]],
  ])('keeps of the recent EDOs %s (UNIT-3)', (_, stored, recentEdos) => {
    const inCents = withValue(STORED, 'settings.unit', { kind: 'cents' });

    expect(parseState(JSON.stringify(withValue(inCents, 'settings.recentEdos', stored))).settings.recentEdos).toEqual(
      recentEdos,
    );
  });

  it('has the unit among the recent EDOs (UNIT-3)', () => {
    const state = parseState(JSON.stringify(withValue(STORED, 'settings.recentEdos', undefined)));

    expect(state.settings).toEqual({ ...STORED.settings, recentEdos: [53, 12, 31, 72] });
  });

  it('keeps the valid primes, once and ascending (TO-4)', () => {
    const state = parseState(JSON.stringify(withValue(STORED, 'to.search.primes', [7, 2, 4, 7])));

    expect(state.to.search.primes).toEqual([2, 7]);
  });

  it('keeps the tolerance and the primes saved when ±15¢ was the default and 31 the last prime (TO-4)', () => {
    const search = { tolerance: 15, primes: [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31], maximum: 128, sort: 'simplest' };

    expect(parseState(JSON.stringify(withValue(STORED, 'to.search', search))).to.search).toEqual(search);
  });

  it('leaves out damaged ratios of the chord, and those over 32 (CHD-1)', () => {
    const third = { numerator: '5', denominator: '4' };
    const parseRatios = (ratios: unknown[]) =>
      parseState(JSON.stringify(withValue(STORED, 'chord.ratios', ratios))).chord.ratios;

    expect(parseRatios([null, third, '3/2', { numerator: '3' }, { numerator: 3, denominator: '2' }])).toEqual([third]);
    expect(parseRatios(Array.from({ length: 33 }, () => third))).toHaveLength(32);
  });

  it('takes the play mode of version 1 as not chosen, and keeps everything else (SND-2)', () => {
    const { settings, ...rest } = withValue(STORED, 'operations.normalize', false);
    const { baseNote } = INITIAL_STATE.settings;

    expect(parseState(VERSION_1)).toEqual({ ...rest, settings: { ...settings, baseNote, playMode: 'oneAtATime' } });
  });

  it.each(['together', 'oneAtATime'] as const)('keeps a play mode chosen after version 1: %s (SND-2)', (playMode) => {
    const { settings } = parseState(VERSION_1);
    const chosen = { ...parseState(VERSION_1), settings: { ...settings, playMode } };

    expect(parseState(JSON.stringify(chosen))).toEqual(chosen);
  });

  it.each([null, [], 'none'])('reads the rest of version 1 if its settings are %j', (settings) => {
    expect(parseState(JSON.stringify({ ...STORED, version: 1, settings }))).toEqual({
      ...STORED,
      settings: INITIAL_STATE.settings,
    });
  });

  it('does not normalize for a state saved before that could be chosen, and keeps everything else (OPS-5)', () => {
    const before = withValue(STORED, 'operations.normalize', undefined);

    expect(parseState(JSON.stringify(before))).toEqual({
      ...before,
      operations: { ...before.operations, normalize: false },
    });
  });

  it('ignores data of a newer version', () => {
    expect(parseState(JSON.stringify({ ...STORED, version: 3 }))).toEqual(INITIAL_STATE);
  });

  it.each([[undefined], ['1'], [0]])('reads the rest if the version is %j', (version) => {
    expect(parseState(JSON.stringify({ ...STORED, version }))).toEqual(STORED);
  });

  it('leaves out unknown fields', () => {
    expect(parseState(JSON.stringify({ ...STORED, theme: 'dark' }))).toEqual(STORED);
  });

  it('never fails, and gives a state that is read back unchanged', async () => {
    const paths = [
      ...['version', 'tab', 'settings', 'settings.unit', 'settings.unit.edo', 'settings.recentEdos'],
      ...['settings.baseNote', 'settings.baseNote.a4', 'from', 'from.ratio', 'to', 'to.search', 'to.search.primes'],
      ...['to.search.tolerance', 'operations', 'operations.exponent', 'chord', 'chord.ratios'],
    ];
    await fc.assert(
      fc.property(fc.constantFrom(...paths), fc.jsonValue(), (path, value) => {
        const state = parseState(JSON.stringify(withValue(STORED, path, value)));

        expect(parseState(JSON.stringify(state))).toEqual(state);
      }),
    );
    await fc.assert(
      fc.property(fc.oneof(fc.string(), fc.json()), (json) => {
        parseState(json);
      }),
    );
  });
});
