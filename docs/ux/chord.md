# Chord tab

Covers `CHD-1` to `CHD-6`.

Tags: `xc-chord-tab`, `xc-ratio-row`, `xc-chord-ratio` (pane).

Sketches: [`chord`](sketches/chord.html), [`chord-edit`](sketches/chord-edit.html),
[`chord-below`](sketches/chord-below.html), [`chord-error`](sketches/chord-error.html),
[`chord-empty`](sketches/chord-empty.html).

## Layout

- The list scrolls. The chord ratio pane stays below it, above the tabs. On desktop the pane is on the right.
- **Add ratio** is the last item of the list and sticks to its bottom edge, so it is always in reach.

## List

- Above it: `Measured from 1/1, which is always in the chord.`
- Each ratio is a [row](ratio-component.md#row). The list keeps the user's order.
- Tapping a row opens an editable [ratio component](ratio-component.md) under its line. One row is open at a time. The
  bin button at the lower left, `Remove from chord`, removes the ratio.
- **Add ratio** appends `1/1`, opens it and focuses its numerator. `1/1` is valid and in the chord already, so the chord
  doesn't change until the user types.
- With 32 ratios, **Add ratio** is disabled and reads `32 ratios is the most`.
- **Remove** puts a row in the ratio's place: `Removed 7/4` and **Undo**. It goes away after 8 s, or at the next change
  to the list. While it has the focus, it stays.
- An unfinished ratio shows `?` for what is missing, `3/?`, and no ruler or size in its line.

## Chord ratio pane

- Heading **Chord ratio**, a copy button (`Copy chord ratio`, its icon turns into a check mark for 1.5 s), the chord
  ratio, and the buttons ▶ **Together** and ▶ **One at a time**.
- Under the number that stands for `1/1` there is a small `1/1` in the needle's colour. It is not always the first:
  `5/6`, `5/4`, `3/2` give `10:12:15:18`, where 12 is `1/1`.
- 32 px, or 24 px from 18 characters on. It wraps after a `:`. Over three lines, it scrolls inside the pane.
- The copied text is `4:5:6`.
- **Together** and **One at a time** play every note including `1/1`, from low to high. The one that plays is filled and
  has a square; tapping it again stops.

| State | Pane |
| ----- | ---- |
| No ratios | `Only 1/1 so far.` Copy is hidden, playback is disabled. The list says `Add ratios to build a chord. For a major triad, add 5/4 and 3/2.` and Add ratio has the accent colour |
| An invalid ratio | `Complete the ratio 3/? first.` in the error colour. Copy is hidden, playback is disabled |
| A note is not audible | Playback is disabled. Under the buttons: `Some notes are too high to play.` or `Some notes are too low to play.` |
| Keyboard open | One line with the chord ratio (24 px) and the copy button. Heading, playback, the text above the list and Add ratio are hidden |

On first launch the list is empty. An "enumerated chord" is the Xenharmonic Wiki's name for the chord ratio; the copy
button's description may mention it.

## Accessibility

The list is a `<ul>`. The chord ratio is a polite live region, updated 500 ms after the last change, and its label reads
`4 to 5 to 6, 1/1 is 4`. After Remove, the focus goes to Undo; after Undo, to the restored row.
