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

export interface SearchSettings {
  /** The largest error allowed, in cents. */
  readonly tolerance: number;
  /** The primes allowed as factors: at least one of `SEARCH_PRIMES`, ascending. */
  readonly primes: readonly number[];
  /** The largest numerator or denominator allowed. */
  readonly maximum: number;
  readonly sort: 'simplest' | 'closest';
}

export const SEARCH_PRIMES: readonly number[] = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31];

export const DEFAULT_SEARCH: SearchSettings = {
  tolerance: 15,
  primes: [2, 3, 5, 7, 11, 13],
  maximum: 128,
  sort: 'simplest',
};
