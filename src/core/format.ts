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

/*
 * The number formats of docs/ux/README.md. `format…` is for the screen, `speak…` for screen readers. Nothing here
 * depends on the system's language.
 */

import { SEARCH_PRIMES, type SearchSettings } from './approximation.ts';
import type { ChordRatio } from './chord.ts';
import { parseInteger, type RatioText } from './input.ts';
import type { NameMatch } from './interval-names.ts';
import { edoSizeOf } from './interval-size.ts';
import type { Move } from './operations.ts';
import { formatRatio, type Ratio } from './ratio.ts';
import type { SizeUnit } from './state/app-state.ts';

const MINUS = '\u2212';
const THIN_SPACE = '\u2009';
const NO_BREAK_SPACE = '\u00a0';

const MISSING = '?';

const MIN_GROUPED_DIGITS = 5;
const MAX_SHORT_DIGITS = 9;
const MAX_WHOLE_DIGITS = 60;
const MAX_SPOKEN_DIGITS = 12;
const MAX_QUOTED_CHARACTERS = 20;
const MAX_SHORT_CHARACTERS = 24;
const TOO_LONG = 10n ** BigInt(MAX_SHORT_CHARACTERS);

/** A size: "386.3¢". It has a plus sign only if it isn't zero but rounds to it: "+0.0¢". */
export function formatCents(cents: number): string {
  return `${sizeText(cents)}¢`;
}

export function speakCents(cents: number): string {
  return `${sizeText(cents)} cents`;
}

/** An error or an offset: "+5.2¢". Only exactly zero has no sign: "0.0¢". */
export function formatSignedCents(cents: number): string {
  return `${signedText(cents)}¢`;
}

export function speakSignedCents(cents: number): string {
  return `${signedText(cents)} cents`;
}

/** A size in an EDO: "18\31 +5.2¢". */
export function formatEdoSize(cents: number, edo: number): string {
  const { steps, offset } = edoSizeOf(cents, edo);
  return `${minusOf(steps)}${formatInteger(BigInt(Math.abs(steps)))}\\${edo} ${formatSignedCents(offset)}`;
}

/** "18 steps of 31-EDO, +5.2 cents" */
export function speakEdoSize(cents: number, edo: number): string {
  const { steps, offset } = edoSizeOf(cents, edo);
  return `${speakSteps(steps, edo)}, ${speakSignedCents(offset)}`;
}

/** "18 steps of 31-EDO" */
export function speakSteps(steps: number, edo: number): string {
  return `${minusOf(steps)}${Math.abs(steps)} ${Math.abs(steps) === 1 ? 'step' : 'steps'} of ${edo}-EDO`;
}

/** "Cents" or "31-EDO" */
export function unitName(unit: SizeUnit): string {
  return unit.kind === 'cents' ? 'Cents' : `${unit.edo}-EDO`;
}

/** A size in the unit that the user has chosen. */
export function formatSize(cents: number, unit: SizeUnit): string {
  return unit.kind === 'cents' ? formatCents(cents) : formatEdoSize(cents, unit.edo);
}

export function speakSize(cents: number, unit: SizeUnit): string {
  return unit.kind === 'cents' ? speakCents(cents) : speakEdoSize(cents, unit.edo);
}

/** Of a note: "261.63 Hz". */
export function formatFrequency(frequency: number): string {
  return `${frequency.toFixed(2)} Hz`;
}

/** What a search looks for: "±16¢, primes 2–13, up to 128". */
export function formatSearch({ tolerance, primes, maximum }: SearchSettings): string {
  return `±${tolerance}¢, ${primesText(primes, '–')}, up to ${maximum}`;
}

export function speakSearch({ tolerance, primes, maximum }: SearchSettings): string {
  return `tolerance ${tolerance} cents, ${primesText(primes, ' to ')}, up to ${maximum}`;
}

/** A computed integer, in groups of three from 5 digits on: "531 441". */
export function formatInteger(n: bigint): string {
  return groupsOf(n).join(THIN_SPACE);
}

/** For small fractions. Over 9 digits, only the first two groups and the last one: "147 808…601". */
export function formatShortInteger(n: bigint): string {
  const groups = groupsOf(n);
  if (digitsOf(n).length <= MAX_SHORT_DIGITS) {
    return groups.join(THIN_SPACE);
  }
  return `${groups.slice(0, 2).join(THIN_SPACE)}…${groups.at(-1)}`;
}

/**
 * For the numbers of a result. Over 60 digits, only the first five groups, the last three and the length:
 * "265 613 988 875 874 … 699 044 001 (96 digits)".
 */
export function formatLongInteger(n: bigint): string {
  const { length } = digitsOf(n);
  if (length <= MAX_WHOLE_DIGITS) {
    return formatInteger(n);
  }
  const groups = groupsOf(n);
  return `${groups.slice(0, 5).join(THIN_SPACE)} … ${groups.slice(-3).join(THIN_SPACE)} (${length}${NO_BREAK_SPACE}digits)`;
}

/** Over 12 digits, only the length: "39-digit number". */
export function speakInteger(n: bigint): string {
  const digits = digitsOf(n);
  return digits.length > MAX_SPOKEN_DIGITS ? `${digits.length}-digit number` : digits;
}

/** "5/4", with long numbers as `speakInteger` gives them. */
export function speakRatio(r: Ratio): string {
  return `${speakInteger(r.numerator)}/${speakInteger(r.denominator)}`;
}

