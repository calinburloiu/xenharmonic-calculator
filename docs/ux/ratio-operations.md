# Operations tab

Covers `OPS-1` to `OPS-4`. The requirements call it Ratio Operations. The tab and its heading say **Operations**, which
fits at 320 px.

Tags: `xc-operations-tab`, `xc-ratio`, `xc-stepper-field` (exponent), `xc-result-ratio`.

Sketches: [`operations`](sketches/operations.html), [`operations-typing`](sketches/operations-typing.html),
[`operations-power`](sketches/operations-power.html), [`operations-large`](sketches/operations-large.html),
[`operations-error`](sketches/operations-error.html). The sketches with two ratios show the swap button, except in the
layout where it is hidden.

## Layout

```text
┌─ − + ─┐      ┌─ − + ─┐
│   3   │  ×   │   5   │
│ ┼┼┃┼┼ │  ÷   │ ┼┃┼┼┼ │
│   2   │  xⁿ  │   4   │
└─ − + ─┘      └─ − + ─┘
 ▶ 702.0¢  ⋮ [⇄] ▶ 386.3¢  ⋮
  Multiplying adds the intervals.
=  15 / 8, read-only, full width
```

- Columns: `1fr 48px 1fr`, 6 px apart. That gives each ratio 149 px at 390 px and 114 px at 320 px, so both use the
  narrow layout of the [ratio component](ratio-component.md). In the two-column [layout](README.md#layout) they are wide
  enough for the wide one.
- The operations are three stacked 44 px buttons, centred on the fraction bars.
- The result follows an equals sign that is level with its ruler.
- On first launch: `3/2` × `5/4`.

## Operations

| Button | Label for screen readers | Line under the operands |
| ------ | ------------------------ | ----------------------- |
| `×` | `Multiply: add the intervals` | `Multiplying adds the intervals.` |
| `÷` | `Divide: subtract the intervals` | `Dividing subtracts the second interval from the first.` |
| `xⁿ` | `Power: repeat the interval` | `A power repeats the interval, downward if negative.` |

They are a radio group. `×` and `÷` share the second ratio; the exponent is separate. Switching keeps both.

## Swap

`⇄` swaps the two ratios: `3/2 ÷ 5/4` becomes `5/4 ÷ 3/2`. It is in the column of the operations, level with the sizes
of the ratios, 48×44 px, with the control colour. It is a button of its own, not a part of the radio group.

- It is there for `×` and `÷`. For a power, its place stays empty and nothing moves.
- The ratios change places exactly as typed, also when one is empty or invalid. The error moves with it. The operation
  and the exponent stay.
- It stops the sound of either ratio, and that of the result if the result changes.
- Like the steppers, a tap leaves the focus in the box in use, so the on-screen keyboard stays open. With a hardware
  keyboard or a screen reader, the focus stays on the button.
- On a phone on its side with the [keyboard open](README.md#on-screen-keyboard) (under 300 px high), it is hidden, also
  for screen readers: the operations need the room.

## Exponent

It takes the place of the second ratio, with the same height: `−` and `+` at the top, the number, and `±` at the bottom.
Where the ratios are wide, `−` and `+` are at the sides of the number. On a phone on its side with the
keyboard open, it is one 44 px row with `±` at the right, where the ratios are wide.

- Whole numbers from −999 to 999, `2` on first launch. `−` and `+` repeat while held and keep the focus at the limits,
  as in the ratio component.
- `±` changes the sign, because the iPhone's numeric keyboard has no minus key. A typed `-` works too.
- Labels: `Exponent`, `Decrease exponent`, `Increase exponent`, `Change sign`.
- Errors, under the box: `Enter a number.`, `Use digits only.`, `Use −999 to 999.`

## Result

- A read-only ratio, always reduced. A power of 0 gives `1/1`.
- **Long results** follow the number rules of the ratio component.
- **While the keyboard is open**, the result is one 56 px line (44 px in low [landscape](README.md#on-screen-keyboard)):
  equals sign, small fraction, size, menu. It is pinned to the bottom of the visible area, like the line in
  [Chord](chord.md), and the operands scroll above it. For an invalid operand it shows the text below. The line under
  the operands is hidden. Long numbers are cut as in a [row](ratio-component.md#row).
- **Invalid operand**: no ratio. After the equals sign: `Complete the first ratio.`, `Complete the second ratio.` or
  `Complete the exponent.` The operand itself says what is wrong.
- The result's menu also offers Operations under Send to, which makes it the first ratio. The tab doesn't change then,
  so the focus returns to the menu button.

## Accessibility

Groups are labelled `First ratio`, `Operation`, `Second ratio` or `Exponent`, and `Result`. The result is a polite live
region, updated 500 ms after the last change: `Result 15/8, 1088.3 cents`.

The swap button is labelled `Swap the ratios` and comes after the operations and before the second ratio. A press is
announced once, at once (`role="status"`), with the new first ratio and the result, or the text in its place:

- `Swapped. First ratio: 5/4. Result 5/6, −315.6 cents.`
- `Swapped. First ratio: 3/?, unfinished. Complete the first ratio.`

Nothing else is announced for a swap: not the sizes of the ratios, not an error that moved, and not the result on its
own. Long numbers are read by their length. The text is a new element each time, so that the same one is announced
again, and it is emptied by the next other change.
