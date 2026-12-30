# Requirements

Xenharmonic Calculator is a pocket app for composers of microtonal music. It does quick calculations with just
intonation ratios, cents, EDOs (Equal Divisions of the Octave) and chords.

Each requirement has an ID (e.g. `RAT-3`) that issues, PRs and tests refer to. This document says _what_ the app does.
How it looks and behaves is in [`ux/`](ux/README.md); how it is built is in [`architecture/`](architecture/README.md).

## Terms

| Term | Meaning |
| ---- | ------- |
| Ratio | A just intonation interval as a fraction of two positive integers, e.g. `5/4`. |
| Interval size | How big an interval is in the logarithmic (log2) musical space, in cents or EDO steps. |
| Cents (¢) | 1200 cents make an octave. |
| EDO | Equal Divisions of the Octave. `18\31` means 18 steps of 31-EDO. |
| Reduced ratio | A ratio whose numerator and denominator have no common factor: `6/4` reduces to `3/2`. |
| Normalized ratio | A ratio between the unison (inclusive) and the octave (exclusive). |
| Chord ratio | A chord written as integers separated by `:`, e.g. `4:5:6` for a just major triad. The Xenharmonic Wiki calls it an _enumerated chord_. |

## Platforms (`PLT`)

- **PLT-1** The app is client-only. There is no server and no account.
- **PLT-2** It runs in the current versions of Safari, Chrome, Edge and Firefox, on desktop and mobile, served from the
  repository's GitHub Pages.
- **PLT-3** It runs as an iPhone app. iPad works, but is not tested separately.
- **PLT-4** Android can be added later with little effort.
- **PLT-5** The primary form factor is a phone held in one hand. Desktop is supported with the same UI.
- **PLT-6** The app works offline. The web version can be installed as a PWA.
- **PLT-7** App Store distribution is out of scope: there is no paid Apple Developer account. The iPhone app targets the
  simulator and the owner's own phone.

## General (`GEN`)

- **GEN-1** Everything can be used with a keyboard and with a screen reader, and meets WCAG 2.2 level AA.
- **GEN-2** There is a light and a dark theme, which follow the system.
- **GEN-3** The app is in English only.

## Ratio component (`RAT`)

The ratio component is reusable and appears in every tab.

- **RAT-1** It shows an integer text box for the numerator above one for the denominator, separated by a horizontal bar.
- **RAT-2** The user can type into both boxes. Mobile devices show a numeric keyboard.
- **RAT-3** The user can increment and decrement the numerator and the denominator separately.
- **RAT-4** Only positive integers are valid. Empty and invalid input is shown as such and yields no result.
- **RAT-5** Below the fraction, a small label shows the interval size in the unit chosen globally (see `UNIT`).
- **RAT-6** A typed ratio stays as typed: `6/4` is not reduced while editing. Every _computed_ ratio is reduced.
  Invert is the exception.
- **RAT-7** A button opens a contextual menu with:
    - **Copy**: puts the ratio on the clipboard as text, e.g. `5/4`.
    - **Paste**: replaces the ratio with the one on the clipboard. Text that is not a ratio is rejected with a message.
    - **Normalize**: brings the ratio inside an octave (`1/1` ≤ ratio < `2/1`) and reduces it.
    - **Simplify**: reduces the ratio.
    - **Invert**: swaps the numerator and the denominator without reducing: `6/4` becomes `4/6`.
    - **Send to tab**: uses the ratio as input in another tab.
- **RAT-8** A read-only variant displays results. It offers only the actions that don't change the ratio.
- **RAT-9** The ratio can be played (see `SND`).
- **RAT-10** Results are exact, however large the numbers get. Typed numbers may be limited in length.

## Interval size unit (`UNIT`)

- **UNIT-1** A toolbar option sets globally how interval sizes are shown: in cents, or in steps of an EDO.
- **UNIT-2** In an EDO, the size is the nearest whole number of steps and the offset from it in cents. `3/2` in 31-EDO is
  `18\31 +5.2¢`.
- **UNIT-3** The user can enter any EDO from 1 to 9999. The toolbar remembers the 10 most recently used, initially 12, 31
  and 72.

## From Ratio tab (`FROM`)

Converts a ratio to the logarithmic musical space.

- **FROM-1** The input is a ratio component, which already shows the interval size.
- **FROM-2** It shows the prime factorization of the numerator and the denominator, with powers.
- **FROM-3** It shows the names of the interval, if it has any (see `NAME`).
- **FROM-4** The user can search the named intervals by an exact ratio, or by an integer: as the numerator or
  denominator, as a prime factor of one of them, or in a name, in this order. Any other text is searched in the names.
  A result can be used as the input, and so can a ratio that was searched, even if it has no name.

## To Ratio tab (`TO`)

Finds just intonation ratios that approximate an input.

- **TO-1** The input is one of: cents, steps of a chosen EDO, or another ratio (to find a simpler approximation of it).
  Cents and steps go from 0 to ten octaves. A descending interval can be entered only as a ratio.
