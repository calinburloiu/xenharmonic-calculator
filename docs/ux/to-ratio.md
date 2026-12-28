# To Ratio tab

Covers `TO-1` to `TO-5`.

Tags: `xc-to-tab`, `xc-search-settings`, `xc-ratio-row`.

Sketches: [`to-ratio`](sketches/to-ratio.html), [`to-ratio-settings`](sketches/to-ratio-settings.html),
[`to-ratio-from-ratio`](sketches/to-ratio-from-ratio.html), [`to-ratio-none`](sketches/to-ratio-none.html).

## Input

A segmented control picks the kind of input: **Cents**, **EDO steps**, **Ratio**. Each kind keeps its own content.

| Kind | Control | First launch | Valid | Error text |
| ---- | ------- | ------------ | ----- | ---------- |
| Cents | One box with `¢` inside it, 60 px high, `inputmode="decimal"` | `400` | 0 to 12000, with `.` or `,` | `Enter 0 to 12000 cents.` |
| EDO steps | Two boxes, steps `\` EDO | `10\31` | Steps 0 to 10 × EDO, EDO 1 to 9999 | `Enter 0 to 310 steps.`, `Enter an EDO from 1 to 9999.` |
| Ratio | An editable [ratio component](ratio-component.md) | `81/64` | As the component | As the component |

Under the box, the input's size in the chosen unit is a play button (`TO-5`). The ratio component has its own. An error
takes its place.

The iPhone's decimal keyboard has no minus key, so cents and steps start at 0. For an interval that goes down, search
for its size and use Invert on the result, or enter it as a ratio.

## Results header

- `10 ratios near 400.0¢`, `1 ratio near 400.0¢`, or `10 ratios near 81/64`. Below it, 13 px, the settings in use:
  `±15¢, primes 2–13, up to 128`. Primes that are not a full run from 2 are listed: `primes 3, 5, 7`.
- At the right, **Search settings** opens and closes the settings panel between the header and the list
  (`aria-expanded`). Its state is not kept between launches.

## Search settings

Changes apply at once. A wrong value shows its error under the field, and the search goes on with the last valid value.

| Setting | Control | Default | Valid | Error text |
| ------- | ------- | ------- | ----- | ---------- |
| Tolerance ±¢ | Decimal field | `15` | 0.1 to 100 | `Enter 0.1 to 100 cents.` |
| Maximum number | Integer field | `128` | 2 to 10000 | `Enter 2 to 10000.` |
| Primes allowed as factors | A 44 px toggle for each prime from 2 to 31 | 2, 3, 5, 7, 11, 13 | At least one | The last one can't be turned off |
| Sort | **Simplest first**, **Closest first** | Simplest first | | |

- **Simplest first** orders by numerator × denominator. **Closest first** orders by the absolute error, then by
  simplicity.
- **Restore defaults** resets all four.
- 2 can be turned off, for music without octaves.
- With these defaults, every input from 0 to 1200¢ in steps of 10¢ finds 3 to 16 ratios, 8 on average (computed).

## Candidates

- Each is a [row](ratio-component.md#row) with its error. The list shows 50, then a button **Show 50 more**.
- An open row shows Prime factors and Names as in [From Ratio](from-ratio.md), then **Copy** and **Send to…**, which
  opens the read-only ratio menu. Copy changes to `Copied` for 1.5 s.
- One row is open at a time. A new search closes it.

## Empty states

| When | Header | Text |
| ---- | ------ | ---- |
| Nothing found | `No ratio near 38.7¢` | `Allow a larger tolerance, more primes or a higher maximum.` |
| Invalid input | None | `Enter a size to see the ratios near it.` |

## Accessibility

The results header is a polite live region, updated 500 ms after the last change. The segmented controls are radio
groups; the primes are toggle buttons with `aria-pressed`.
