# Domain core

`src/core/`: pure functions on immutable data. Covers `RAT`, `UNIT`, `FROM-2`, `TO`, `OPS`, `CHD-3`, `CHD-4`.

Functions that take a `Ratio` can't fail on user input: text is checked once, by the parsers in `input.ts`. A broken
precondition, such as a zero denominator, throws `RangeError` and is a bug in the caller.

## Ratios: `ratio.ts`

```ts
/** Two positive integers. Not necessarily reduced. */
export interface Ratio {
  readonly numerator: bigint;
  readonly denominator: bigint;
}

export const UNISON: Ratio;
export function ratio(numerator: bigint | number, denominator: bigint | number): Ratio; // checks that both are > 0
export function reduce(r: Ratio): Ratio;
export function normalize(r: Ratio): Ratio; // 1/1 <= result < 2/1, reduced
export interface Moved {
  readonly ratio: Ratio;
  readonly octaves: number; // positive if it was moved up
}
export function moveIntoOctave(reduced: Ratio): Moved; // as normalize, only for a reduced ratio, but fast
export function invert(r: Ratio): Ratio; // swaps the two numbers, doesn't reduce: 6/4 -> 4/6
export function multiply(a: Ratio, b: Ratio): Ratio; // reduced
export function divide(a: Ratio, b: Ratio): Ratio; // reduced
export function power(r: Ratio, exponent: number): Ratio; // reduced; exponent is an integer from -999 to 999
export function isSameInterval(a: Ratio, b: Ratio): boolean; // 6/4 and 3/2 are
export function compareRatios(a: Ratio, b: Ratio): number; // by cross-multiplication, exact
export function formatRatio(r: Ratio): string; // "5/4", for the clipboard
export function twosIn(n: bigint): number; // how often 2 is a factor
export function bitLength(n: bigint): number; // also for the sizes below
```

- `moveIntoOctave` never uses logarithms. It moves by `bitLength(d) − bitLength(n)` octaves, and by one more if `n` is
  still less than `d`. Bit length is `x.toString(2).length`. Only factors of 2 can be common then, so it cancels those
  and doesn't look for others: a gcd takes seconds for the largest power, and this under 1 ms.
- `normalize` reduces first, and is for ratios of at most 60 digits. For a result, use `moveIntoOctave`.
- `power` reduces first. The powers of two coprime numbers are coprime, so the result needs no gcd.

## Sizes: `interval-size.ts`

```ts
/** In cents. Smaller differences between calculated sizes are rounding errors. */
export const PRECISION = 1e-9;
export function centsOf(r: Ratio): number;
export interface EdoSize {
  readonly steps: number;
  readonly offset: number; // cents
}
export function edoSizeOf(cents: number, edo: number): EdoSize;
export function centsOfSteps(steps: number, edo: number): number;
```

`centsOf` must work where `Number(r.numerator)` is `Infinity`:

- With `e = bitLength(n) − bitLength(d)`, divide after scaling so that the quotient has about 64 bits, convert it to a
  double, and add `e` to its log2. The error is under 1e-9¢, and powers of 2 are exact multiples of 1200.
- If the result is 0 but `n ≠ d`, return `±Number.MIN_VALUE`: only `1/1` has the size 0, and the sign of a tiny comma is
  right.
- It doesn't reduce the ratio: for the largest power that takes 4.6 s. So `4/3` and `12/9` may differ in the last bit.

`edoSizeOf` computes `s = cents × edo / 1200`, `steps = Math.round(s)`, `offset = (s − steps) × 1200 / edo`. Then:

- With 0 steps, the offset is `cents` itself. Calculated, it would be 0 for the smallest commas, and they would lose
  their sign.
- With other steps, an offset under 1e-9¢ is set to 0. Otherwise `27\31` in 31-EDO would show `+0.0¢`, which means "not
  zero".
- `steps` is never `-0`, which `Intl.NumberFormat` prints as `-0`.

## Operations: `operations.ts`

```ts
export type Operand = 'first' | 'second' | 'exponent';
export interface Move {
  readonly from: Ratio;
  readonly octaves: number; // positive if it was moved up, never 0
}
export interface Result {
  readonly ratio: Ratio; // reduced
  readonly moved: Move | undefined; // only if normalizing has changed the result
}
/** The result, normalized if that is chosen, or the first operand in use that isn't valid. */
export function calculate(operations: AppState['operations']): Parsed<Result, Operand>;
/** The prime factors of the ratio that `calculate` has given for these operations. */
export function factorizeResult(operations: AppState['operations'], ratio: Ratio): RatioFactorization;
```