/** With the numbers of a small fraction. */
export function formatShortRatio(r: Ratio): string {
  return `${formatShortInteger(r.numerator)}/${formatShortInteger(r.denominator)}`;
}

/** A ratio as it was typed, with the numbers of a small fraction, and `?` for one that is missing or wrong: "3/?". */
export function formatRatioText(t: RatioText): string {
  return ratioText(t, formatShortInteger);
}

export function speakRatioText(t: RatioText): string {
  return ratioText(t, speakInteger);
}

/** Whether the ratio has at most 24 characters, not counting spaces. A longer one doesn't fit in a line of text. */
export function isShort(r: Ratio): boolean {
  // First by value, because writing the digits of the largest results takes many milliseconds
  const isLong = [r.numerator, r.denominator].some((n) => n >= TOO_LONG);
  return !isLong && formatRatio(r).length <= MAX_SHORT_CHARACTERS;
}

/** "9/4 moved down 1 octave.", or without the ratio if it is long: "Moved down 584 octaves." */
export function formatMove(move: Move): string {
  return moveText(move, formatInteger);
}

export function speakMove(move: Move): string {
  return moveText(move, speakInteger);
}

/**
 * What a ratio is, compared with the listed interval whose names it has: "an octave above 27/16", "5/4, going down", or
 * nothing if it is the same interval.
 */
export function formatRelation(
  { interval, octaves, descending }: NameMatch,
  format: (r: Ratio) => string = formatRatio,
): string | undefined {
  const listed = format(interval.ratio);
  const moved = octaves === 1 ? 'an octave' : `${octaves} octaves`;
  if (descending) {
    return `${listed}${octaves === 0 ? '' : ` and ${moved}`}, going down`;
  }
  return octaves === 0 ? undefined : `${moved} above ${listed}`;
}

/** "−1 oct.", where there is little room. */
export function formatOctaves(octaves: number): string {
  return `${octaves > 0 ? '+' : MINUS}${formatInteger(BigInt(Math.abs(octaves)))} oct.`;
}

/** "4 to 5 to 6, 1/1 is 4" */
export function speakChordRatio({ terms, rootIndex }: ChordRatio): string {
  return `${terms.map(speakInteger).join(' to ')}, 1/1 is ${speakInteger(terms[rootIndex]!)}`;
}

/** A number as it was typed, or `?` if it is missing or wrong. One that is too long can still be read. */
export function formatTyped(text: string, format: (n: bigint) => string): string {
  const parsed = parseInteger(text);
  if (parsed.ok) {
    return format(parsed.value);
  }
  return parsed.error === 'tooLong' ? format(BigInt(text)) : MISSING;
}

/** The start of a text that isn't ours, for a message about it: “hello”. */
export function quote(text: string): string {
  const characters = [...text.trim().replace(/\s+/g, ' ')];
  const start = characters.slice(0, MAX_QUOTED_CHARACTERS).join('');
  return `“${start}${characters.length > MAX_QUOTED_CHARACTERS ? '…' : ''}”`;
}

/** "primes 2–13" if none is left out in between, or "primes 3, 5, 7". */
function primesText(primes: readonly number[], to: string): string {
  if (primes.length === 1) {
    return `prime ${primes[0]}`;
  }
  const isFullRun = primes.every((prime, i) => prime === SEARCH_PRIMES[i]);
  return `primes ${isFullRun ? `${primes[0]}${to}${primes.at(-1)}` : primes.join(', ')}`;
}

function ratioText({ numerator, denominator }: RatioText, format: (n: bigint) => string): string {
  return [numerator, denominator].map((text) => formatTyped(text, format)).join('/');
}

function moveText({ from, octaves }: Move, format: (n: bigint) => string): string {
  const moved = isShort(from) ? `${format(from.numerator)}/${format(from.denominator)} moved` : 'Moved';
  const count = Math.abs(octaves);
  return `${moved} ${octaves > 0 ? 'up' : 'down'} ${format(BigInt(count))} ${count === 1 ? 'octave' : 'octaves'}.`;
}

function sizeText(cents: number): string {
  const text = signedText(cents);
  return text === '+0.0' ? text : text.replace('+', '');
}

function signedText(cents: number): string {
  const sign = cents > 0 ? '+' : minusOf(cents);
  return sign + Math.abs(cents).toFixed(1);
}

function minusOf(n: number): string {
  return n < 0 ? MINUS : '';
}

/** The last long numbers, the latest first: the two of a result, and a long factor of each. */
let written: readonly { readonly n: bigint; readonly digits: string }[] = [];
const MAX_WRITTEN = 4;

/** Writing the digits of the largest results takes many milliseconds, and each is shown and spoken in several places. */
function digitsOf(n: bigint): string {
  if (n < TOO_LONG) {
    return n.toString();
  }
  const known = written.find((it) => it.n === n);
  if (known !== undefined) {
    return known.digits;
  }
  const digits = n.toString();
  written = [{ n, digits }, ...written].slice(0, MAX_WRITTEN);
  return digits;
}

function groupsOf(n: bigint): string[] {
  const digits = digitsOf(n);
  if (digits.length < MIN_GROUPED_DIGITS) {
    return [digits];
  }
  const groups: string[] = [];
  for (let end = digits.length; end > 0; end -= 3) {
    groups.push(digits.slice(Math.max(0, end - 3), end));
  }
  return groups.reverse();
}
