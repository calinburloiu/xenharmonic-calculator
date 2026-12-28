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

import { MAX_INPUT_DIGITS } from './limits.ts';
import { ratio, type Ratio } from './ratio.ts';

const MINUS = '\u2212';
const MINUS_SIGN = /^[-\u2212]/;
/** The smallest number with as many digits as are allowed. */
const SMALLEST_LONGEST = 10n ** BigInt(MAX_INPUT_DIGITS - 1);

/** What the user has typed in the two boxes, which may be wrong. */
export interface RatioText {
  readonly numerator: string;
  readonly denominator: string;
}

/** What can be wrong with a number of a ratio. */
export type NumberError = 'empty' | 'zero' | 'notDigits' | 'tooLong';
export type IntegerError = NumberError | 'outOfRange';
export type Parsed<T, E> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };

/** A positive integer of at most 60 digits. */
export function parseInteger(text: string): Parsed<bigint, NumberError> {
  const digits = text.trim();
  if (digits === '') {
    return failure('empty');
  }
  if (!/^\d+$/.test(digits)) {
    return failure('notDigits');
  }
  if (digits.length > MAX_INPUT_DIGITS) {
    return failure('tooLong');
  }
  const value = BigInt(digits);
  return value === 0n ? failure('zero') : success(value);
}

/** The errors are `empty`, `notDigits` and `outOfRange`. */
export function parseIntegerInRange(text: string, min: number, max: number): Parsed<number, IntegerError> {
  return parseInRange(text, /^\d*$/, min, max);
}

/** Like `parseIntegerInRange`, with "." or "," as the separator, which may come first or last: ".5", "15.". */
export function parseDecimalInRange(text: string, min: number, max: number): Parsed<number, IntegerError> {
  return parseInRange(text, /^\d*(?:[.,]\d*)?$/, min, max);
}

/** Doesn't reduce. If both numbers are wrong, the error is about the numerator. */
export function parseRatioText(
  t: RatioText,
): Parsed<Ratio, { readonly field: 'numerator' | 'denominator'; readonly error: NumberError }> {
  const numerator = parseInteger(t.numerator);
  if (!numerator.ok) {
    return failure({ field: 'numerator', error: numerator.error });
  }
  const denominator = parseInteger(t.denominator);
  if (!denominator.ok) {
    return failure({ field: 'denominator', error: denominator.error });
  }
  return success(ratio(numerator.value, denominator.value));
}

/** For pasted text: "5/4", " 5 : 4 ". Doesn't reduce. */
export function parsePastedRatio(text: string): Parsed<RatioText, 'notARatio' | 'tooLong'> {
  const [, numerator, denominator] = /^\s*(\d+)\s*[/:]\s*(\d+)\s*$/.exec(text) ?? [];
  if (numerator === undefined || denominator === undefined) {
    return failure('notARatio');
  }
  const pasted = { numerator, denominator };
  const parsed = parseRatioText(pasted);
  if (!parsed.ok) {
    return failure(parsed.error.error === 'tooLong' ? 'tooLong' : 'notARatio');
  }
  return success(pasted);
}

/**
 * The integer after (1) or before (-1) the one that is typed, or `undefined` if there is none. An empty box and a 0 that
 * isn't allowed become 1. Without a maximum, only numbers under 60 digits have a next one.
 */
export function stepInteger(text: string, by: 1 | -1, min: number, max?: number): string | undefined {
  const parsed = max === undefined ? parseInteger(text) : parseIntegerInRange(text, min, max);
  if (!parsed.ok) {
    return by === 1 && (parsed.error === 'empty' || parsed.error === 'zero') ? '1' : undefined;
  }
  const value = BigInt(parsed.value);
  const hasNext = by === -1 ? value > min : value < (max ?? SMALLEST_LONGEST);
  return hasNext ? `${value + BigInt(by)}`.replace('-', MINUS) : undefined;
}

/** Adds or removes the minus sign, also of a number that isn't typed yet. */
export function changeSign(text: string): string {
  const trimmed = text.trim();
  return MINUS_SIGN.test(trimmed) ? trimmed.slice(1) : `${MINUS}${trimmed}`;
}

/** The pattern is for a number without a sign. It also accepts one without digits, which counts as empty. */
function parseInRange(text: string, pattern: RegExp, min: number, max: number): Parsed<number, IntegerError> {
  const trimmed = text.trim();
  const isNegative = min < 0 && MINUS_SIGN.test(trimmed);
  const unsigned = isNegative ? trimmed.slice(1) : trimmed;
  if (!pattern.test(unsigned)) {
    return failure('notDigits');
  }
  if (!/\d/.test(unsigned)) {
    return failure('empty');
  }
  const magnitude = Number(unsigned.replace(',', '.'));
  const value = isNegative && magnitude !== 0 ? -magnitude : magnitude; // never -0
  return value < min || value > max ? failure('outOfRange') : success(value);
}

function success<T>(value: T): Parsed<T, never> {
  return { ok: true, value };
}

function failure<E>(error: E): Parsed<never, E> {
  return { ok: false, error };
}
