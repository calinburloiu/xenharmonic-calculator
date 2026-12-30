# To Ratio tab

Covers `TO-1` to `TO-5`.

Tags: `xc-to-tab`, `xc-search-settings`, `xc-ratio-row`, `xc-candidate-details`.

Sketches: [`to-ratio`](sketches/to-ratio.html), [`to-ratio-typing`](sketches/to-ratio-typing.html),
[`to-ratio-settings`](sketches/to-ratio-settings.html), [`to-ratio-from-ratio`](sketches/to-ratio-from-ratio.html),
[`to-ratio-no-simpler`](sketches/to-ratio-no-simpler.html), [`to-ratio-none`](sketches/to-ratio-none.html).

## Input

A segmented control picks the kind of input: **Cents**, **EDO steps**, **Ratio**. Each kind keeps its own content.

| Kind | Control | First launch | Valid | Error text |
| ---- | ------- | ------------ | ----- | ---------- |
| Cents | One box with `¢` inside it, 60 px high, `inputmode="decimal"` | `400` | 0 to 12000, with `.` or `,` | `Enter 0 to 12000 cents.` |
| EDO steps | Two boxes, steps `\` EDO | `10\31` | Steps 0 to 10 × EDO, EDO 1 to 9999 | `Enter 0 to 310 steps.`, `Enter an EDO from 1 to 9999.` |
| Ratio | An editable [ratio component](ratio-component.md) | `729/512` | As the component | As the component |

Under the box, the input's size in the chosen unit is a play button (`TO-5`). The ratio component has its own. An error
takes its place.

The iPhone's decimal keyboard has no minus key, so cents and steps start at 0. For an interval that goes down, search
for its size and use Invert on the result, or enter it as a ratio.

## Results header

- The number of candidates and the input as the user typed it, whatever the interval size unit is:
  `10 ratios near 400¢`, `1 ratio near 400¢`, `8 ratios near 10\31`. For a ratio: `9 simpler ratios near 729/512`,
  `1 simpler ratio near 45/32`.
- Below it, 13 px, the settings in use: `±16¢, primes 2–13, up to 128`. Primes that are not a full run from 2 are
  listed: `primes 3, 5, 7`. A single prime is in the singular: `prime 2`.
- At the right, **Search settings** opens and closes the settings panel between the header and the list
  (`aria-expanded`). It is closed when the tab opens.

## Search settings

Changes apply at once. A wrong value shows its error under the field, and the search goes on with the last valid value.

| Setting | Control | Default | Valid | Error text |
| ------- | ------- | ------- | ----- | ---------- |
| Tolerance ±¢ | Decimal field | `16` | 0.1 to 100 | `Enter 0.1 to 100 cents.` |
| Maximum number | Integer field | `128` | 2 to 10000 | `Enter 2 to 10000.` |
| Primes allowed as factors | A 44 px toggle for each prime from 2 to 37 | 2, 3, 5, 7, 11, 13 | At least one | The last one can't be turned off |
| Sort | **Simplest first**, **Closest first** | Simplest first | | |

- **Simplest first** orders by numerator × denominator. **Closest first** orders by the absolute error, then by
  simplicity.
- **Restore defaults** resets all four.
- The 12 primes are in even rows, aligned left: 6 + 6, or 4 + 4 + 4 where six don't fit, for example at 320 px. Where
  even four don't fit, such as on a small phone zoomed to 200%, there are 3 or 2 in each row.
- 2 can be turned off, for music without octaves.
- With these defaults, every input from 0 to 1200¢ in steps of 10¢ finds 3 to 18 ratios, 9 on average (computed).

## Candidates

- For a ratio as input, only simpler ones are listed: their numerator × denominator is smaller than that of the reduced
  input. So the input itself is never listed.
- Each is a [row](ratio-component.md#row) with its error. The list shows 50, then a button **Show 50 more**. Pressing it
  moves the focus to the first new row, because the button may go away.
- An open row shows Prime factors and Names as in [From Ratio](from-ratio.md), then **Copy** and **More…**, which
  opens the read-only ratio menu. Copy changes to `Copied` for 1.5 s. If the system refuses,
  `The ratio could not be copied.` appears under the buttons until the next try.
- One row is open at a time. A new search closes it.

## Empty states

| When | Header | Text |
| ---- | ------ | ---- |
| Nothing found (the example has ±2¢ and primes 2–5) | `No ratio near 1\31` | `Allow a larger tolerance, more primes or a higher maximum.` |
| Nothing simpler than a ratio | `No simpler ratio near 5/4` | `A larger tolerance, more primes or a higher maximum may find one.` For `1/1`: `1/1 is the simplest ratio.` |
| Invalid input | None | `Enter a size to see the ratios near it.` |

## Accessibility

| Element | Role and label |
| ------- | -------------- |
| Kind of input | `radiogroup`, `Input`: `Cents`, `EDO steps`, `Ratio` |
| Boxes | `Cents`; `Steps` and `EDO` |
| Size under the box | `Play 400.0 cents`; in an EDO `Play 10 steps of 31-EDO, +12.9 cents` |
| Settings | `Tolerance ±¢`, `Maximum number`, `radiogroup` `Sort` |
| Primes | `group`, `Primes allowed as factors`: toggle buttons with `aria-pressed` |
| Buttons of an open row | `Copy 5/4`, `More…, 5/4` |

The results header is a polite live region, updated 500 ms after the last change. A copy that worked or failed is
announced.
