# Ratio component

Covers `RAT-1` to `RAT-10`, `UNIT-2`, `SND-1`, `SND-2`. Used in every tab.

Tags: `xc-ratio`, `xc-result-ratio` (read-only), `xc-ratio-sheet` (menu), `xc-ratio-row`, `xc-ruler`, `xc-size-button`,
`xc-stepper-field`. Their API is in [UI and state](../architecture/ui.md#components).

Sketches: [`ratio-component`](sketches/ratio-component.html) shows every state, [`from-ratio`](sketches/from-ratio.html)
is a working prototype, [`ratio-menu`](sketches/ratio-menu.html),
[`-paste-error`](sketches/ratio-menu-paste-error.html), [`-copied`](sketches/ratio-menu-copied.html) and
[`-copy-error`](sketches/ratio-menu-copy-error.html) show the menu, [`chord-long`](sketches/chord-long.html) shows long
numbers in rows.

## Parts

```text
┌──────────────────────────────┐
│  −           5            +  │  numerator: stepper, text box, stepper
│  ├───┬───┬──┃┬──┬──┬─┬─┬─┤   │  ruler: the fraction bar
│  −           4            +  │  denominator
└──────────────────────────────┘
           ▶ 386.3¢            ⋮   play button with the size, menu button
```

| Part | Wide (260 px and over) | Narrow (under 260 px, down to 114 px) |
| ---- | ---------------------- | ------------------------------------- |
| Steppers | 48 px wide, at the sides of the number | Half the width × 44 px, above the numerator and below the denominator |
| Number row | 60 px high, 44 px in low [landscape](README.md#on-screen-keyboard) | 44 px high |
| Ruler | 26 px high | 22 px high |
| Size | Centred, 17 px | Left, up to 15 px, see below. In an EDO it breaks into two lines: `18\31` / `+5.2¢` |

Use a container query on the component's own width. The order in the DOM and of focus is always `−`, box, `+`, for the
numerator and then the denominator, then play, then menu.

In the narrow variant, the size is `clamp(11px, (100cqi − 62px) / (characters × 0.56), 15 units)`, for the characters of
its longer line. From 8 characters on, `font-stretch` is 75% and the factor is 0.49. So `−1223.5¢` and `1170\2000` fit
at 114 px.

Where the component gets less height than it needs, its numbers and ruler shrink to at least 44 px and scroll; the line
with the size stays.

## Ruler

- It runs from `1/1` at the left end to `2/1` at the right end, on a log2 scale. The needle is at `cents / 1200`.
- Both ends always have a mark. Between them, in cents, are ticks for the harmonics 8 to 16 (`5/4` falls exactly on the
  tick of the 10th). In an EDO they are its steps, or none if they would be less than 4 px apart. This holds for every
  width and for rows.
- What the ruler shows is explained in [Settings](toolbar.md#settings).
- Outside the octave the needle stays at the end and gets an arrowhead pointing outward.
- An invalid ratio has no needle.
- It is hidden from screen readers.

## Numbers

- The font size follows the width and the digits of the longer number, so both numbers have the same size. The component
  sets `--xc-digits` and CSS does the rest:

  | Variant | Font size |
  | ------- | --------- |
  | Wide | `clamp(20px, (100cqi − 112px) / (digits × k), 40px)` |
  | Narrow | `clamp(17px, (100cqi − 14px) / (digits × k), 32px)` |
  | Read-only | `clamp(18px, (100cqi − 30px) / (digits × k × 1.15), 32px)` |

  `k` is 0.58. Over 6 digits, `font-stretch` is 75% and `k` is 0.48.
- **Editable** numbers have no digit groups. One that still doesn't fit scrolls inside its box and shows its length in
  the corner: `39 digits`.
- **Read-only** numbers are grouped and wrap between groups. Over 60 digits, they show the first 5 and the last 3 groups
  and the length: `265 613 988 875 874 … 699 044 001 (96 digits)`. Copy always gives every digit.

## States

| State | Look | Text in place of the size |
| ----- | ---- | ------------------------- |
| Valid | Needle, size | |
| Focused box | 3 px accent outline inside the box | |
| Playing | The size button is filled with the accent, its icon is a square | |
| Empty box | 2 px dashed error outline (3 px solid when focused), no needle | `Enter a number.` |
| Zero | Same, digits in the error colour | `Must be above 0.` |
| Other characters | Same | `Use digits only.` |
| Over 60 digits | Same | `At most 60 digits.` |
| Read-only | 1 px border instead of a filled body, no steppers | |
| Not audible | The size button is disabled, has no icon and the secondary colour | The size, and under it, 13 px: `Too high to play` or `Too low to play` |

If both boxes are wrong, the text is about the numerator. What depends on an invalid ratio shows no old value.

## Interactions

- **Type.** Focusing a box selects its content, so typing replaces it. `inputmode="numeric"`. The size updates on every
  key. Leading and trailing spaces are ignored. `/` in the numerator moves to the denominator, and pasting `5/4` into
  either box fills both, so a hardware keyboard can enter a ratio in one go (not in the prototype).
- **Step.** A tap adds or subtracts 1. Holding repeats after 400 ms, every 100 ms, and every 30 ms after 2 s more. It
  stops on release, when the pointer leaves the button, and at 1. Arrow Up and Down in a box do the same.
  A finger or a pen held closer than 60 px to the number of the box in use steps only once, because an iPhone doesn't
  report there when a finger is lifted. That is so for the steppers right above and below that number, and beside one of
  about 10 digits or more on a phone.
- `−` works on numbers over 1. `+` works on valid numbers under 60 digits, and turns `0` and an empty box into 1. On
  other text, both do nothing, so `5a` is never replaced.
- A stepper that can't be used has `aria-disabled="true"`, not `disabled`, so that it keeps the focus.
- **Play.** The size button plays `1/1` and the ratio in the default mode (see [Toolbar](toolbar.md)). Tapping it again
  stops. Only one thing sounds in the app: starting another ratio, or changing this one, stops it.

## Menu

The `⋮` button opens a sheet titled `Ratio 6/4`. Every choice closes it, except a failed copy or paste. After the two
play buttons, the ratio's own size button shows that it plays, and stops it.

| Item | Shows at the right | Disabled when |
| ---- | ------------------ | ------------- |
| Copy | `6/4` | Invalid |
| Paste | | Never |
| Normalize | The outcome, `3/2` | Invalid, or it changes nothing |
| Simplify | The outcome, `3/2` | Invalid, or it changes nothing |
| Invert | The outcome, `4/6` | Invalid, or it changes nothing |
| ▶ Harmonic, ▶ Melodic | | Invalid |
| **Send to**: one button for each other tab | | Invalid, or over 60 digits. Chord also when it has 32 ratios |

- Outcomes longer than 24 characters are left out.
- Under Send to, when it is disabled: `Too long to send: over 60 digits.` When only Chord is:
  `The chord has 32 ratios, which is the most it can have.`
- The read-only variant has Copy, the two play buttons and Send to.
- The play buttons are also disabled when the ratio is not audible.
- **Copy** shows a check mark and `Copied` in its row for 0.9 s, then the sheet closes. If the system refuses, the sheet
  stays open with, under Copy: `The ratio could not be copied.`
- **Paste** accepts two positive integers separated by `/` or `:`, with spaces around them. It keeps `6/4` as it is.
  Otherwise the sheet stays open with, under Paste: `“hello” is not a ratio. Copy something like 5/4 first.` (at most 20
  characters are quoted), or `This ratio is too long: over 60 digits.`, or
  `The clipboard is empty. Copy something like 5/4 first.`, or, if the system refuses access,
  `The clipboard could not be read. Allow pasting, or type the ratio.`
- **Send to** opens the target tab with the ratio in it:

  | Tab | Where the ratio goes |
  | --- | -------------------- |
  | From Ratio | Replaces the ratio |
  | To Ratio | The input switches to Ratio and takes it |
  | Operations | Replaces the first ratio |
  | Chord | Added at the end of the list |

  The result in Operations also offers Operations, to continue a calculation with it.

## Row

One line for a ratio in a list: candidates in [To Ratio](to-ratio.md) and ratios in [Chord](chord.md). At least 60 px
high.

- From the left: chevron, small fraction (18 px), a small ruler (at least 48 px), and the size as the play button. Where
  the list is under 360 px wide, a size in an EDO breaks into two lines.
- In a small fraction, from 6 digits on both numbers have a `font-stretch` of 75%, and over 9 digits they are cut in the
  middle: `147 808…601`. The opened row has all digits.
- Numbers of 8 digits or more are smaller, so that they fit. In a list under 360 px wide they are at most 16.5 px, 15 px
  on a phone 320 px wide, and don't grow with the user's text size. In a wider list they are 18 px, and grow less with
  it than shorter numbers.
- In Chord, the ruler is the octave ruler, so the list shows how the notes are spread. In To Ratio, it runs from
  `−tolerance` to `+tolerance` with a tick at 0, and the error is written under it.
- Everything left of the size is one button that opens the row, with `aria-expanded`. An open row has the surface colour
  and its details below the line.

## Accessibility

| Element | Role and label |
| ------- | -------------- |
| Component | `role="group"`, label `Ratio`, or `First ratio`, `Second ratio`, `Result` |
| Boxes | `Numerator`, `Denominator`, with `aria-invalid` and `aria-describedby` to the error |
| Steppers | `Decrease numerator`, `Increase numerator`, `Decrease denominator`, `Increase denominator` |
| Size | `Play 5/4, 386.3 cents`, with `aria-pressed` |
| Size that is not audible | `404/1, 10389.9 cents, too high to play`, disabled |
| Numbers of a read-only ratio | Text: `15/8`, or by length: `39-digit number/38-digit number` |
| Menu button | `Ratio menu`, `aria-haspopup="dialog"` |
| Row button | `5/4`, or `5/4, error −13.7 cents`. Unfinished: `3/?, unfinished` |
| Sheet | `role="dialog"`, labelled by its title; `Close` |
| Menu items | Their name and outcome: `Copy 6/4`, `Paste`, `Normalize 3/2`, `Harmonic`, `Melodic`, `Send to Chord` |

The size is also in a polite live region that updates 500 ms after the last change, so that holding a stepper doesn't
flood a screen reader. Errors use `role="alert"`, `Copied` uses `role="status"`.