## Limits: `limits.ts`

| Limit | Value | Reason |
| ----- | ----- | ------ |
| Digits of an integer that is typed, pasted or sent to a tab | 60 | Covers the known commas; keeps every calculation immediate |
| Exponent | −999 to 999 | Largest result: 59,940 digits, about 199,000 bits |
| EDO | 1 to 9999 | |
| Size typed in To Ratio | 0 to 12000¢, or 0 to 10 × EDO steps | Ten octaves |
| Ratios in a chord | 32 | Loudness, polyphony |
| Recent EDOs | 10 | |
| Tolerance of a search | 0.1 to 100¢ | |
| Maximum of a search | 2 to 10000 | Keeps it immediate |
| Octave, A4, frequency of the base note | 0 to 8, 200 to 1000 Hz, 20 to 5000 Hz | |
| Trial division | Primes under 1,000,000 | See below |

The limits a user meets are in the requirements: `UNIT-3`, `TO-1`, `OPS-2`, `CHD-1` and `RAT-10`. Those of the search
settings and the base note are in the UX documents. Results have no limit of their own: with these inputs they are always
exact (`RAT-10`). WebKit and Firefox throw above 2^20 bits, so raising the first two limits needs a new check of their
product. A result with more than 60 digits can't be sent to a tab; use `canBeInput(r: Ratio): boolean`.

## Text input: `input.ts`

What the user types stays text in the state, because invalid input stays visible.

```ts
export interface RatioText {
  readonly numerator: string;
  readonly denominator: string;
}
export type NumberError = 'empty' | 'zero' | 'notDigits' | 'tooLong';
export type IntegerError = NumberError | 'outOfRange';
export type Parsed<T, E> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };

export function parseInteger(text: string): Parsed<bigint, NumberError>; // > 0, at most 60 digits
export function parseIntegerInRange(text: string, min: number, max: number): Parsed<number, IntegerError>;
export function parseDecimalInRange(text: string, min: number, max: number): Parsed<number, IntegerError>; // "." or ","
export function parseRatioText(
  t: RatioText,
): Parsed<Ratio, { readonly field: 'numerator' | 'denominator'; readonly error: NumberError }>;
/** For pasted text: "5/4", " 5 : 4 ". Doesn't reduce. */
export function parsePastedRatio(text: string): Parsed<RatioText, 'notARatio' | 'tooLong'>;
/** What `+` (1) and `−` (-1) turn the text into, or undefined if they can't be used. */
export function stepInteger(text: string, by: 1 | -1, min: number, max?: number): string | undefined;
export function changeSign(text: string): string; // for `±`; also of an empty text, so that "-" can come first
```

Parsers trim spaces and accept both `-` and `−` (U+2212) where negative numbers are allowed. A decimal may start or end
with its separator: `15.` is 15 and `.5` is 0.5. The two parsers with a range report only `empty`, `notDigits` and
`outOfRange`: a 0 below the range and a number of any length are `outOfRange`, and an allowed sign or separator that has
no digits yet is `empty`. A pasted ratio is `tooLong` if it has the form of a ratio but a number of more than 60 digits.
If both numbers of a ratio are wrong, the error is about the numerator. The UI turns error codes into the texts of the
UX documents.

## Factorization: `factorization.ts`

```ts
export interface PrimePower {
  readonly prime: bigint;
  readonly exponent: number;
}
export interface Factorization {
  readonly factors: readonly PrimePower[]; // ascending; empty for 1
  readonly rest?: UnfactoredPower;
}
export interface UnfactoredPower {
  readonly number: bigint; // composite, and its prime factors are all above 1,000,000
  readonly exponent: number; // above 1 only in a power of a ratio
}
export interface RatioFactorization {
  readonly numerator: Factorization;
  readonly denominator: Factorization;
}
export function factorize(n: bigint): Factorization;
export function factorizeRatio(r: Ratio): RatioFactorization; // doesn't reduce
/** Of `result`, which is `base` to the power of `exponent`, reduced, and maybe moved by octaves. */
export function factorizePower(base: Ratio, exponent: number, result: Ratio): RatioFactorization;
```

Trial division by a sieve of the primes under 1,000,000, built on first use, stopping when `p² > n`. What remains is
tested with Miller–Rabin using the first 24 primes as bases: a prime goes to `factors`, anything else to `rest`. The
test is proven for numbers up to 3.3 × 10^24 and has a negligible chance of error above. There is no slower algorithm
behind it: numbers in just intonation have small factors, and every number under 10^12 is always factored completely.

