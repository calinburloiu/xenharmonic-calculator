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

import { SEARCH_PRIMES, type SearchSettings } from '../approximation.ts';
import type { RatioText } from '../input.ts';
import {
  A4_RANGE,
  BASE_FREQUENCY_RANGE,
  MAX_CHORD_RATIOS,
  MAX_EDO,
  MAX_RECENT_EDOS,
  OCTAVE_RANGE,
  type Range,
  SEARCH_MAXIMUM_RANGE,
  TOLERANCE_RANGE,
} from '../limits.ts';
import { type BaseNote, NOTE_NAMES } from '../notes.ts';
import { type AppState, INITIAL_STATE, type Settings, useEdo } from './app-state.ts';

type Fields = Readonly<Record<string, unknown>>;

/** Reads what was stored. Never throws: whatever is missing or damaged gets its initial value. */
export function parseState(json: string | null): AppState {
  const stored = fromVersion1(fieldsOf(parseJson(json)));
  const { version } = INITIAL_STATE;
  if (typeof stored.version === 'number' && stored.version > version) {
    return INITIAL_STATE;
  }
  return {
    version,
    tab: oneOf(['from', 'to', 'operations', 'chord'], stored.tab, INITIAL_STATE.tab),
    settings: parseSettings(fieldsOf(stored.settings), INITIAL_STATE.settings),
    from: parseFrom(fieldsOf(stored.from), INITIAL_STATE.from),
    to: parseTo(fieldsOf(stored.to), INITIAL_STATE.to),
    operations: parseOperations(fieldsOf(stored.operations), INITIAL_STATE.operations),
    chord: { ratios: parseChordRatios(fieldsOf(stored.chord).ratios) },
  };
}

/** Version 1 saved a play mode although nobody could choose it, so it counts as missing. Leaves other versions alone. */
function fromVersion1(stored: Fields): Fields {
  return stored.version === 1
    ? { ...stored, version: 2, settings: { ...fieldsOf(stored.settings), playMode: undefined } }
    : stored;
}

function parseSettings(stored: Fields, initial: Settings): Settings {
  const settings: Settings = {
    unit: { kind: 'cents' },
    recentEdos: parseRecentEdos(stored.recentEdos, initial.recentEdos),
    baseNote: parseBaseNote(fieldsOf(stored.baseNote), initial.baseNote),
    playMode: oneOf(['together', 'oneAtATime'], stored.playMode, initial.playMode),
  };
  const unit = fieldsOf(stored.unit);
  return unit.kind === 'edo' && isEdo(unit.edo) ? useEdo(settings, unit.edo) : settings;
}

function parseRecentEdos(stored: unknown, initial: readonly number[]): readonly number[] {
  const edos = [...new Set(itemsOf(stored).filter(isEdo))].slice(0, MAX_RECENT_EDOS);
  return edos.length > 0 ? edos : initial;
}

function parseBaseNote(stored: Fields, initial: BaseNote): BaseNote {
  return {
    kind: oneOf(['note', 'frequency'], stored.kind, initial.kind),
    note: oneOf(NOTE_NAMES, stored.note, initial.note),
    octave: integerIn(OCTAVE_RANGE, stored.octave, initial.octave),
    a4: numberIn(A4_RANGE, stored.a4, initial.a4),
    frequency: numberIn(BASE_FREQUENCY_RANGE, stored.frequency, initial.frequency),
  };
}

function parseFrom(stored: Fields, initial: AppState['from']): AppState['from'] {
  return {
    ratio: parseRatio(fieldsOf(stored.ratio), initial.ratio),
    nameSearch: textOf(stored.nameSearch, initial.nameSearch),
  };
}

function parseTo(stored: Fields, initial: AppState['to']): AppState['to'] {
  return {
    kind: oneOf(['cents', 'edo', 'ratio'], stored.kind, initial.kind),
    cents: textOf(stored.cents, initial.cents),
    steps: textOf(stored.steps, initial.steps),
    edo: textOf(stored.edo, initial.edo),
    ratio: parseRatio(fieldsOf(stored.ratio), initial.ratio),
    search: parseSearch(fieldsOf(stored.search), initial.search),
  };
}

function parseSearch(stored: Fields, initial: SearchSettings): SearchSettings {
  const storedPrimes = itemsOf(stored.primes);
  const primes = SEARCH_PRIMES.filter((prime) => storedPrimes.includes(prime));
  return {
    tolerance: numberIn(TOLERANCE_RANGE, stored.tolerance, initial.tolerance),
    primes: primes.length > 0 ? primes : initial.primes,
    maximum: integerIn(SEARCH_MAXIMUM_RANGE, stored.maximum, initial.maximum),
    sort: oneOf(['simplest', 'closest'], stored.sort, initial.sort),
  };
}

function parseOperations(stored: Fields, initial: AppState['operations']): AppState['operations'] {
  return {
    first: parseRatio(fieldsOf(stored.first), initial.first),
    operation: oneOf(['multiply', 'divide', 'power'], stored.operation, initial.operation),
    second: parseRatio(fieldsOf(stored.second), initial.second),
    exponent: textOf(stored.exponent, initial.exponent),
    normalize: booleanOf(stored.normalize, initial.normalize),
  };
}

/** Initially there are none, so damaged ratios are left out. */
function parseChordRatios(stored: unknown): readonly RatioText[] {
  return itemsOf(stored)
    .map(fieldsOf)
    .flatMap(({ numerator, denominator }) =>
      typeof numerator === 'string' && typeof denominator === 'string' ? [{ numerator, denominator }] : [],
    )
    .slice(0, MAX_CHORD_RATIOS);
}

function parseRatio(stored: Fields, initial: RatioText): RatioText {
  return {
    numerator: textOf(stored.numerator, initial.numerator),
    denominator: textOf(stored.denominator, initial.denominator),
  };
}

function parseJson(json: string | null): unknown {
  try {
    return json === null ? null : JSON.parse(json);
  } catch {
    return null;
  }
}

function fieldsOf(stored: unknown): Fields {
  return typeof stored === 'object' && stored !== null ? (stored as Fields) : {};
}

function itemsOf(stored: unknown): readonly unknown[] {
  return Array.isArray(stored) ? stored : [];
}

function textOf(stored: unknown, initial: string): string {
  return typeof stored === 'string' ? stored : initial;
}

function booleanOf(stored: unknown, initial: boolean): boolean {
  return typeof stored === 'boolean' ? stored : initial;
}

function oneOf<T extends string>(options: readonly T[], stored: unknown, initial: T): T {
  return options.find((option) => option === stored) ?? initial;
}

function numberIn({ min, max }: Range, stored: unknown, initial: number): number {
  return typeof stored === 'number' && stored >= min && stored <= max ? stored : initial;
}

function integerIn(range: Range, stored: unknown, initial: number): number {
  return Number.isInteger(stored) ? numberIn(range, stored, initial) : initial;
}

function isEdo(stored: unknown): stored is number {
  return typeof stored === 'number' && Number.isInteger(stored) && stored >= 1 && stored <= MAX_EDO;
}
