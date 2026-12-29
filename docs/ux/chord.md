# Chord tab

Covers `CHD-1` to `CHD-6`.

Tags: `xc-chord-tab`, `xc-ratio-row`, `xc-chord-ratio` (pane).

Sketches: [`chord`](sketches/chord.html), [`chord-edit`](sketches/chord-edit.html),
[`chord-long`](sketches/chord-long.html), [`chord-below`](sketches/chord-below.html),
[`chord-error`](sketches/chord-error.html), [`chord-empty`](sketches/chord-empty.html).

## Layout

- Only the list scrolls. **Add ratio** is right under it, outside the scroller, so it is always in reach and never
  covers a focused box.
- The chord ratio pane is at the bottom, above the tabs. With two columns it is on the right.
- **While the keyboard is open**, one line replaces both. It is pinned to the bottom of the visible area and has the
  chord ratio, ▶ and `+`. So a chord can be built and heard without closing the keyboard.
- On a small phone on its side (under 640 px wide and 440 px high), the same line replaces both also while the keyboard
  is closed. Copy and the choice between **Harmonic** and **Melodic** are then not available: ▶ plays in the mode
  of **Play ratios** in the [settings](toolbar.md#settings).

## List

- Above it: `Measured from 1/1, which is always in the chord.`
- Each ratio is a [row](ratio-component.md#row). The list keeps the user's order.
- Tapping a row opens an editable [ratio component](ratio-component.md) under its line. One row is open at a time. The
  bin button at the lower left, `Remove from chord`, removes the ratio.
- **Add ratio** and `+` append `1/1`, open it, scroll it into view and focus its numerator. This happens within the tap,
  so that the keyboard opens, or stays open. `1/1` is valid and in the chord already, so the chord doesn't change until
  the user types.
- **Send to Chord**, in the menu of a ratio in another tab, also adds it at the end. The list scrolls to it, but it stays
  closed, and the focus is on the heading.
- With 32 ratios, **Add ratio** is unavailable and reads `32 ratios is the most`. So is `+`, with that text as its
  label.
- **Remove** puts a row in the ratio's place: `Removed 7/4` and **Undo**. It stays until another ratio is added or
  removed, or until the user leaves the tab.
- An unfinished ratio shows `?` for what is missing, `3/?`, and no ruler or size in its line.

## Chord ratio pane

- Heading **Chord ratio**, a copy button, the chord ratio, and the buttons ▶ **Harmonic** and ▶ **Melodic**.
- Under the number that stands for `1/1` there is a small `1/1` in the needle's colour. It is not always the first:
  `5/6`, `5/4`, `3/2` give `10:12:15:18`, where 12 is `1/1`.
- 32 px, or 24 px from 18 characters on. It wraps after a `:`. Over three lines, it scrolls inside the pane.
  In a low app it scrolls earlier, so that the list keeps some room: with one column under 510 px of height, down to one
  line.
- When a number has more than 12 digits: 20 px with a `font-stretch` of 75%, and the number wraps between its groups.
  Over 60 digits it is shortened like a [read-only number](ratio-component.md#numbers). Chord ratios can get much longer
  than the ratios in them.
- **Copy** gives `4:5:6`, always with every digit. Its icon turns into a check mark for 1.5 s. If the system refuses,
  `The chord ratio could not be copied.` appears under the heading until the next try.
- **Harmonic** plays every note including `1/1` together, **Melodic** one after the other, from low to high. The one that
  plays is filled and has a square; tapping it again stops.

| State | Pane |
| ----- | ---- |
| No ratios | `Only 1/1 so far.` Copy is hidden, playback is disabled. The list says `Add ratios to build a chord. For a major triad, add 5/4 and 3/2.` and Add ratio has the accent colour |
| An invalid ratio | `Complete the ratio 3/? first.` in the error colour. Copy is hidden, playback is disabled |
| A note is not audible | Playback is disabled. Under the buttons: `Some notes are too high to play.` or `Some notes are too low to play.` |
| Keyboard open | One line, 52 px high (44 px in low [landscape](README.md#on-screen-keyboard)): the chord ratio at 22 px (20 px where the line is 44 px high; with larger text they grow only to 26 px and 22 px, so that the line keeps its height), which scrolls sideways and fades out at the right (after a change, the number of the changed ratio scrolls to the middle), then ▶, which plays in the default mode, and `+`. Without ratios or with an invalid one, it has the texts above, and ▶ is disabled. If a note is not audible, ▶ is disabled, too, and only screen readers get the reason: there is no room for it, and the row of the ratio says it. Heading, Copy and the text above the list are hidden |

On first launch the list is empty. An "enumerated chord" is the Xenharmonic Wiki's name for the chord ratio; the copy
button's description may mention it.

## Accessibility

| Element | Role and label |
| ------- | -------------- |
| List | `<ul>`, rows as in [the ratio component](ratio-component.md#accessibility) |
| Pane, and the line that replaces it | `region`, `Chord ratio` |
| Chord ratio | `group`, `4 to 5 to 6, 1/1 is 4`. Long numbers are read by their length. In the line it has `tabindex="0"`, so that the arrow keys can scroll it |
| Buttons | `Copy chord ratio`, `Harmonic`, `Melodic`, `Play chord` (▶ in the line), `Add ratio`, `Remove from chord`, `Undo` |

The chord ratio is a polite live region, updated 500 ms after the last change. A copy that worked or failed is
announced. After Remove, the focus goes to Undo; after Undo, to the restored row.
