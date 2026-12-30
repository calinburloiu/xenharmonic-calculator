# Toolbar

Covers `UNIT-1` to `UNIT-3`, `SND-2`, `SND-3`, `NAME-5`, `SET-1`.

Tags: `xc-toolbar`, `xc-unit-sheet`, `xc-settings-sheet`.

Sketches: [`unit-picker`](sketches/unit-picker.html), [`settings`](sketches/settings.html).

The toolbar has the tab's name, the unit button and the settings button (`Settings`). With two columns, the tabs replace
the tab's name, and from 960 px the app's name is before them.

## Interval size unit

The button shows the unit, `Cents` or `31-EDO`, with a chevron. Its label is `Interval size unit: 31-EDO`. It opens a
sheet titled **Show interval sizes in**.

- **Another EDO**: a numeric field with the placeholder `1 to 9999`, and a button that names the outcome, **Use 53-EDO**
  (**Use EDO** while the field is empty). Enter does the same. Error, on use: `Enter a whole number from 1 to 9999.` It
  is above the list, so that it is visible without scrolling, also on a phone on its side.
- A list of buttons: **Cents**, then the recent EDOs. Each row shows how `3/2` looks in it: `3/2 is 18\31 +5.2¢`. The
  chosen one has a check mark.
- Up to 10 recent EDOs, initially 12, 31 and 72, in ascending order, so that they don't move when chosen. An
  eleventh replaces the one that was used least recently.
- Choosing one applies it everywhere and closes the sheet. That's why they aren't a radio group: there the arrow keys
  choose at once.

## Settings

A sheet titled **Settings**. Changes apply at once; there is no Save button. A wrong value shows its error under the
field and the last valid value stays in use.

| Section | Control | Default | Valid | Error text |
| ------- | ------- | ------- | ----- | ---------- |
| **Base note, which sounds as 1/1** | **Note** or **Frequency** | Note | | |
| Note | Note name (`C`, `C♯`, `D`, `E♭`, `E`, `F`, `F♯`, `G`, `A♭`, `A`, `B♭`, `B`), Octave (0 to 8), `A4 in Hz` | C, 4, 440 | A4 from 200 to 1000 | `Enter 200 to 1000 Hz.` |
| Frequency | `Frequency in Hz` | 261.63 | 20 to 5000 | `Enter 20 to 5000 Hz.` |
| **Play ratios** | **Harmonic** or **Melodic** | Melodic | | |

- Under Note, a line gives the outcome: `C4 is 261.63 Hz.`, or under 20 Hz `C0 is 16.35 Hz, too low to play.` The note
  names are 12-EDO notes tuned from A4.
- Note and Octave are native selects with `appearance: none` and our own arrow. Otherwise WebKit draws them 24 px high.
- **Play ratios** is what tapping a size does: Harmonic plays the notes together, Melodic one after the other, from low
  to high. The ratio menu always offers both ways, and the chord pane has both buttons.
- What sounds stops when the base note changes.
- A wrong value is forgotten when the sheet is closed: the next time, it shows the one in use.
- In the low window (Safari on a phone on its side, with the keyboard open), the labels of the fields may be scrolled out
  of view while the user types: when there is an error, so that the field and the error fit, and under 88 px, where only
  the fields fit. Their names for screen readers stay. The A4 error stays in one line there, and with larger text it may
  begin farther to the left than its field.

**The ruler** follows the settings:

> The bar of a fraction is a ruler from 1/1 to 2/1, and the needle shows where the ratio is. In cents, the marks are the
> harmonics 8 to 16. In an EDO, they are its steps.

**About**, at the end of the sheet:

> Interval names come from the [Gallery of just intervals](https://en.xen.wiki/w/Gallery_of_just_intervals) by the
> contributors of the Xenharmonic Wiki, under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
> Changed: only ratios and names were kept.
>
> Version 1.0.0. The code is under the Apache License 2.0. The typeface, Archivo, is under the SIL Open Font License
> 1.1. The libraries that the app uses are under
> [their own licenses](../architecture/tooling.md#licenses-of-the-libraries).

`their own licenses` opens `licenses.html`: in the web app, the page of the same build in a new tab, also offline; in the
iPhone app, the page on the website in Safari. The web app installed on an iPhone shows the page in place of the
calculator, without a way back. So there the page has a bar that stays at the top, with the link
`Back to the calculator`. It opens the app again, with everything that was typed, but with the settings closed. The page
has the colors of the app and the system's font.

Below it, a link to the repository: `Source code`.

## Accessibility

| Element | Role and label |
| ------- | -------------- |
| Unit button | `Interval size unit: 31-EDO`, `aria-haspopup="dialog"` |
| Units | `list`, `Unit`, of buttons: `31-EDO, 3/2 is 18 steps of 31-EDO, +5.2 cents`, with `aria-pressed` |
| Settings | `radiogroup` `Base note as`, `radiogroup` `Play ratios`; the fields have their visible label |
| Sheets | `role="dialog"`, labelled by their title, with `Close` |