Measured in WebKit, Chromium and Firefox on an Apple silicon Mac: at most 18 ms the first time, with the sieve, and then
at most 4 ms for a number of 60 digits. So it runs on every key press, on the main thread.

**The factors of a power come from its operand**: `factorizePower` factors the reduced base, multiplies the exponents, and
counts the factors of 2 in the result itself, because normalizing adds or removes some. Factoring the largest results
directly takes seconds, or minutes if their prime factors are large. The factors of `×` and `÷` are found directly, from
at most 120 digits. So `1000003 × 1000003` isn't factored, while `1000003²` is: this is a known limit.

## To Ratio search: `approximation.ts`

```ts
export interface SearchSettings {
  readonly tolerance: number; // cents, 0.1 to 100
  readonly primes: readonly number[]; // from SEARCH_PRIMES, at least one
  readonly maximum: number; // 2 to 10000
  readonly sort: 'simplest' | 'closest';
}
export interface Candidate {
  readonly ratio: Ratio; // reduced
  readonly cents: number;
  readonly error: number; // candidate minus target, in cents
}
/** For a ratio, only simpler ones are returned: numerator × denominator smaller than that of the reduced target. */
export type SearchTarget = { readonly cents: number } | { readonly ratio: Ratio };

export const SEARCH_PRIMES: readonly number[]; // 2 to 37
export const DEFAULT_SEARCH: SearchSettings; // 16, [2, 3, 5, 7, 11, 13], 128, 'simplest'
export function findCandidates(target: SearchTarget, settings: SearchSettings): readonly Candidate[];
```

Algorithm, on plain numbers because the maximum is small:

1. List all numbers up to the maximum whose prime factors are allowed (1 included), ascending, with their sizes in
   cents.
2. For each of them as the denominator, the matching numerators are a contiguous range of the same list. Both ends of
   the range only move up as the denominator grows, so two indexes walk the list once.
3. Keep the pairs with gcd 1, and for a target ratio those that are simpler than it (`TO-1`). The tolerance is
   inclusive, with 1e-9¢ of slack.
4. Sort. **Simplest**: ascending numerator × denominator (Tenney height). **Closest**: ascending absolute error, then
   simplest. Numerator × denominator, then the numerator, break ties, so the order is always the same. Absolute errors
   that differ by less than 1e-9¢ are equal, as those of `81/58` and `116/81` for 600¢, which rounding makes unequal.

With S numbers and C matches the cost is O(S + matches before the gcd test + C log C). S is 73 with the defaults and
1958 in the worst case. All candidates are returned; the UI shows 50 at a time. A target ratio is never its own
candidate, and `1/1` has none. For a target in cents, an error below 1e-9¢ is set to 0. For a target ratio it is
calculated from the two ratios with `centsOf`, so it is never 0 and has the right sign.

| Target | Candidates | Simplest first | Closest first |
| ------ | ---------- | -------------- | ------------- |
| 400¢ | 10 | `5/4` −13.7, `33/26` +12.7, `44/35` −3.8, `49/39` −4.8, `63/50` +0.1 | `63/50`, `121/96` +0.7, `125/99` +3.7 |
| `7\31` (271.0¢) | 9 | `7/6` −4.1, `33/28` +13.5, `64/55` −8.6, `65/56` −13.0, `75/64` +3.6 | `117/100` +0.8, `90/77` −0.9, `75/64` |
| `729/512` (611.7¢) | 9 | `10/7` +5.8, `56/39` +14.6, `63/44` +9.7, `64/45` −2.0, `77/54` +2.5 | `64/45`, `91/64` −2.4, `77/54` |
| `45/32` (590.2¢) | 1 | `7/5` −7.7 | The same |
| `531441/524288` (23.5¢) | 16 | `45/44` +15.4, `49/48` +12.2, `50/49` +11.5, `55/54` +8.3, `56/55` +7.7 | `78/77` −1.1, `81/80` −2.0, `66/65` +3.0 |

Measured in WebKit, Chromium and Firefox on an Apple silicon Mac: 0.1 ms with the defaults, at most 17 ms in the worst
case (all 12 primes, maximum 10000, ±100¢: about 26,900 candidates). So it runs on every key press, on the main
thread, without a Web Worker.

## To Ratio input: `search-target.ts`