- **TO-2** It lists several candidate ratios, each with its error in cents: the candidate's size minus the input's.
- **TO-3** Each candidate expands to show its factorization and its names, if any.
- **TO-4** The search settings are hidden until the user opens them:
    - **Tolerance**: the largest error allowed, ±16¢ by default, so that each step of 12-EDO finds its usual
      ratio, such as `6/5` for 300¢.
    - **Primes**: the primes allowed as factors, from 2 to 37.
    - **Maximum**: the largest numerator or denominator allowed.
    - **Sort**: simplest first or closest first.
- **TO-5** The input and each candidate can be played, so that they can be compared by ear.

Not included: input in Hz, converting a whole scale at once, limits on prime exponents, composite factors.

## Ratio Operations tab (`OPS`)

- **OPS-1** A ratio component is followed horizontally by an operation picker and the second operand.
- **OPS-2** The operations are:
    - **Multiplication** (adds the intervals): the second operand is a ratio.
    - **Division** (subtracts the intervals): the second operand is a ratio.
    - **Power** (multiplies the interval by an integer): the second operand is an integer, −999 to 999.
- **OPS-3** The result is shown below as a read-only ratio, with its prime factors and its names, if any, as in From
  Ratio (`FROM-2`, `FROM-3`).
- **OPS-4** When both operands are ratios, a button swaps them, exactly as they were typed.
- **OPS-5** An option, off by default, normalizes the result (see `RAT-7`). When that changes the result, the app shows
  by how many octaves it was moved.

## Chord tab (`CHD`)

- **CHD-1** The user edits a scrollable list of up to 32 ratios: add, change and remove. On a touch screen, swiping a
  ratio to the left also removes it.
- **CHD-2** Every ratio is measured from `1/1`, which is implicit: it always belongs to the chord and is not in the list.
- **CHD-3** A pane that stays visible shows the chord ratio. `5/4` and `3/2` give `4:5:6`.
- **CHD-4** The chord ratio is reduced, in ascending order, and lists equal ratios once.
- **CHD-5** The chord ratio can be copied as text.
- **CHD-6** The chord can be played, harmonic (all notes together) or melodic (one note at a time).

## Sound (`SND`)

- **SND-1** Any ratio, candidate or chord whose notes are audible can be played. The timbre has all harmonics from
  the 1st to the 19th, except those too high to hear, so that beating can be heard. The owner judges by ear whether it
  sounds good.
- **SND-2** Notes play together, which the app calls Harmonic, or one at a time from low to high (arpeggio), which it calls
  Melodic.
- **SND-3** The base note, which sounds as `1/1`, is configurable as a note name with an A4 reference frequency, or as a
  frequency in Hz. The default is C4 with A4 = 440 Hz.
- **SND-4** On iPhone, sound plays even when the mute switch is on, if the platform allows it.
- **SND-5** Low latency is not a goal. This is not a live instrument.

## Interval names (`NAME`)

- **NAME-1** Names come from the Xenharmonic Wiki's
  [Gallery of just intervals](https://en.xen.wiki/w/Gallery_of_just_intervals), bundled with the app. The source data is
  in [`data/xen-wiki/`](../data/xen-wiki/README.md): 427 intervals from `1/1` up.
- **NAME-2** An interval can have several names.
- **NAME-3** A ratio is reduced before looking up its name.
- **NAME-4** The app links to the wiki's page of the interval where there is one.
- **NAME-5** The names are licensed under CC BY-NC-SA 4.0. The app credits the wiki, links to the license, says that the
  data was changed, and ships the names as a separate data file. The app stays free and non-commercial.
- **NAME-6** A ratio that isn't in the gallery shows the names of the same interval in another octave or direction, if there
  are any, and says so: `27/8` is an octave above `27/16`.

## Settings and state (`SET`)

- **SET-1** Settings and the content of each tab are kept between launches.

## Out of scope for the first version

- Scale features, such as reading and writing Scala `.scl` files.
- Entering a chord as a chord ratio.
- An Android build, an App Store release.

## Reference implementation

[Microtonalist](https://github.com/calinburloiu/microtonalist) has the same concepts in Scala, in
`theory/intonation/src/main/scala/org/calinburloiu/music/intonation/Interval.scala`. This app differs from it on purpose:

| Scala | This app |
| ----- | -------- |
| `Int`, which overflows from 3^20 | Exact at any size (`RAT-10`) |
| `normalize` leaves a ratio already inside the octave unreduced | Normalize always reduces (`RAT-7`) |
| `invert` is the complement to the octave: `5/4` gives `8/5`. Swapping the numbers is called `reverse` | Invert swaps the numbers: `5/4` gives `4/5` (`RAT-7`) |
| `*(n)` fails for a negative `n` | Negative powers are valid (`OPS-2`) |
| `harmonicSeriesOf` takes `1/1` only if given, and keeps the input order | `1/1` is implicit, the order is ascending (`CHD-2`, `CHD-4`) |
