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

import { reduce, UNISON, type Ratio } from './ratio.ts';

/** The notes of a chord as whole numbers, "4:5:6". */
export interface ChordRatio {
  /** Ascending, each one once, with no common divisor. */
  readonly terms: readonly bigint[];
  /** The term that stands for 1/1. */
  readonly rootIndex: number;
}

/** Of the ratios and 1/1, which is always in the chord. */
export function chordRatioOf(ratios: readonly Ratio[]): ChordRatio {
  const notes = [UNISON, ...ratios.map(reduce)];
  const root = notes.map(({ denominator }) => denominator).reduce(leastCommonMultiple);
  // They have no common divisor, because the ratios are reduced and 1/1 is one of them
  const terms = notes.map(({ numerator, denominator }) => (root / denominator) * numerator);
  const ascending = [...new Set(terms)].sort((a, b) => (a < b ? -1 : 1));
  return { terms: ascending, rootIndex: ascending.indexOf(root) };
}

/** The position of the term that stands for a ratio of the chord. */
export function termIndexOf({ terms, rootIndex }: ChordRatio, ratio: Ratio): number {
  return terms.indexOf((terms[rootIndex]! * ratio.numerator) / ratio.denominator);
}

/** "4:5:6", for the clipboard. */
export function formatChordRatio({ terms }: ChordRatio): string {
  return terms.join(':');
}

function leastCommonMultiple(a: bigint, b: bigint): bigint {
  return a * reduce({ numerator: b, denominator: a }).numerator;
}