```ts
export type TargetError =
  { readonly box: 'cents' | 'edo' | 'ratio' } | { readonly box: 'steps'; readonly max: number }; // 10 × EDO
/** What the kind of input in use asks to search for, or its box that isn't valid. */
export function targetOf(input: AppState['to']): Parsed<SearchTarget, TargetError>;
```

If the steps and the EDO are both wrong, the error is about the EDO, because the limit of the steps depends on it.

## Chords: `chord.ts`

```ts
export interface ChordRatio {
  readonly terms: readonly bigint[]; // ascending, no duplicates, gcd 1
  readonly rootIndex: number; // the term that stands for 1/1
}
/** Adds 1/1. No ratios give { terms: [1n], rootIndex: 0 }. */
export function chordRatioOf(ratios: readonly Ratio[]): ChordRatio;
export function termIndexOf(c: ChordRatio, r: Ratio): number; // of the term that stands for a ratio of the chord
export function formatChordRatio(c: ChordRatio): string; // "4:5:6", for the clipboard
```

Reduce every ratio, add `1/1`, take the least common multiple L of the denominators; the terms are
`L / denominator × numerator`. Their gcd is always 1 because the ratios are reduced and `1/1` is included, so there is
no final reduction.

## Notes: `notes.ts`

```ts
export const NOTE_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'] as const;
export type NoteName = (typeof NOTE_NAMES)[number];
export interface BaseNote {
  readonly kind: 'note' | 'frequency'; // which of the two below is in use
  readonly note: NoteName;
  readonly octave: number; // 0 to 8
  readonly a4: number; // Hz
  readonly frequency: number; // Hz
}
export function baseFrequencyOf(base: BaseNote): number; // 12-EDO from A4; C4 is 261.63 Hz by default
/** Frequencies of 1/1 and the given sizes, ascending. Sizes closer than 1e-9 cents are one note. */
export function chordFrequencies(baseFrequency: number, cents: readonly number[]): readonly number[];
export function audibility(frequencies: readonly number[]): 'audible' | 'tooLow' | 'tooHigh'; // 20 Hz to 20 kHz
```

## Text output: `format.ts`

All number formats of [`../ux/README.md`](../ux/README.md#number-formats), in two forms: `format…` for the screen and
`speak…` for screen readers.

```ts
export function formatCents(cents: number): string; // a size: "386.3¢"
export function speakCents(cents: number): string; // "386.3 cents"
export function formatSignedCents(cents: number): string; // an error or an offset: "+5.2¢"
export function speakSignedCents(cents: number): string; // "+5.2 cents"
export function formatEdoSize(cents: number, edo: number): string; // "18\31 +5.2¢"
export function speakEdoSize(cents: number, edo: number): string; // "18 steps of 31-EDO, +5.2 cents"
export function speakSteps(steps: number, edo: number): string; // "18 steps of 31-EDO"
export function formatFrequency(frequency: number): string; // "261.63 Hz"
export function formatSearch(settings: SearchSettings): string; // "±16¢, primes 2–13, up to 128"
export function speakSearch(settings: SearchSettings): string; // "tolerance 16 cents, primes 2 to 13, up to 128"
export function unitName(unit: SizeUnit): string; // "Cents", "31-EDO"
export function formatSize(cents: number, unit: SizeUnit): string; // formatCents or formatEdoSize
export function speakSize(cents: number, unit: SizeUnit): string;
export function formatInteger(n: bigint): string; // "531 441"
export function formatShortInteger(n: bigint): string; // over 9 digits "147 808…601", for small fractions
export function formatLongInteger(n: bigint): string; // of a result; over 60 digits it is shortened
export function speakInteger(n: bigint): string; // over 12 digits "39-digit number"
export function speakRatio(r: Ratio): string; // "5/4", "39-digit number/38-digit number"
export function speakChordRatio(c: ChordRatio): string; // "4 to 5 to 6, 1/1 is 4"
export function isShort(r: Ratio): boolean; // at most 24 characters: a longer ratio is left out of a line of text
export function formatMove(move: Move): string; // "9/4 moved down 1 octave.", or "Moved down 584 octaves."
export function speakMove(move: Move): string;
export function formatOctaves(octaves: number): string; // "−1 oct."
export function quote(text: string): string; // “hello”, at most 20 characters, for a message about a pasted text
```

For the clipboard there are `formatRatio` and `formatChordRatio`. Components never format numbers themselves.
The module remembers the digits of the last four long numbers, because writing 60,000 digits takes 3 ms or more, and a
result is shown and spoken in several places.
Superscripts are markup (`<sup>`), so a factorization is rendered from its data, not from a string.
